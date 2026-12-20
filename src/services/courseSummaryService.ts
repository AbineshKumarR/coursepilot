import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export type CourseSummaryResult =
  | {
      ok: true;
      summary: string;
    }
  | {
      ok: false;
      error: string;
      retryable: boolean;
      status?: number;
      retryAfterSeconds?: number;
    };

export type CourseSummaryInvoker = (
  functionName: string,
  options: {
    body: { courseId: string };
  }
) => Promise<{
  data: unknown;
  error: unknown;
}>;

export interface FetchCourseSummaryOptions {
  invoke?: CourseSummaryInvoker;
}

const DEFAULT_UNAVAILABLE_MESSAGE =
  "AI summary is temporarily unavailable. Please try again later.";

const inFlightRequests = new Map<string, Promise<CourseSummaryResult>>();

function getErrorName(error: unknown): string {
  if (error instanceof Error && error.name) {
    return error.name;
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    typeof (error as { name?: unknown }).name === "string"
  ) {
    return (error as { name: string }).name;
  }
  return "UnknownError";
}

function getHttpContextResponse(error: unknown): Response | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "context" in error &&
    (error as { context?: unknown }).context &&
    typeof ((error as { context: { status?: unknown } }).context).status ===
      "number"
  ) {
    return (error as { context: Response }).context;
  }
  return null;
}

function parseRetryAfterSeconds(response: Response): number | undefined {
  const raw = response.headers?.get?.("Retry-After")?.trim();
  if (!raw) return undefined;

  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.ceil(parsed);
  }
  return undefined;
}

async function parseErrorMessageFromResponse(
  response: Response
): Promise<string | null> {
  try {
    if (typeof response.clone === "function") {
      const payload = (await response.clone().json()) as {
        error?: unknown;
      } | null;
      if (payload && typeof payload.error === "string") {
        return payload.error.trim() || null;
      }
    } else if (typeof response.json === "function") {
      const payload = (await response.json()) as { error?: unknown } | null;
      if (payload && typeof payload.error === "string") {
        return payload.error.trim() || null;
      }
    }
  } catch {
    // Ignore non-JSON or already-consumed response bodies.
  }
  return null;
}

export type CourseSummaryErrorResult = Extract<
  CourseSummaryResult,
  { ok: false }
>;

async function mapHttpErrorResult(
  response: Response
): Promise<CourseSummaryErrorResult> {
  const status = response.status;
  const retryAfterSeconds = parseRetryAfterSeconds(response);
  const backendMessage = await parseErrorMessageFromResponse(response);

  if (status === 429) {
    const isDailyLimit = backendMessage?.toLowerCase().includes("daily");
    const error = isDailyLimit
      ? "Daily AI summary limit reached. Please try again tomorrow."
      : retryAfterSeconds
        ? `Too many summary requests. Please wait ${retryAfterSeconds}s and try again.`
        : "Too many summary requests. Please wait a moment and try again.";

    return {
      ok: false,
      error,
      retryable: true,
      status,
      retryAfterSeconds,
    };
  }

  if (status === 503) {
    const isGenerating = backendMessage
      ?.toLowerCase()
      .includes("currently being generated");

    return {
      ok: false,
      error: isGenerating
        ? "AI summary is currently being generated. Please try again shortly."
        : DEFAULT_UNAVAILABLE_MESSAGE,
      retryable: true,
      status,
      retryAfterSeconds,
    };
  }

  if (status === 504) {
    return {
      ok: false,
      error: "AI summary request timed out. Please try again.",
      retryable: true,
      status,
    };
  }

  if (status === 502) {
    return {
      ok: false,
      error: DEFAULT_UNAVAILABLE_MESSAGE,
      retryable: true,
      status,
    };
  }

  if (status === 404) {
    return {
      ok: false,
      error: "AI summary is unavailable because this course was not found.",
      retryable: false,
      status,
    };
  }

  if (status === 403) {
    return {
      ok: false,
      error: "AI summary request was rejected by origin access policy.",
      retryable: false,
      status,
    };
  }

  if (status === 400 || status === 413) {
    return {
      ok: false,
      error: "Unable to request AI summary for this course.",
      retryable: false,
      status,
    };
  }

  return {
    ok: false,
    error: DEFAULT_UNAVAILABLE_MESSAGE,
    retryable: true,
    status,
  };
}

async function mapInvokeError(error: unknown): Promise<CourseSummaryErrorResult> {
  const errorName = getErrorName(error);

  if (error instanceof FunctionsHttpError || errorName === "FunctionsHttpError") {
    const response = getHttpContextResponse(error);
    if (response) {
      return mapHttpErrorResult(response);
    }
    return {
      ok: false,
      error: DEFAULT_UNAVAILABLE_MESSAGE,
      retryable: true,
    };
  }

  if (
    error instanceof FunctionsFetchError ||
    errorName === "FunctionsFetchError"
  ) {
    return {
      ok: false,
      error:
        "Network error while loading AI summary. Please check your connection and try again.",
      retryable: true,
    };
  }

  if (
    error instanceof FunctionsRelayError ||
    errorName === "FunctionsRelayError"
  ) {
    return {
      ok: false,
      error:
        "Unable to reach the AI summary service right now. Please try again later.",
      retryable: true,
    };
  }

  return {
    ok: false,
    error: DEFAULT_UNAVAILABLE_MESSAGE,
    retryable: true,
  };
}

async function executeSummaryRequest(
  courseId: string,
  invoke: CourseSummaryInvoker
): Promise<CourseSummaryResult> {
  try {
    const { data, error } = await invoke("course-summary", {
      body: { courseId },
    });

    if (error) {
      const mapped = await mapInvokeError(error);
      console.error(
        "Failed to fetch course summary:",
        getErrorName(error),
        mapped.status ?? "NO_STATUS"
      );
      return mapped;
    }

    const rawSummary =
      typeof data === "object" && data !== null && "summary" in data
        ? (data as { summary?: unknown }).summary
        : null;

    const trimmedSummary =
      typeof rawSummary === "string" ? rawSummary.trim() : "";

    if (!trimmedSummary) {
      return {
        ok: false,
        error: "Summary analysis is not available right now.",
        retryable: true,
      };
    }

    return {
      ok: true,
      summary: trimmedSummary,
    };
  } catch (error) {
    console.error("Unexpected course summary invocation error:", getErrorName(error));
    return mapInvokeError(error);
  }
}

const defaultInvoker: CourseSummaryInvoker = (functionName, options) =>
  supabase.functions.invoke(functionName, options);

/**
 * Fetch an AI course summary from the deployed `course-summary` Edge Function
 * using the PostgreSQL course UUID, deduplicating simultaneous requests for the
 * same course UUID while cleaning up on completion or failure so retries work.
 */
export function fetchCourseSummary(
  courseId: string,
  options?: FetchCourseSummaryOptions
): Promise<CourseSummaryResult> {
  const normalizedId = typeof courseId === "string" ? courseId.trim() : "";
  if (!normalizedId) {
    return Promise.resolve({
      ok: false,
      error: "Course identifier is missing.",
      retryable: false,
    });
  }

  const dedupeKey = normalizedId.toLowerCase();
  const existingRequest = inFlightRequests.get(dedupeKey);
  if (existingRequest) {
    return existingRequest;
  }

  const invoker = options?.invoke ?? defaultInvoker;
  const requestPromise = executeSummaryRequest(normalizedId, invoker).finally(
    () => {
      inFlightRequests.delete(dedupeKey);
    }
  );

  inFlightRequests.set(dedupeKey, requestPromise);
  return requestPromise;
}
