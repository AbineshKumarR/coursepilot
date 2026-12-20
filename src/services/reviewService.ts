import { supabase } from "../lib/supabase";
import type {
  Review,
  ReviewRecord,
  ReviewSubmissionPayload,
  SubmitReviewRpcArgs,
  TeachingMethodName,
  TeachingMethodRecord,
} from "../types/review";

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

export interface RpcCaller {
  rpc: (
    fn: string,
    args?: Record<string, unknown>
  ) => PromiseLike<{
    data: unknown;
    error: { message: string } | null;
  }>;
}

/**
 * Map a Supabase `ReviewRecord` (with embedded teaching methods) into the
 * frontend `Review` model without fabricating missing fields.
 */
export function mapReviewToViewModel(record: ReviewRecord): Review {
  const teachingMethods = Array.from(
    new Set(
      (record.review_teaching_methods ?? [])
        .map((entry) => entry.teaching_methods?.name?.trim())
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

/**
 * Deterministic comparator matching `ORDER BY created_at DESC, id DESC`.
 */
export function compareReviewsNewestFirst(a: Review, b: Review): number {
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

/**
 * Fetch reviews from Supabase ordered newest first (`created_at DESC`, then
 * `id DESC` for deterministic tie-breaking), embedding associated teaching
 * methods via `review_teaching_methods` and `teaching_methods`.
 * Optionally filters by `courseId`.
 */
export async function getReviews(
  courseId?: string,
  client: typeof supabase = supabase
): Promise<Review[]> {
  let query = client
    .from("reviews")
    .select(REVIEW_SELECT_QUERY)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (courseId) {
    query = query.eq("course_id", courseId);
  }

  const { data, error } = await query.returns<ReviewRecord[]>();

  if (error) {
    throw new Error(`Failed to fetch reviews: ${error.message}`);
  }

  return (data ?? []).map(mapReviewToViewModel);
}

/**
 * Fetch the teaching_methods catalogue from Supabase ordered alphabetically.
 */
export async function getTeachingMethods(): Promise<TeachingMethodRecord[]> {
  const { data, error } = await supabase
    .from("teaching_methods")
    .select("id, name")
    .order("name", { ascending: true })
    .returns<TeachingMethodRecord[]>();

  if (error) {
    throw new Error(`Failed to fetch teaching methods: ${error.message}`);
  }

  return data ?? [];
}

/**
 * Map selected teaching method names to their database UUIDs using the loaded
 * `teaching_methods` catalogue (no hardcoded UUIDs).
 */
export function mapTeachingMethodNamesToIds(
  methodNames: readonly TeachingMethodName[],
  teachingMethods: readonly TeachingMethodRecord[]
): string[] {
  const idByName = new Map<string, string>();
  for (const method of teachingMethods) {
    const normalized = method.name.trim();
    if (normalized && method.id) {
      idByName.set(normalized, method.id);
    }
  }

  const resolvedIds: string[] = [];
  const seenIds = new Set<string>();

  for (const name of methodNames) {
    const methodId = idByName.get(name.trim());
    if (!methodId) {
      throw new Error(
        `Unable to resolve teaching method "${name}" from the database catalogue.`
      );
    }
    if (!seenIds.has(methodId)) {
      seenIds.add(methodId);
      resolvedIds.push(methodId);
    }
  }

  if (resolvedIds.length === 0) {
    throw new Error("At least one valid teaching method is required.");
  }

  return resolvedIds;
}

/**
 * Build the exact argument object expected by `public.submit_review(...)`.
 */
export function buildSubmitReviewRpcArgs(
  payload: ReviewSubmissionPayload,
  teachingMethods: readonly TeachingMethodRecord[]
): SubmitReviewRpcArgs {
  const teachingMethodIds = mapTeachingMethodNamesToIds(
    payload.teaching_methods,
    teachingMethods
  );

  return {
    p_course_id: payload.review.course_id,
    p_teaching_effectiveness: payload.review.teaching_effectiveness,
    p_class_engagement: payload.review.class_engagement,
    p_conceptual_difficulty: payload.review.conceptual_difficulty,
    p_mathematical_intensity: payload.review.mathematical_intensity,
    p_exam_structure: payload.review.exam_structure,
    p_exam_structure_other: payload.review.exam_structure_other,
    p_exam_difficulty: payload.review.exam_difficulty,
    p_grading_leniency: payload.review.grading_leniency,
    p_would_recommend: payload.review.would_recommend,
    p_additional_comments: payload.review.additional_comments,
    p_teaching_method_ids: teachingMethodIds,
  };
}

/**
 * Submit a validated review payload atomically via Supabase RPC `submit_review`
 * and return the newly created review UUID.
 */
export async function submitReview(
  payload: ReviewSubmissionPayload,
  teachingMethods?: readonly TeachingMethodRecord[],
  client: RpcCaller = supabase
): Promise<string> {
  const catalogue =
    teachingMethods && teachingMethods.length > 0
      ? teachingMethods
      : await getTeachingMethods();

  const args = buildSubmitReviewRpcArgs(payload, catalogue);
  const { data, error } = await client.rpc(
    "submit_review",
    args as unknown as Record<string, unknown>
  );

  if (error) {
    throw new Error(`Failed to submit review: ${error.message}`);
  }

  if (typeof data !== "string" || data.trim() === "") {
    throw new Error(
      "Review submission did not return a valid review identifier."
    );
  }

  return data;
}
