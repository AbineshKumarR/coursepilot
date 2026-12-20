import {
  type RateLimitCheckResult,
  type UpstashRedisConfig,
  createTwoTierUpstashRateLimiter,
} from "./rateLimiter.ts";

export const GEMINI_MODEL = "gemini-3-flash-preview";
export const SUMMARY_PROMPT_VERSION = 3;
export const SUMMARY_CACHE_TTL_DAYS = 30;
export const SUMMARY_LEASE_SECONDS = 25;
export const FOLLOWER_POLL_MAX_ATTEMPTS = 4;
export const FOLLOWER_POLL_INTERVAL_MS = 600;
export const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173"] as const;
export const DEFAULT_GEMINI_TIMEOUT_MS = 15_000;
export const MAX_REQUEST_BODY_BYTES = 2048;
export const MAX_PROMPT_REVIEWS = 50;
export const GEMINI_MAX_OUTPUT_TOKENS = 2048;
export const GEMINI_THINKING_BUDGET = 256;
export const EMPTY_REVIEWS_SUMMARY =
  "No student reviews available to summarize yet.";

export const ALLOWED_SUMMARY_SECTION_TITLES = [
  "Teaching & Learning",
  "Learning Experience",
  "Assessment & Evaluation",
] as const;

export type SummarySectionTitle =
  (typeof ALLOWED_SUMMARY_SECTION_TITLES)[number];

export type SummaryConfidenceLevel =
  | "limited"
  | "preliminary"
  | "moderate"
  | "stronger";

export interface StructuredSummarySection {
  title: SummarySectionTitle;
  content: string;
}

export interface StructuredCourseSummary {
  overview: string;
  sections: StructuredSummarySection[];
  takeaway: string;
  confidence: SummaryConfidenceLevel;
  reviewCount: number;
}

const ALLOWED_SECTION_TITLE_SET = new Set<string>(ALLOWED_SUMMARY_SECTION_TITLES);

const SUMMARY_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    overview: {
      type: "STRING",
      description:
        "1-2 concise, natural, student-friendly sentences giving an immediate snapshot strictly from the reviews. Never use report-style titles, headings, course codes, or course names.",
    },
    sections: {
      type: "ARRAY",
      description:
        "Include only sections directly supported by the review data from: 'Teaching & Learning', 'Learning Experience', 'Assessment & Evaluation'. Omit unsupported or empty sections.",
      items: {
        type: "OBJECT",
        properties: {
          title: {
            type: "STRING",
            enum: [...ALLOWED_SUMMARY_SECTION_TITLES],
          },
          content: {
            type: "STRING",
            description:
              "1-3 concise, natural sentences supported strictly by the review data. No report headings, no course metadata, no empty text, and no repeated caveats.",
          },
        },
        required: ["title", "content"],
      },
    },
    takeaway: {
      type: "STRING",
      description:
        "1-2 concise, practical sentences helping a student decide if this elective fits them. No report-style titles or course codes.",
    },
    confidence: {
      type: "STRING",
      enum: ["limited", "preliminary", "moderate", "stronger"],
    },
    reviewCount: {
      type: "INTEGER",
    },
  },
  required: ["overview", "sections", "takeaway", "confidence", "reviewCount"],
} as const;

const LEADING_REPORT_HEADING_REGEX =
  /^(?:COURSE\s+ANALYSIS|DATA\s+LIMITATION(?:\s+NOTICE)?S?|LIMITATION(?:\s+NOTICE)?S?|SYNTHESIS|REVIEW\s+ANALYSIS|SUMMARY\s+ANALYSIS|EXECUTIVE\s+SUMMARY|COURSE\s+OVERVIEW|KEY\s+TAKEAWAYS?|DISCLAIMER|NOTICE|AI\s+(?:SMART\s+)?SUMMARY|STUDENT\s+FEEDBACK\s+ANALYSIS|OVERVIEW|TAKEAWAY)(?:\s*[:\-–—]\s*|\s*\n+\s*|\s+$)/i;

const STANDALONE_REPORT_HEADING_REGEX =
  /^(?:COURSE\s+ANALYSIS|DATA\s+LIMITATION(?:\s+NOTICE)?S?|LIMITATION(?:\s+NOTICE)?S?|SYNTHESIS|REVIEW\s+ANALYSIS|SUMMARY\s+ANALYSIS|EXECUTIVE\s+SUMMARY|COURSE\s+OVERVIEW|KEY\s+TAKEAWAYS?|DISCLAIMER|NOTICE|AI\s+(?:SMART\s+)?SUMMARY|STUDENT\s+FEEDBACK\s+ANALYSIS|OVERVIEW|TAKEAWAY)\s*[:\-–—.]*$/i;

export function getSummaryConfidence(
  reviewCount: number
): SummaryConfidenceLevel {
  if (reviewCount <= 1) return "limited";
  if (reviewCount <= 4) return "preliminary";
  if (reviewCount <= 9) return "moderate";
  return "stronger";
}

