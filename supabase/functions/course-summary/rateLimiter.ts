export const OUTER_CLIENT_LIMIT = 60;
export const OUTER_CLIENT_WINDOW_SECONDS = 600; // 10 minutes
export const PER_CLIENT_LIMIT = 10;
export const PER_CLIENT_WINDOW_SECONDS = 600; // 10 minutes
export const GLOBAL_DAILY_LIMIT = 500;
export const DEFAULT_RATE_LIMIT_TIMEOUT_MS = 5_000;

const OUTER_RATE_LIMIT_LUA_SCRIPT = `
local clientKey = KEYS[1]
local clientLimit = tonumber(ARGV[1])
local clientWindow = tonumber(ARGV[2])

local currentClient = tonumber(redis.call("GET", clientKey) or "0")
if currentClient >= clientLimit then
  local cttl = redis.call("TTL", clientKey)
  if cttl < 1 then cttl = clientWindow end
  return {0, cttl, "client", 0, 0}
end

local newClient = redis.call("INCR", clientKey)
if newClient == 1 or redis.call("TTL", clientKey) < 0 then
  redis.call("EXPIRE", clientKey, clientWindow)
end

local clientRemaining = math.max(0, clientLimit - newClient)
return {1, 0, "ok", clientRemaining, 0}
`.trim();

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_SEGMENT_REGEX = /^[0-9a-f]{1,4}$/i;

/**
 * Atomic check-and-increment Lua script executed in one Upstash REST EVAL call.
 * Checks the global daily budget before checking/incrementing the per-client
 * counter, and checks the per-client counter before incrementing global usage,
 * preventing a single rate-limited client from exhausting the global daily cap.
 */
const RATE_LIMIT_LUA_SCRIPT = `
local clientKey = KEYS[1]
local globalKey = KEYS[2]
local clientLimit = tonumber(ARGV[1])
local clientWindow = tonumber(ARGV[2])
local globalLimit = tonumber(ARGV[3])
local globalWindow = tonumber(ARGV[4])

local currentGlobal = tonumber(redis.call("GET", globalKey) or "0")
if currentGlobal >= globalLimit then
  local gttl = redis.call("TTL", globalKey)
  if gttl < 1 then gttl = globalWindow end
  return {0, gttl, "global", 0, 0}
end

local currentClient = tonumber(redis.call("GET", clientKey) or "0")
if currentClient >= clientLimit then
  local cttl = redis.call("TTL", clientKey)
  if cttl < 1 then cttl = clientWindow end
  return {0, cttl, "client", 0, globalLimit - currentGlobal}
end

local newClient = redis.call("INCR", clientKey)
if newClient == 1 or redis.call("TTL", clientKey) < 0 then
  redis.call("EXPIRE", clientKey, clientWindow)
end

local newGlobal = redis.call("INCR", globalKey)
if newGlobal == 1 or redis.call("TTL", globalKey) < 0 then
  redis.call("EXPIRE", globalKey, globalWindow)
end

local clientRemaining = math.max(0, clientLimit - newClient)
local globalRemaining = math.max(0, globalLimit - newGlobal)
return {1, 0, "ok", clientRemaining, globalRemaining}
`.trim();

export class RateLimitUnavailableError extends Error {
  constructor(message = "Rate-limiting service is unavailable.") {
    super(message);
    this.name = "RateLimitUnavailableError";
  }
}

export interface UpstashRedisConfig {
  url?: string;
  token?: string;
  hashSecret?: string;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  scope: "ok" | "client" | "global";
  retryAfterSeconds: number;
  clientRemaining?: number;
  globalRemaining?: number;
}

export interface UpstashRateLimiterOptions {
  getUpstashConfig: () => UpstashRedisConfig;
  fetchImpl?: typeof fetch;
  now?: () => number;
  outerClientLimit?: number;
  outerClientWindowSeconds?: number;
  perClientLimit?: number;
  perClientWindowSeconds?: number;
  globalDailyLimit?: number;
  timeoutMs?: number;
}

export interface TwoTierRateLimiter {
  checkOuterLimit: (request: Request) => Promise<RateLimitCheckResult>;
  checkGenerationLimit: (request: Request) => Promise<RateLimitCheckResult>;
}

