import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  type CacheLookupResult,
  ConfigurationError,
  type CourseSummaryLookupResult,
  type CourseSummarySourceCourse,
  type CourseSummarySourceReviewRecord,
  type LeaseAcquireResult,
  MAX_PROMPT_REVIEWS,
  type SummaryCacheCompleteInput,
  type SummaryCacheStore,
  createCourseSummaryHandler,
  parseAllowedOrigins,
  parseValidCacheRevision,
} from "./summaryHandler.ts";

const REVIEW_SELECT_QUERY = `
  id,
  course_id,
  teaching_effectiveness,
  class_engagement,
  conceptual_difficulty,
  mathematical_intensity,
  exam_difficulty,
  grading_leniency,
  would_recommend,
  exam_structure,
  exam_structure_other,
  additional_comments,
  created_at,
  review_teaching_methods (
    teaching_methods (
      id,
      name
    )
  )
`;

let cachedAnonClient: {
  url: string;
  key: string;
  client: SupabaseClient;
} | null = null;

function getAnonSupabaseClient(): SupabaseClient {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")?.trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new ConfigurationError(
      "Missing public Supabase environment configuration."
    );
  }

  if (
    cachedAnonClient &&
    cachedAnonClient.url === supabaseUrl &&
    cachedAnonClient.key === supabaseAnonKey
  ) {
    return cachedAnonClient.client;
  }

  // Reuse a stateless anon client across warm isolate requests so existing
  // public SELECT RLS policies always apply without re-initializing per request.
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  cachedAnonClient = { url: supabaseUrl, key: supabaseAnonKey, client };
  return client;
}

