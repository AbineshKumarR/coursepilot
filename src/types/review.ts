/**
 * Supabase `teaching_methods` table row.
 */
export interface TeachingMethodRecord {
  id: string;
  name: string;
}

/**
 * Embedded `review_teaching_methods` -> `teaching_methods` relation shape.
 */
export interface ReviewTeachingMethodJoin {
  teaching_methods: TeachingMethodRecord | null;
}

/**
 * Supabase `reviews` table row with embedded teaching methods.
 */
export interface ReviewRecord {
  id: string;
  course_id: string;
  teaching_effectiveness: number;
  class_engagement: number;
  conceptual_difficulty: number;
  mathematical_intensity: number;
  exam_difficulty: number;
  grading_leniency: number;
  would_recommend: number;
  exam_structure: string | null;
  exam_structure_other: string | null;
  additional_comments: string | null;
  created_at: string;
  review_teaching_methods?: ReviewTeachingMethodJoin[];
}

export type RatingScore = 1 | 2 | 3 | 4 | 5;

export type TeachingMethodName = string;

export const EXAM_STRUCTURE_OPTIONS = [
  "2 CTs + Endsem",
  "Midsem + Endsem",
  "Other",
] as const;

export type ExamStructureOption = (typeof EXAM_STRUCTURE_OPTIONS)[number];

/**
 * Controlled form state for the Stage 2B-1 review submission UI.
 * Required ratings intentionally start as `null` (no silent default).
 */
export interface ReviewFormValues {
  courseId: string;
  teachingMethods: TeachingMethodName[];
  teachingEffectiveness: RatingScore | null;
  classEngagement: RatingScore | null;
  conceptualDifficulty: RatingScore | null;
  mathematicalIntensity: RatingScore | null;
  examStructureOption: ExamStructureOption | "";
  examStructureOther: string;
  examDifficulty: RatingScore | null;
  gradingLeniency: RatingScore | null;
  wouldRecommend: RatingScore | null;
  additionalComments: string;
}

/**
 * Typed submission payload matching the Supabase `reviews` and
 * `review_teaching_methods` schema for Stage 2B-2 transactional writes.
 */
export interface ReviewSubmissionPayload {
  review: {
    course_id: string;
    teaching_effectiveness: RatingScore;
    class_engagement: RatingScore;
    conceptual_difficulty: RatingScore;
    mathematical_intensity: RatingScore;
    exam_structure: ExamStructureOption;
    exam_structure_other: string | null;
    exam_difficulty: RatingScore;
    grading_leniency: RatingScore;
    would_recommend: RatingScore;
    additional_comments: string | null;
  };
  teaching_methods: TeachingMethodName[];
}

/**
 * Exact PostgreSQL RPC argument payload for `public.submit_review(...)`.
 */
export interface SubmitReviewRpcArgs {
  p_course_id: string;
  p_teaching_effectiveness: RatingScore;
  p_class_engagement: RatingScore;
  p_conceptual_difficulty: RatingScore;
  p_mathematical_intensity: RatingScore;
  p_exam_structure: ExamStructureOption;
  p_exam_structure_other: string | null;
  p_exam_difficulty: RatingScore;
  p_grading_leniency: RatingScore;
  p_would_recommend: RatingScore;
  p_additional_comments: string | null;
  p_teaching_method_ids: string[];
}

/**
 * Frontend `Review` view model.
 * Supabase-backed fields are populated from `reviews` and `teaching_methods`;
 * legacy CSV/mock fields remain optional for backward compatibility with
 * `constants.tsx` and `dataLoader.ts`.
 */
export interface Review {
  id: string;
  courseId: string;
  timestamp: string;
  examStructure: string;
  comment: string;
  teachingMethods?: string[];
  teachingEffectiveness?: number;
  classEngagement?: number;
  conceptualDifficulty?: number;
  mathematicalIntensity?: number;
  examDifficulty?: number;
  gradingLeniency?: number;
  wouldRecommend?: number;
  // Legacy CSV/mock fields (not fabricated for Supabase reviews)
  reviewerName?: string;
  rating?: number;
  teachingMethod?: string;
  leniency?: string;
  gradingComments?: string;
  extraClasses?: string;
  yearOfStudy?: string;
  section?: string;
  department?: string;
}