/**
 * Strip redundant report-style heading prefixes if the model emits them
 * despite prompt instructions (e.g. "COURSE ANALYSIS: ...", "SYNTHESIS\n...").
 */
function stripReportStylePrefixes(text: string): string {
  let cleaned = text.trim();
  for (let i = 0; i < 4; i++) {
    if (!cleaned || STANDALONE_REPORT_HEADING_REGEX.test(cleaned)) {
      return "";
    }
    const next = cleaned.replace(LEADING_REPORT_HEADING_REGEX, "").trim();
    if (next === cleaned) {
      break;
    }
    cleaned = next;
  }
  return cleaned;
}

/**
 * Verify a prose field is non-empty, free of markdown clutter and redundant
 * report-style headings, and ends cleanly as a complete sentence.
 */
function sanitizeAndCheckCompleteProse(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const withoutMarkdown = raw
    .replace(/\r\n/g, "\n")
    .replace(/[*#`]/g, "")
    .trim();
  if (!withoutMarkdown) return null;

  const strippedLines = withoutMarkdown
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !STANDALONE_REPORT_HEADING_REGEX.test(line));

  const joined = stripReportStylePrefixes(strippedLines.join(" "))
    .replace(/\s+/g, " ")
    .trim();

  if (joined.length < 12) return null;
  // Require terminal sentence punctuation (allowing optional closing quote/paren).
  if (!/[.!?]["')\]]*$/.test(joined)) {
    return null;
  }
  return joined;
}

/**
 * Parse and strictly validate structured JSON generated by Gemini.
 * - Drops empty sections so empty headings are never returned.
 * - Rejects malformed JSON, missing required fields, or truncated sentences.
 * - Always overwrites `reviewCount` and `confidence` with server-computed truth.
 */
export function parseAndValidateStructuredSummary(
  rawText: string,
  actualReviewCount: number
): StructuredCourseSummary | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Strip accidental markdown code fences if a model ignores MIME hint.
  const jsonCandidate = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonCandidate);
  } catch {
    return null;
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const obj = parsed as Record<string, unknown>;
  const overview = sanitizeAndCheckCompleteProse(obj.overview);
  const takeaway = sanitizeAndCheckCompleteProse(obj.takeaway);

  if (!overview || !takeaway) {
    return null;
  }

  const rawSections = Array.isArray(obj.sections) ? obj.sections : null;
  if (!rawSections) {
    return null;
  }

  const sections: StructuredSummarySection[] = [];
  const seenTitles = new Set<string>();

  for (const item of rawSections) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const sec = item as Record<string, unknown>;
    const rawTitle = typeof sec.title === "string" ? sec.title.trim() : "";
    if (!ALLOWED_SECTION_TITLE_SET.has(rawTitle) || seenTitles.has(rawTitle)) {
      continue;
    }
    // Omit completely empty sections instead of surfacing empty headings.
    if (typeof sec.content !== "string" || sec.content.trim().length === 0) {
      continue;
    }
    const content = sanitizeAndCheckCompleteProse(sec.content);
    if (!content) {
      return null;
    }
    seenTitles.add(rawTitle);
    sections.push({
      title: rawTitle as SummarySectionTitle,
      content,
    });
  }

  const safeReviewCount = Math.max(0, Math.floor(actualReviewCount));

  return {
    overview,
    sections,
    takeaway,
    confidence: getSummaryConfidence(safeReviewCount),
    reviewCount: safeReviewCount,
  };
}