async function fetchCourseAndReviews(
  courseId: string
): Promise<CourseSummaryLookupResult> {
  const supabase = getAnonSupabaseClient();

  const { data: courseData, error: courseError } = await supabase
    .from("courses")
    .select("id, course_code, course_name")
    .eq("id", courseId)
    .maybeSingle<CourseSummarySourceCourse>();

  if (courseError) {
    throw new Error(`Course lookup error: ${courseError.code ?? "UNKNOWN"}`);
  }

  if (!courseData) {
    return { course: null, reviews: [] };
  }

  const { data: reviewData, count, error: reviewError } = await supabase
    .from("reviews")
    .select(REVIEW_SELECT_QUERY, { count: "exact" })
    .eq("course_id", courseId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(MAX_PROMPT_REVIEWS)
    .returns<CourseSummarySourceReviewRecord[]>();

  if (reviewError) {
    throw new Error(`Review lookup error: ${reviewError.code ?? "UNKNOWN"}`);
  }

  const reviews = reviewData ?? [];
  return {
    course: courseData,
    reviews,
    totalReviewCount: typeof count === "number" ? count : reviews.length,
  };
}

function getSummaryCacheSecret(): string {
  const secret = Deno.env.get("SUMMARY_CACHE_SECRET")?.trim();
  if (!secret) {
    throw new ConfigurationError("Missing summary cache secret configuration.");
  }
  return secret;
}

function firstRpcRow<T>(data: unknown): T | null {
  if (Array.isArray(data)) {
    return (data[0] as T | undefined) ?? null;
  }
  if (data && typeof data === "object") {
    return data as T;
  }
  return null;
}

const supabaseCacheStore: SummaryCacheStore = {
  async getCachedSummary({ courseId, modelName, promptVersion }): Promise<CacheLookupResult> {
    const supabase = getAnonSupabaseClient();
    const cacheSecret = getSummaryCacheSecret();

    const { data, error } = await supabase.rpc("get_course_summary_cache", {
      p_course_id: courseId,
      p_cache_secret: cacheSecret,
      p_model_name: modelName,
      p_prompt_version: promptVersion,
    });

    if (error) {
      throw new Error(`Cache lookup RPC failed: ${error.code ?? "UNKNOWN"}`);
    }

    const row = firstRpcRow<{
      course_exists?: boolean;
      cache_hit?: boolean;
      summary_text?: string | null;
    }>(data);

    return {
      courseExists: row?.course_exists === true,
      cacheHit: row?.cache_hit === true,
      summaryText: typeof row?.summary_text === "string" ? row.summary_text : null,
    };
  },

  async acquireGenerationLease({
    courseId,
    modelName,
    promptVersion,
    leaseSeconds,
  }): Promise<LeaseAcquireResult> {
    const supabase = getAnonSupabaseClient();
    const cacheSecret = getSummaryCacheSecret();

    const { data, error } = await supabase.rpc("acquire_summary_generation_lease", {
      p_course_id: courseId,
      p_cache_secret: cacheSecret,
      p_model_name: modelName,
      p_prompt_version: promptVersion,
      p_lease_seconds: leaseSeconds,
    });

    if (error) {
      throw new Error(`Acquire lease RPC failed: ${error.code ?? "UNKNOWN"}`);
    }

    const row = firstRpcRow<{
      lease_status?: string;
      summary_text?: string | null;
      lock_token?: string | null;
      cache_revision?: number | string | null;
      retry_after_seconds?: number | null;
    }>(data);

    if (!row) {
      throw new Error("Acquire lease RPC returned empty result.");
    }

    if (row.lease_status === "course_not_found") {
      return { status: "course_not_found" };
    }

    if (row.lease_status === "cache_hit" && typeof row.summary_text === "string") {
      return { status: "cache_hit", summaryText: row.summary_text };
    }

    if (row.lease_status === "lease_busy") {
      return {
        status: "lease_busy",
        retryAfterSeconds: Number(row.retry_after_seconds) || 5,
      };
    }

    if (row.lease_status === "acquired" && typeof row.lock_token === "string") {
      return {
        status: "acquired",
        lockToken: row.lock_token,
        cacheRevision: parseValidCacheRevision(row.cache_revision),
      };
    }

    throw new Error("Acquire lease RPC returned unexpected status.");
  },

  async completeSummaryCache(input: SummaryCacheCompleteInput): Promise<boolean> {
    const supabase = getAnonSupabaseClient();
    const cacheSecret = getSummaryCacheSecret();

    const { data, error } = await supabase.rpc("complete_summary_cache", {
      p_course_id: input.courseId,
      p_cache_secret: cacheSecret,
      p_lock_token: input.lockToken,
      p_expected_revision: input.expectedRevision,
      p_summary_text: input.summaryText,
      p_model_name: input.modelName,
      p_prompt_version: input.promptVersion,
      p_review_count: input.reviewCount,
      p_sample_count: input.sampleCount,
      p_dataset_hash: input.datasetHash,
      p_source_latest_created_at: input.sourceLatestCreatedAt,
      p_ttl_days: input.ttlDays,
    });

    if (error) {
      throw new Error(`Complete cache RPC failed: ${error.code ?? "UNKNOWN"}`);
    }

    return data === true;
  },

  async releaseSummaryLock({ courseId, lockToken }): Promise<void> {
    const supabase = getAnonSupabaseClient();
    const cacheSecret = getSummaryCacheSecret();

    const { error } = await supabase.rpc("release_summary_cache_lock", {
      p_course_id: courseId,
      p_cache_secret: cacheSecret,
      p_lock_token: lockToken,
    });

    if (error) {
      throw new Error(`Release lease RPC failed: ${error.code ?? "UNKNOWN"}`);
    }
  },
};

const handler = createCourseSummaryHandler({
  fetchCourseAndReviews,
  cacheStore: supabaseCacheStore,
  getGeminiApiKey: () => Deno.env.get("GEMINI_API_KEY"),
  getUpstashConfig: () => ({
    url: Deno.env.get("UPSTASH_REDIS_REST_URL"),
    token: Deno.env.get("UPSTASH_REDIS_REST_TOKEN"),
  }),
  allowedOrigins: parseAllowedOrigins(Deno.env.get("ALLOWED_ORIGINS")),
});

Deno.serve(handler);
