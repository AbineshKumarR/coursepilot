import { supabase } from "../lib/supabase";
import type { Course, CourseWithDepartment, Department } from "../types/course";
import type { Review } from "../types/review";

/**
 * Aggregated metric inputs derived from course reviews.
 * - `wouldRecommendScores` maps to `Course.averageRating` (recommendation score)
 * - `conceptualDifficultyScores` maps to `Course.difficulty`
 * - `teachingEffectivenessScores` maps to `Course.teachingEffectiveness`
 * - `classEngagementScores` maps to `Course.classEngagement`
 */
export interface CourseReviewMetrics {
  wouldRecommendScores?: number[];
  conceptualDifficultyScores?: number[];
  teachingEffectivenessScores?: number[];
  classEngagementScores?: number[];
  reviewCount?: number;
}

function calculateAverage(values?: number[]): number {
  if (!values || values.length === 0) {
    return 0;
  }

  const validValues = values.filter((value) => Number.isFinite(value));
  if (validValues.length === 0) {
    return 0;
  }

  const total = validValues.reduce((sum, value) => sum + value, 0);
  return total / validValues.length;
}

/**
 * Group review metrics by `courseId` so each course's independent averages
 * can be computed without combining them into a single artificial score.
 */
export function groupReviewMetricsByCourse(
  reviews: Review[]
): Map<string, CourseReviewMetrics> {
  const metricsByCourse = new Map<string, CourseReviewMetrics>();

  for (const review of reviews) {
    const existing = metricsByCourse.get(review.courseId) ?? {
      wouldRecommendScores: [],
      conceptualDifficultyScores: [],
      teachingEffectivenessScores: [],
      classEngagementScores: [],
      reviewCount: 0,
    };

    if (typeof review.wouldRecommend === "number") {
      existing.wouldRecommendScores?.push(review.wouldRecommend);
    }
    if (typeof review.conceptualDifficulty === "number") {
      existing.conceptualDifficultyScores?.push(review.conceptualDifficulty);
    }
    if (typeof review.teachingEffectiveness === "number") {
      existing.teachingEffectivenessScores?.push(review.teachingEffectiveness);
    }
    if (typeof review.classEngagement === "number") {
      existing.classEngagementScores?.push(review.classEngagement);
    }
    existing.reviewCount = (existing.reviewCount ?? 0) + 1;

    metricsByCourse.set(review.courseId, existing);
  }

  return metricsByCourse;
}

/**
 * Convert a Supabase `CourseWithDepartment` record (and optional review metrics)
 * into the UI `Course` view model consumed by Explore components and filters.
 */
export function mapCourseToViewModel(
  course: CourseWithDepartment,
  metrics?: CourseReviewMetrics
): Course {
  return {
    id: course.id,
    code: course.course_code,
    name: course.course_name,
    department: course.department?.name ?? "General",
    instructor: "",
    credits: course.credits,
    description: "",
    averageRating: calculateAverage(metrics?.wouldRecommendScores),
    difficulty: calculateAverage(metrics?.conceptualDifficultyScores),
    teachingEffectiveness: calculateAverage(
      metrics?.teachingEffectivenessScores
    ),
    classEngagement: calculateAverage(metrics?.classEngagementScores),
    reviewCount: metrics?.reviewCount ?? 0,
    electiveType: course.elective_type ?? null,
    semester: course.semester ?? null,
    programme: course.programme ?? null,
    programmeInferred: course.programme_inferred,
    deliveryMode: course.delivery_mode ?? null,
  };
}

/**
 * Fetch all departments ordered alphabetically by name.
 */
export async function getDepartments(): Promise<Department[]> {
  const { data, error } = await supabase
    .from("departments")
    .select("id, name, created_at")
    .order("name", { ascending: true })
    .returns<Department[]>();

  if (error) {
    throw new Error(`Failed to fetch departments: ${error.message}`);
  }

  return data ?? [];
}

/**
 * Fetch all courses along with their associated department via the
 * `courses.department_id -> departments.id` foreign-key relationship.
 */
export async function getCourses(): Promise<CourseWithDepartment[]> {
  const { data, error } = await supabase
    .from("courses")
    .select(
      `
      id,
      course_code,
      course_name,
      department_id,
      credits,
      elective_type,
      semester,
      programme,
      programme_inferred,
      delivery_mode,
      created_at,
      department:departments (
        id,
        name,
        created_at
      )
    `
    )
    .order("course_code", { ascending: true })
    .order("id", { ascending: true })
    .returns<CourseWithDepartment[]>();

  if (error) {
    throw new Error(`Failed to fetch courses: ${error.message}`);
  }

  return data ?? [];
}