export class ConfigurationError extends Error {
  constructor(message = "Service configuration is unavailable.") {
    super(message);
    this.name = "ConfigurationError";
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CourseSummarySourceCourse {
  id: string;
  course_code: string;
  course_name: string;
}

export interface CourseSummarySourceReviewRecord {
  id: string;
  course_id: string;
  teaching_effectiveness: number;
  class_engagement: number;
  conceptual_difficulty: number;
  mathematical_intensity: number;
  exam_difficulty: number;
  grading_leniency: number;
  would_recommend: number;
  exam_structure: string;
  exam_structure_other: string | null;
  additional_comments: string | null;
  created_at: string;
  review_teaching_methods?: Array<{
    teaching_methods: {
      id: string;
      name: string;
    } | null;
  }> | null;
}

export interface MappedReviewForPrompt {
  id: string;
  courseId: string;
  timestamp: string;
  examStructure: string;
  comment: string;
  teachingMethods: string[];
  teachingEffectiveness: number;
  classEngagement: number;
  conceptualDifficulty: number;
  mathematicalIntensity: number;
  examDifficulty: number;
  gradingLeniency: number;
  wouldRecommend: number;
}

export interface CourseSummaryLookupResult {
  course: CourseSummarySourceCourse | null;
  reviews: CourseSummarySourceReviewRecord[];
  totalReviewCount?: number;
}

export interface CacheLookupResult {
  courseExists: boolean;
  cacheHit: boolean;
  summaryText: string | null;
}

export type LeaseAcquireResult =
  | { status: "course_not_found" }
  | { status: "cache_hit"; summaryText: string }
  | { status: "lease_busy"; retryAfterSeconds: number }
  | { status: "acquired"; lockToken: string; cacheRevision: number };

export interface SummaryCacheCompleteInput {
  courseId: string;
  lockToken: string;
  expectedRevision: number;
  summaryText: string;
  modelName: string;
  promptVersion: number;
  reviewCount: number;
  sampleCount: number;
  datasetHash: string;
  sourceLatestCreatedAt: string | null;
  ttlDays: number;
}

export interface SummaryCacheStore {
  getCachedSummary: (params: {
    courseId: string;
    modelName: string;
    promptVersion: number;
  }) => Promise<CacheLookupResult>;
  acquireGenerationLease: (params: {
    courseId: string;
    modelName: string;
    promptVersion: number;
    leaseSeconds: number;
  }) => Promise<LeaseAcquireResult>;
  completeSummaryCache: (params: SummaryCacheCompleteInput) => Promise<boolean>;
  releaseSummaryLock: (params: {
    courseId: string;
    lockToken: string;
  }) => Promise<void>;
}

export interface CourseSummaryDependencies {
  fetchCourseAndReviews: (
    courseId: string
  ) => Promise<CourseSummaryLookupResult>;
  getGeminiApiKey: () => string | undefined;
  cacheStore?: SummaryCacheStore;
  getUpstashConfig?: () => UpstashRedisConfig;
  checkOuterRateLimit?: (request: Request) => Promise<RateLimitCheckResult>;
  checkGenerationRateLimit?: (request: Request) => Promise<RateLimitCheckResult>;
  checkRateLimit?: (request: Request) => Promise<RateLimitCheckResult>;
  fetchImpl?: typeof fetch;
  allowedOrigins?: readonly string[];
  timeoutMs?: number;
  model?: string;
  promptVersion?: number;
  cacheTtlDays?: number;
  leaseSeconds?: number;
  pollMaxAttempts?: number;
  pollIntervalMs?: number;
  maxBodyBytes?: number;
  maxPromptReviews?: number;
  maxOutputTokens?: number;
}

export function parseAllowedOrigins(raw?: string): string[] {
  const configured = (raw ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...configured]));
}

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Strictly validate cache_revision returned by acquire_summary_generation_lease.
 * Never silently substitute a default revision when the RPC returns invalid data.
 */
export function parseValidCacheRevision(raw: unknown): number {
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && /^\d+$/.test(raw.trim())
        ? Number(raw.trim())
        : NaN;

  if (!Number.isFinite(parsed) || !Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error("Acquire lease RPC returned invalid cache_revision.");
  }

  return parsed;
}

function buildCorsHeaders(
  requestOrigin: string | null,
  allowedOrigins: readonly string[]
): { headers: Headers; originAllowed: boolean } {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    Vary: "Origin",
  });

  if (!requestOrigin) {
    return { headers, originAllowed: true };
  }

  const originAllowed = allowedOrigins.includes(requestOrigin);
  if (originAllowed) {
    headers.set("Access-Control-Allow-Origin", requestOrigin);
    headers.set(
      "Access-Control-Allow-Headers",
      "authorization, x-client-info, apikey, content-type, x-region"
    );
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Expose-Headers", "Retry-After");
  }

  return { headers, originAllowed };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Headers,
  extraHeaders?: Record<string, string>
): Response {
  const headers = new Headers(corsHeaders);
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
  }

  return new Response(JSON.stringify(body), { status, headers });
}

export function mapReviewRecordForPrompt(
  record: CourseSummarySourceReviewRecord
): MappedReviewForPrompt {
  const teachingMethods = Array.from(
    new Set(
      (record.review_teaching_methods ?? [])
        .map((entry) => entry?.teaching_methods?.name?.trim())
        .filter((name): name is string => Boolean(name))
    )
  );

  const examStructure =
    record.exam_structure === "Other" && record.exam_structure_other?.trim()
      ? record.exam_structure_other.trim()
      : record.exam_structure?.trim() ?? "";

  return {
    id: record.id,
    courseId: record.course_id,
    timestamp: record.created_at,
    examStructure,
    comment: record.additional_comments?.trim() ?? "",
    teachingMethods,
    teachingEffectiveness: record.teaching_effectiveness,
    classEngagement: record.class_engagement,
    conceptualDifficulty: record.conceptual_difficulty,
    mathematicalIntensity: record.mathematical_intensity,
    examDifficulty: record.exam_difficulty,
    gradingLeniency: record.grading_leniency,
    wouldRecommend: record.would_recommend,
  };
}

export function compareReviewsNewestFirst(
  a: MappedReviewForPrompt,
  b: MappedReviewForPrompt
): number {
  const timeA = Date.parse(a.timestamp);
  const timeB = Date.parse(b.timestamp);
  const validA = !Number.isNaN(timeA);
  const validB = !Number.isNaN(timeB);

  if (validA !== validB) {
    return validA ? -1 : 1;
  }

  if (validA && validB && timeB !== timeA) {
    return timeB - timeA;
  }

  if (b.id > a.id) return 1;
  if (b.id < a.id) return -1;
  return 0;
}