function isValidIpv6(candidate: string): boolean {
  if (!candidate.includes(":") || candidate.includes(":::")) {
    return false;
  }

  const doubleColonParts = candidate.split("::");
  if (doubleColonParts.length > 2) {
    return false;
  }

  if (doubleColonParts.length === 1) {
    const groups = candidate.split(":");
    return (
      groups.length === 8 &&
      groups.every((group) => IPV6_SEGMENT_REGEX.test(group))
    );
  }

  const [leftRaw, rightRaw] = doubleColonParts;
  const leftGroups = leftRaw === "" ? [] : leftRaw.split(":");
  const rightGroups = rightRaw === "" ? [] : rightRaw.split(":");

  if (
    !leftGroups.every((group) => IPV6_SEGMENT_REGEX.test(group)) ||
    !rightGroups.every((group) => IPV6_SEGMENT_REGEX.test(group))
  ) {
    return false;
  }

  return leftGroups.length + rightGroups.length < 8;
}

function isValidIpAddress(candidate: string): boolean {
  if (!candidate || candidate.length > 45) {
    return false;
  }
  return IPV4_REGEX.test(candidate) || isValidIpv6(candidate);
}

/**
 * Extract the client IP strictly from `cf-connecting-ip`, which Cloudflare
 * overwrites at Supabase's hosted Edge gateway boundary. Never fall back to
 * `x-forwarded-for`, `x-real-ip`, any unverified header, or a shared fallback
 * identifier. Returns `null` when missing or malformed so callers fail closed.
 */
export function extractTrustedClientIp(request: Request): string | null {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (!cfIp || !isValidIpAddress(cfIp)) {
    return null;
  }
  return cfIp.toLowerCase();
}

/**
 * Hash the client identifier with HMAC-SHA256 using a server-side secret so
 * raw IP addresses are never written to Redis keys or exposed in key listings.
 */
export async function hashClientIdentifier(
  clientIdentifier: string,
  hmacSecret: string
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(hmacSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`coursepilot:summary:client:${clientIdentifier}`)
  );
  const bytes = new Uint8Array(signature);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function getUtcDayWindow(nowMs: number): {
  utcDateBucket: string;
  secondsUntilUtcMidnight: number;
} {
  const date = new Date(nowMs);
  const utcDateBucket = date.toISOString().slice(0, 10);
  const nextUtcMidnightMs = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  const secondsUntilUtcMidnight = Math.max(
    1,
    Math.ceil((nextUtcMidnightMs - nowMs) / 1000)
  );

  return { utcDateBucket, secondsUntilUtcMidnight };
}

function normalizeUpstashUrl(rawUrl?: string): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return trimmed.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

async function executeUpstashEval(params: {
  restUrl: string;
  restToken: string;
  evalArgs: string[];
  timeoutMs: number;
  fetchImpl: typeof fetch;
}): Promise<RateLimitCheckResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new RateLimitUnavailableError("Rate limit check timed out."));
  }, params.timeoutMs);

  try {
    const response = await params.fetchImpl(params.restUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["EVAL", ...params.evalArgs]),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new RateLimitUnavailableError(
        `Rate limit backend HTTP ${response.status}.`
      );
    }

    const payload = (await response.json()) as {
      result?: unknown;
      error?: unknown;
    } | null;

    if (!payload || payload.error || !Array.isArray(payload.result)) {
      throw new RateLimitUnavailableError(
        "Rate limit backend returned an invalid response."
      );
    }

    const [rawAllowed, rawRetryAfter, rawScope, rawClientRem, rawGlobalRem] =
      payload.result as [unknown, unknown, unknown, unknown, unknown];

    const allowed = Number(rawAllowed) === 1;
    const scope =
      rawScope === "client" || rawScope === "global" || rawScope === "ok"
        ? rawScope
        : null;

    if (!scope) {
      throw new RateLimitUnavailableError(
        "Rate limit backend returned an unrecognized scope."
      );
    }

    const retryAfterSeconds = allowed
      ? 0
      : Math.max(1, Math.ceil(Number(rawRetryAfter) || 1));

    return {
      allowed,
      scope,
      retryAfterSeconds,
      clientRemaining:
        typeof rawClientRem === "number" ? rawClientRem : undefined,
      globalRemaining:
        typeof rawGlobalRem === "number" ? rawGlobalRem : undefined,
    };
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      throw error;
    }
    throw new RateLimitUnavailableError(
      error instanceof Error ? error.name : "RateLimitError"
    );
  } finally {
    clearTimeout(timer);
  }
}