function formatScore(value?: number): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value}/5`
    : "Not reported";
}

export interface BuildCourseSummaryPromptOptions {
  totalReviewCount?: number;
}

/**
 * Build the grounded structured-JSON prompt strictly from review fields.
 * Course code, course name, and UI metadata are intentionally omitted so the
 * model never repeats redundant headers or infers syllabus/prerequisite facts.
 */
export function buildCourseSummaryPrompt(
  _course: CourseSummarySourceCourse,
  reviews: readonly MappedReviewForPrompt[],
  options?: BuildCourseSummaryPromptOptions
): string {
  const reviewsText = reviews
    .map((review, index) => {
      const methods =
        review.teachingMethods.length > 0
          ? review.teachingMethods.join(", ")
          : "Not specified";

      return `
Review ${index + 1}:
- Teaching Methods: ${methods}
- Teaching Effectiveness: ${formatScore(review.teachingEffectiveness)}
- Class Engagement: ${formatScore(review.classEngagement)}
- Conceptual Difficulty: ${formatScore(review.conceptualDifficulty)}
- Mathematical Intensity: ${formatScore(review.mathematicalIntensity)}
- Exam Structure: ${review.examStructure || "Not specified"}
- Exam Difficulty: ${formatScore(review.examDifficulty)}
- Grading Leniency: ${formatScore(review.gradingLeniency)}
- Recommendation Score: ${formatScore(review.wouldRecommend)}
- Additional Comments: ${review.comment || "None"}
`.trim();
    })
    .join("\n\n");

  const reportedTotalReviews =
    typeof options?.totalReviewCount === "number" &&
    Number.isFinite(options.totalReviewCount)
      ? Math.max(options.totalReviewCount, reviews.length)
      : reviews.length;

  const isTruncatedSample = reportedTotalReviews > reviews.length;
  const confidence = getSummaryConfidence(reportedTotalReviews);

  let tierGuidance: string;
  if (reportedTotalReviews === 1) {
    tierGuidance =
      "Single-review guidance (limited): Frame observations explicitly as one student's experience (e.g., 'One student reported...' or 'In the only review so far...'). Never present that view as a course-wide fact, and avoid repeating the single-review caveat in every section.";
  } else if (reportedTotalReviews <= 4) {
    tierGuidance = `Small-sample guidance (${reportedTotalReviews} reviews — preliminary): Share preliminary observations, clearly distinguishing where reviewers agree versus disagree. Do not repeat sample-size caveats in every section.`;
  } else if (reportedTotalReviews <= 9) {
    tierGuidance = `Multi-review guidance (${reportedTotalReviews} reviews — moderate): Distinguish recurring patterns from conflicting or individual opinions without overstating certainty.`;
  } else {
    tierGuidance = `Multi-review guidance (${reportedTotalReviews} reviews — stronger): Synthesize recurring patterns clearly while also noting meaningful disagreements and tradeoffs.`;
  }

  const sampleNotes: string[] = [tierGuidance];
  if (isTruncatedSample) {
    sampleNotes.push(
      `Sample note: Only the newest ${reviews.length} of ${reportedTotalReviews} reviews are included below. Briefly reflect this once in the overview without adding a notice header or presenting the sample as complete.`
    );
  }

  const limitedSampleGuidance = sampleNotes.join("\n");
  const reviewDataHeading = isTruncatedSample
    ? `Submitted reviews (newest ${reviews.length} of ${reportedTotalReviews}):`
    : `Submitted reviews (${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}):`;

  return `
You write concise, natural, student-oriented insights from anonymous elective reviews to help students decide whether a course fits them.
The UI already displays the course code, course name, and review count.

RETURN ONLY VALID JSON matching this exact schema (no markdown, no asterisks, no hash headers, no code fences):
{
  "overview": "1-2 concise, natural sentences giving students an immediate snapshot strictly from the reviews.",
  "sections": [
    {
      "title": "Teaching & Learning" | "Learning Experience" | "Assessment & Evaluation",
      "content": "1-3 concise, natural sentences."
    }
  ],
  "takeaway": "1-2 concise, practical sentences summarizing what a student should keep in mind when choosing this elective.",
  "confidence": "${confidence}",
  "reviewCount": ${reportedTotalReviews}
}

STYLE & FORMAT RULES:
- NEVER write report-style headings or labels anywhere inside the text (for example: COURSE ANALYSIS, DATA LIMITATION NOTICE, SYNTHESIS, REVIEW ANALYSIS, EXECUTIVE SUMMARY, DISCLAIMER, or AI SUMMARY).
- NEVER repeat course codes, course names, department names, or redundant metadata headers.
- Keep the tone plain, natural, neutral, and helpful for students—not formal or bureaucratic.
- Every field must consist of complete, grammatical sentences ending with proper punctuation. Never stop mid-sentence.
- Never repeat the same limitation caveat across multiple sections.

SECTION RULES:
- Include only sections actually supported by the review data below; omit unsupported or empty sections.
- "Teaching & Learning": Reported teaching methods, teaching effectiveness, and class engagement.
- "Learning Experience": Conceptual difficulty, mathematical intensity, pacing/workload comments, and disagreements.
- "Assessment & Evaluation": Exam structure, exam difficulty, and grading leniency patterns.

STRICT ACCURACY RULES:
- Use only the review data below. Treat "Not specified", "Not reported", and "None" as missing data.
- DO NOT invent teaching methods, ratings, exam formats, instructor names, prerequisites, policies, or student opinions.
- DO NOT turn a single student's opinion into a course-wide fact.
- With multiple reviews, clearly separate recurring patterns from conflicting opinions.
${limitedSampleGuidance}

${reviewDataHeading}
${reviewsText}
`.trim();
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    finishReason?: string;
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
      }>;
    };
  }>;
}

class GeminiIncompleteOutputError extends Error {
  constructor(public readonly reason: string) {
    super(`Gemini returned incomplete output (${reason}).`);
    this.name = "GeminiIncompleteOutputError";
  }
}

class GeminiTimeoutError extends Error {
  constructor() {
    super("Gemini request timed out.");
    this.name = "GeminiTimeoutError";
  }
}

class ClientAbortedError extends Error {
  constructor() {
    super("Client aborted the request.");
    this.name = "ClientAbortedError";
  }
}

class GeminiUpstreamError extends Error {
  constructor(public readonly statusCode: number) {
    super(`Gemini API returned status ${statusCode}.`);
    this.name = "GeminiUpstreamError";
  }
}

type BoundedJsonParseResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

async function readBoundedJsonObject(
  request: Request,
  maxBytes: number
): Promise<BoundedJsonParseResult> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const trimmed = contentLengthHeader.trim();
    if (/^\d+$/.test(trimmed) && Number(trimmed) > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: "Request body exceeds maximum allowed size.",
      };
    }
  }

  let bodyText = "";
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => undefined);
            return {
              ok: false,
              status: 413,
              error: "Request body exceeds maximum allowed size.",
            };
          }
          chunks.push(value);
        }
      }
    } catch {
      return {
        ok: false,
        status: 400,
        error: "Invalid JSON request body.",
      };
    }

    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    bodyText = new TextDecoder().decode(combined);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(bodyText);
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Invalid JSON request body.",
    };
  }

  if (
    parsedBody === null ||
    typeof parsedBody !== "object" ||
    Array.isArray(parsedBody)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Request body must be a JSON object.",
    };
  }

  return {
    ok: true,
    data: parsedBody as Record<string, unknown>,
  };
}

async function computeDatasetHash(params: {
  model: string;
  promptVersion: number;
  course: CourseSummarySourceCourse;
  totalReviewCount: number;
  reviews: readonly MappedReviewForPrompt[];
}): Promise<string> {
  const payload = JSON.stringify([
    params.model,
    params.promptVersion,
    params.course.course_code,
    params.course.course_name,
    params.totalReviewCount,
    params.reviews,
  ]);
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new ClientAbortedError());
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ClientAbortedError());
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function generateSummaryWithGemini(params: {
  prompt: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxOutputTokens: number;
  fetchImpl: typeof fetch;
  parentSignal?: AbortSignal;
}): Promise<string | null> {
  const controller = new AbortController();
  let timedOut = false;
  let clientAborted = false;

  const onParentAbort = () => {
    clientAborted = true;
    controller.abort(params.parentSignal?.reason);
  };

  if (params.parentSignal) {
    if (params.parentSignal.aborted) {
      throw new ClientAbortedError();
    }
    params.parentSignal.addEventListener("abort", onParentAbort, {
      once: true,
    });
  }

  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    controller.abort(new GeminiTimeoutError());
  }, params.timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;

    const response = await params.fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": params.apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: params.prompt }],
          },
        ],
        generationConfig: {
          maxOutputTokens: params.maxOutputTokens,
          responseMimeType: "application/json",
          responseSchema: SUMMARY_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingBudget: GEMINI_THINKING_BUDGET,
          },
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new GeminiUpstreamError(response.status);
    }

    const payload =
      (await response.json()) as GeminiGenerateContentResponse | null;
    const candidate = payload?.candidates?.[0];
    const finishReason = candidate?.finishReason;

    if (
      finishReason === "MAX_TOKENS" ||
      finishReason === "SAFETY" ||
      finishReason === "RECITATION" ||
      finishReason === "BLOCKLIST" ||
      finishReason === "PROHIBITED_CONTENT"
    ) {
      throw new GeminiIncompleteOutputError(finishReason);
    }

    const parts = candidate?.content?.parts ?? [];
    const text = parts
      .filter(
        (part) =>
          part &&
          part.thought !== true &&
          typeof part.text === "string"
      )
      .map((part) => part.text)
      .join("")
      .trim();

    return text || null;
  } catch (error) {
    if (timedOut || error instanceof GeminiTimeoutError) {
      throw new GeminiTimeoutError();
    }
    if (
      clientAborted ||
      params.parentSignal?.aborted ||
      error instanceof ClientAbortedError
    ) {
      throw new ClientAbortedError();
    }
    throw error;
  } finally {
    clearTimeout(timeoutHandle);
    if (params.parentSignal) {
      params.parentSignal.removeEventListener("abort", onParentAbort);
    }
  }
}

function buildRateLimitExceededResponse(
  result: RateLimitCheckResult,
  corsHeaders: Headers
): Response {
  const retryAfter = String(
    Math.max(1, Math.ceil(result.retryAfterSeconds))
  );
  const message =
    result.scope === "global"
      ? "Daily AI summary limit reached. Please try again tomorrow."
      : "Too many summary requests. Please wait before trying again.";
  return jsonResponse({ error: message }, 429, corsHeaders, {
    "Retry-After": retryAfter,
  });
}

export function createCourseSummaryHandler(
  deps: CourseSummaryDependencies
): (request: Request) => Promise<Response> {
  const allowedOrigins = deps.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;
  const model = deps.model ?? GEMINI_MODEL;
  const promptVersion = deps.promptVersion ?? SUMMARY_PROMPT_VERSION;
  const cacheTtlDays = deps.cacheTtlDays ?? SUMMARY_CACHE_TTL_DAYS;
  const leaseSeconds = deps.leaseSeconds ?? SUMMARY_LEASE_SECONDS;
  const pollMaxAttempts = deps.pollMaxAttempts ?? FOLLOWER_POLL_MAX_ATTEMPTS;
  const pollIntervalMs = deps.pollIntervalMs ?? FOLLOWER_POLL_INTERVAL_MS;
  const maxBodyBytes = deps.maxBodyBytes ?? MAX_REQUEST_BODY_BYTES;
  const maxPromptReviews = deps.maxPromptReviews ?? MAX_PROMPT_REVIEWS;
  const maxOutputTokens = deps.maxOutputTokens ?? GEMINI_MAX_OUTPUT_TOKENS;
  const fetchImpl = deps.fetchImpl ?? fetch;

  const twoTierLimiter = createTwoTierUpstashRateLimiter({
    getUpstashConfig: deps.getUpstashConfig ?? (() => ({})),
    fetchImpl,
  });

  const checkOuterRateLimit =
    deps.checkOuterRateLimit ??
    deps.checkRateLimit ??
    twoTierLimiter.checkOuterLimit;
  const checkGenerationRateLimit =
    deps.checkGenerationRateLimit ??
    deps.checkRateLimit ??
    twoTierLimiter.checkGenerationLimit;

  const getCacheStore = (): SummaryCacheStore => {
    if (!deps.cacheStore) {
      throw new ConfigurationError("Summary cache store is not configured.");
    }
    return deps.cacheStore;
  };

  return async (request: Request): Promise<Response> => {
    const requestOrigin = request.headers.get("origin");
    const { headers: corsHeaders, originAllowed } = buildCorsHeaders(
      requestOrigin,
      allowedOrigins
    );

    if (!originAllowed) {
      return jsonResponse({ error: "Origin not allowed." }, 403, corsHeaders);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return jsonResponse(
        { error: "Method not allowed. Use POST." },
        405,
        corsHeaders,
        { Allow: "POST, OPTIONS" }
      );
    }

    // 1. Validate request body size and courseId UUID.
    const bodyResult = await readBoundedJsonObject(request, maxBodyBytes);
    if ("error" in bodyResult) {
      return jsonResponse(
        { error: bodyResult.error },
        bodyResult.status,
        corsHeaders
      );
    }

    // Only accept courseId from the browser; never trust client-supplied review payloads.
    const rawCourseId = bodyResult.data.courseId;
    if (!isValidUuid(rawCourseId)) {
      return jsonResponse(
        { error: "A valid courseId UUID is required." },
        400,
        corsHeaders
      );
    }

    const courseId = rawCourseId.trim().toLowerCase();

    // 2 & 3. Validate trusted client IP and apply outer Upstash limit (60 req / 10 min).
    let outerRateLimit: RateLimitCheckResult;
    try {
      outerRateLimit = await checkOuterRateLimit(request);
    } catch (error) {
      console.error(
        "Outer rate limit check failed in course-summary:",
        error instanceof Error ? error.name : "UnknownError"
      );
      return jsonResponse(
        {
          error:
            "Summary service is temporarily unavailable. Please try again later.",
        },
        503,
        corsHeaders
      );
    }

    if (!outerRateLimit.allowed) {
      return buildRateLimitExceededResponse(outerRateLimit, corsHeaders);
    }

    // 4 & 5. Verify course exists and check persistent summary cache.
    let cacheStore: SummaryCacheStore;
    let initialCache: CacheLookupResult;
    try {
      cacheStore = getCacheStore();
      initialCache = await cacheStore.getCachedSummary({
        courseId,
        modelName: model,
        promptVersion,
      });
    } catch (error) {
      console.error(
        "Summary cache lookup failed in course-summary:",
        error instanceof Error ? error.name : "UnknownError"
      );
      return jsonResponse(
        {
          error:
            "Summary service is temporarily unavailable. Please try again later.",
        },
        503,
        corsHeaders
      );
    }

    if (!initialCache.courseExists) {
      return jsonResponse({ error: "Course not found." }, 404, corsHeaders);
    }

    if (initialCache.cacheHit && initialCache.summaryText) {
      return jsonResponse(
        { summary: initialCache.summaryText },
        200,
        corsHeaders
      );
    }

    // 6. On cache miss, acquire PostgreSQL generation lease.
    let leaseResult: LeaseAcquireResult;
    try {
      leaseResult = await cacheStore.acquireGenerationLease({
        courseId,
        modelName: model,
        promptVersion,
        leaseSeconds,
      });
    } catch (error) {
      console.error(
        "Lease acquisition failed in course-summary:",
        error instanceof Error ? error.name : "UnknownError"
      );
      return jsonResponse(
        {
          error:
            "Summary service is temporarily unavailable. Please try again later.",
        },
        503,
        corsHeaders
      );
    }

    if (leaseResult.status === "course_not_found") {
      return jsonResponse({ error: "Course not found." }, 404, corsHeaders);
    }

    if (leaseResult.status === "cache_hit") {
      return jsonResponse(
        { summary: leaseResult.summaryText },
        200,
        corsHeaders
      );
    }

    // 7. Another worker holds the lease: poll briefly without consuming Gemini quota.
    if (leaseResult.status === "lease_busy") {
      try {
        for (let attempt = 0; attempt < pollMaxAttempts; attempt++) {
          await abortableSleep(pollIntervalMs, request.signal);
          const polledCache = await cacheStore.getCachedSummary({
            courseId,
            modelName: model,
            promptVersion,
          });
          if (!polledCache.courseExists) {
            return jsonResponse(
              { error: "Course not found." },
              404,
              corsHeaders
            );
          }
          if (polledCache.cacheHit && polledCache.summaryText) {
            return jsonResponse(
              { summary: polledCache.summaryText },
              200,
              corsHeaders
            );
          }
        }
      } catch (error) {
        if (error instanceof ClientAbortedError) {
          return jsonResponse(
            { error: "Request was cancelled." },
            499,
            corsHeaders
          );
        }
        console.error(
          "Follower cache polling failed in course-summary:",
          error instanceof Error ? error.name : "UnknownError"
        );
        return jsonResponse(
          {
            error:
              "Summary service is temporarily unavailable. Please try again later.",
          },
          503,
          corsHeaders
        );
      }

      const retryAfter = String(
        Math.max(1, Math.min(leaseResult.retryAfterSeconds || 5, 30))
      );
      return jsonResponse(
        {
          error:
            "AI summary is currently being generated. Please try again shortly.",
        },
        503,
        corsHeaders,
        { "Retry-After": retryAfter }
      );
    }

    // Worker holds active generation lease. Ensure lock is always released unless
    // completeSummaryCache consumes it.
    const { lockToken, cacheRevision } = leaseResult;
    let leaseReleasedOrConsumed = false;

    const releaseLeaseSafely = async () => {
      if (leaseReleasedOrConsumed) {
        return;
      }
      leaseReleasedOrConsumed = true;
      try {
        await cacheStore.releaseSummaryLock({ courseId, lockToken });
      } catch (releaseError) {
        console.error(
          "Failed to release summary lease in course-summary:",
          releaseError instanceof Error ? releaseError.name : "UnknownError"
        );
      }
    };

    try {
      // 8 & 9. Check inner Upstash generation limits (10/10m per IP, 500/UTC day global).
      let generationRateLimit: RateLimitCheckResult;
      try {
        generationRateLimit = await checkGenerationRateLimit(request);
      } catch (error) {
        await releaseLeaseSafely();
        console.error(
          "Inner generation rate limit check failed in course-summary:",
          error instanceof Error ? error.name : "UnknownError"
        );
        return jsonResponse(
          {
            error:
              "Summary service is temporarily unavailable. Please try again later.",
          },
          503,
          corsHeaders
        );
      }

      if (!generationRateLimit.allowed) {
        await releaseLeaseSafely();
        return buildRateLimitExceededResponse(generationRateLimit, corsHeaders);
      }

      if (request.signal.aborted) {
        await releaseLeaseSafely();
        return jsonResponse(
          { error: "Request was cancelled." },
          499,
          corsHeaders
        );
      }

      // 10. Fetch the latest 50 reviews using existing deterministic ordering.
      let lookupResult: CourseSummaryLookupResult;
      try {
        lookupResult = await deps.fetchCourseAndReviews(courseId);
      } catch (error) {
        await releaseLeaseSafely();
        if (error instanceof ConfigurationError) {
          return jsonResponse(
            { error: "Course summary service is not configured." },
            503,
            corsHeaders
          );
        }

        console.error(
          "Supabase lookup failed in course-summary:",
          error instanceof Error ? error.name : "UnknownError"
        );
        return jsonResponse(
          { error: "Failed to load course review data." },
          502,
          corsHeaders
        );
      }

      if (!lookupResult.course) {
        await releaseLeaseSafely();
        return jsonResponse({ error: "Course not found." }, 404, corsHeaders);
      }

      const mappedReviews = lookupResult.reviews
        .map(mapReviewRecordForPrompt)
        .sort(compareReviewsNewestFirst);

      // Do not cache empty-review placeholder messages.
      if (mappedReviews.length === 0) {
        await releaseLeaseSafely();
        return jsonResponse(
          { summary: EMPTY_REVIEWS_SUMMARY },
          200,
          corsHeaders
        );
      }

      const geminiApiKey = deps.getGeminiApiKey()?.trim();
      if (!geminiApiKey) {
        await releaseLeaseSafely();
        return jsonResponse(
          { error: "AI summary service is not configured." },
          503,
          corsHeaders
        );
      }

      const includedReviews = mappedReviews.slice(0, maxPromptReviews);
      const totalReviewCount =
        typeof lookupResult.totalReviewCount === "number" &&
        Number.isFinite(lookupResult.totalReviewCount)
          ? Math.max(lookupResult.totalReviewCount, mappedReviews.length)
          : mappedReviews.length;

      const prompt = buildCourseSummaryPrompt(
        lookupResult.course,
        includedReviews,
        { totalReviewCount }
      );

      // 11. Generate summary via Gemini.
      let generatedText: string | null;
      try {
        generatedText = await generateSummaryWithGemini({
          prompt,
          apiKey: geminiApiKey,
          model,
          timeoutMs,
          maxOutputTokens,
          fetchImpl,
          parentSignal: request.signal,
        });
      } catch (error) {
        await releaseLeaseSafely();

        if (error instanceof ClientAbortedError) {
          return jsonResponse(
            { error: "Request was cancelled." },
            499,
            corsHeaders
          );
        }

        if (error instanceof GeminiTimeoutError) {
          console.error("Gemini request timed out in course-summary.");
          return jsonResponse(
            { error: "AI summary request timed out. Please try again later." },
            504,
            corsHeaders
          );
        }

        if (error instanceof GeminiIncompleteOutputError) {
          console.error(
            `Gemini incomplete output in course-summary: ${error.reason}`
          );
          return jsonResponse(
            {
              error:
                "AI summary could not be completed cleanly. Please try again.",
            },
            502,
            corsHeaders
          );
        }

        if (error instanceof GeminiUpstreamError) {
          console.error(
            `Gemini upstream error in course-summary: HTTP ${error.statusCode}`
          );
        } else {
          console.error(
            "Gemini invocation failed in course-summary:",
            error instanceof Error ? error.name : "UnknownError"
          );
        }

        return jsonResponse(
          {
            error:
              "AI summary is temporarily unavailable. Please try again later.",
          },
          502,
          corsHeaders
        );
      }

      // Do not cache empty Gemini output.
      if (!generatedText) {
        await releaseLeaseSafely();
        return jsonResponse(
          { summary: "Summary analysis not available." },
          200,
          corsHeaders
        );
      }

      // Validate structured JSON response before caching or returning.
      const validatedSummary = parseAndValidateStructuredSummary(
        generatedText,
        totalReviewCount
      );
      if (!validatedSummary) {
        await releaseLeaseSafely();
        console.error(
          "Gemini output failed structured summary validation in course-summary."
        );
        return jsonResponse(
          {
            error:
              "AI summary could not be generated cleanly. Please try again.",
          },
          502,
          corsHeaders
        );
      }

      const serializedSummary = JSON.stringify(validatedSummary);

      // 12. Conditionally save validated summary using original lockToken and cacheRevision.
      const datasetHash = await computeDatasetHash({
        model,
        promptVersion,
        course: lookupResult.course,
        totalReviewCount,
        reviews: includedReviews,
      });

      const sourceLatestCreatedAt = includedReviews[0]?.timestamp ?? null;

      try {
        const saved = await cacheStore.completeSummaryCache({
          courseId,
          lockToken,
          expectedRevision: cacheRevision,
          summaryText: serializedSummary,
          modelName: model,
          promptVersion,
          reviewCount: totalReviewCount,
          sampleCount: includedReviews.length,
          datasetHash,
          sourceLatestCreatedAt,
          ttlDays: cacheTtlDays,
        });
        if (saved) {
          leaseReleasedOrConsumed = true;
        } else {
          // Stale write was rejected (revision or lock changed mid-flight).
          await releaseLeaseSafely();
        }
      } catch (cacheWriteError) {
        console.error(
          "Failed to persist summary cache in course-summary:",
          cacheWriteError instanceof Error ? cacheWriteError.name : "UnknownError"
        );
        await releaseLeaseSafely();
      }

      // 13. Return { summary } (preserving existing contract with serialized structured JSON).
      return jsonResponse({ summary: serializedSummary }, 200, corsHeaders);
    } finally {
      await releaseLeaseSafely();
    }
  };
}