function resolveValidatedContext(
  request: Request,
  getUpstashConfig: () => UpstashRedisConfig
): { restUrl: string; restToken: string; clientIp: string; hashSecret: string } {
  const clientIp = extractTrustedClientIp(request);
  if (!clientIp) {
    throw new RateLimitUnavailableError(
      "Trusted client IP header is missing or invalid."
    );
  }

  const config = getUpstashConfig();
  const restUrl = normalizeUpstashUrl(config.url);
  const restToken = config.token?.trim();

  if (!restUrl || !restToken) {
    throw new RateLimitUnavailableError(
      "Rate-limiting configuration is missing."
    );
  }

  return {
    restUrl,
    restToken,
    clientIp,
    hashSecret: config.hashSecret?.trim() || restToken,
  };
}

export function createUpstashOuterRateLimiter(
  options: UpstashRateLimiterOptions
): (request: Request) => Promise<RateLimitCheckResult> {
  const outerLimit = options.outerClientLimit ?? OUTER_CLIENT_LIMIT;
  const outerWindowSeconds =
    options.outerClientWindowSeconds ?? OUTER_CLIENT_WINDOW_SECONDS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_RATE_LIMIT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  return async (request: Request): Promise<RateLimitCheckResult> => {
    const { restUrl, restToken, clientIp, hashSecret } = resolveValidatedContext(
      request,
      options.getUpstashConfig
    );

    const hashedClientId = await hashClientIdentifier(clientIp, hashSecret);
    const outerKey = `cp:summary:rl:outer:${hashedClientId}`;

    return executeUpstashEval({
      restUrl,
      restToken,
      evalArgs: [
        OUTER_RATE_LIMIT_LUA_SCRIPT,
        "1",
        outerKey,
        String(outerLimit),
        String(outerWindowSeconds),
      ],
      timeoutMs,
      fetchImpl,
    });
  };
}

export function createUpstashRateLimiter(
  options: UpstashRateLimiterOptions
): (request: Request) => Promise<RateLimitCheckResult> {
  const perClientLimit = options.perClientLimit ?? PER_CLIENT_LIMIT;
  const perClientWindowSeconds =
    options.perClientWindowSeconds ?? PER_CLIENT_WINDOW_SECONDS;
  const globalDailyLimit = options.globalDailyLimit ?? GLOBAL_DAILY_LIMIT;
  const timeoutMs = options.timeoutMs ?? DEFAULT_RATE_LIMIT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;

  return async (request: Request): Promise<RateLimitCheckResult> => {
    const { restUrl, restToken, clientIp, hashSecret } = resolveValidatedContext(
      request,
      options.getUpstashConfig
    );

    const hashedClientId = await hashClientIdentifier(clientIp, hashSecret);
    const { utcDateBucket, secondsUntilUtcMidnight } = getUtcDayWindow(now());
    const clientKey = `cp:summary:rl:client:${hashedClientId}`;
    const globalKey = `cp:summary:rl:global:${utcDateBucket}`;

    return executeUpstashEval({
      restUrl,
      restToken,
      evalArgs: [
        RATE_LIMIT_LUA_SCRIPT,
        "2",
        clientKey,
        globalKey,
        String(perClientLimit),
        String(perClientWindowSeconds),
        String(globalDailyLimit),
        String(secondsUntilUtcMidnight),
      ],
      timeoutMs,
      fetchImpl,
    });
  };
}

export function createTwoTierUpstashRateLimiter(
  options: UpstashRateLimiterOptions
): TwoTierRateLimiter {
  return {
    checkOuterLimit: createUpstashOuterRateLimiter(options),
    checkGenerationLimit: createUpstashRateLimiter(options),
  };
}
