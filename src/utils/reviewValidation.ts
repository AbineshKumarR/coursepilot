import {
  EXAM_STRUCTURE_OPTIONS,
  type ExamStructureOption,
  type RatingScore,
  type ReviewFormValues,
  type ReviewSubmissionPayload,
  type TeachingMethodName,
} from "../types/review";

export const MAX_ADDITIONAL_COMMENTS_LENGTH = 1000;
export const MAX_EXAM_STRUCTURE_OTHER_LENGTH = 200;

export type ReviewFormField =
  | "courseId"
  | "teachingMethods"
  | "teachingEffectiveness"
  | "classEngagement"
  | "conceptualDifficulty"
  | "mathematicalIntensity"
  | "examStructureOption"
  | "examStructureOther"
  | "examDifficulty"
  | "gradingLeniency"
  | "wouldRecommend"
  | "additionalComments";

export type ReviewValidationErrors = Partial<Record<ReviewFormField, string>>;

export interface ReviewValidationResult {
  valid: boolean;
  errors: ReviewValidationErrors;
  payload: ReviewSubmissionPayload | null;
}

function isValidRatingScore(value: number | null): value is RatingScore {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}

function isExamStructureOption(value: string): value is ExamStructureOption {
  return (EXAM_STRUCTURE_OPTIONS as readonly string[]).includes(value);
}

/**
 * Validate all review form fields and produce a typed `ReviewSubmissionPayload`
 * matching the Supabase schema when valid.
 */
export function validateReviewForm(
  values: ReviewFormValues,
  validCourseIds?: ReadonlySet<string>,
  validTeachingMethodNames?: ReadonlySet<string>
): ReviewValidationResult {
  const errors: ReviewValidationErrors = {};

  const trimmedCourseId = values.courseId.trim();
  if (!trimmedCourseId) {
    errors.courseId = "Please select a course.";
  } else if (validCourseIds && !validCourseIds.has(trimmedCourseId)) {
    errors.courseId = "Please select a valid course from the catalogue.";
  }

  const uniqueMethods = Array.from(
    new Set(
      values.teachingMethods
        .map((method) => method.trim())
        .filter((method) =>
          validTeachingMethodNames
            ? validTeachingMethodNames.has(method)
            : method.length > 0
        )
    )
  );
  if (uniqueMethods.length === 0) {
    errors.teachingMethods = "Select at least one teaching method.";
  }

  if (!isValidRatingScore(values.teachingEffectiveness)) {
    errors.teachingEffectiveness =
      "Select a teaching effectiveness rating from 1 to 5.";
  }

  if (!isValidRatingScore(values.classEngagement)) {
    errors.classEngagement =
      "Select a class engagement rating from 1 to 5.";
  }

  if (!isValidRatingScore(values.conceptualDifficulty)) {
    errors.conceptualDifficulty =
      "Select a conceptual difficulty rating from 1 to 5.";
  }

  if (!isValidRatingScore(values.mathematicalIntensity)) {
    errors.mathematicalIntensity =
      "Select a mathematical intensity rating from 1 to 5.";
  }

  const trimmedExamOther = values.examStructureOther.trim();
  if (!isExamStructureOption(values.examStructureOption)) {
    errors.examStructureOption = "Please select an examination structure.";
  } else if (values.examStructureOption === "Other") {
    if (!trimmedExamOther) {
      errors.examStructureOther =
        "Please specify the examination structure.";
    } else if (trimmedExamOther.length > MAX_EXAM_STRUCTURE_OTHER_LENGTH) {
      errors.examStructureOther = `Examination details must be ${MAX_EXAM_STRUCTURE_OTHER_LENGTH} characters or fewer.`;
    }
  }

  if (!isValidRatingScore(values.examDifficulty)) {
    errors.examDifficulty = "Select an exam difficulty rating from 1 to 5.";
  }

  if (!isValidRatingScore(values.gradingLeniency)) {
    errors.gradingLeniency = "Select a grading leniency rating from 1 to 5.";
  }

  if (!isValidRatingScore(values.wouldRecommend)) {
    errors.wouldRecommend = "Select a recommendation score from 1 to 5.";
  }

  const trimmedComments = values.additionalComments.trim();
  if (trimmedComments.length > MAX_ADDITIONAL_COMMENTS_LENGTH) {
    errors.additionalComments = `Additional comments must be ${MAX_ADDITIONAL_COMMENTS_LENGTH} characters or fewer (currently ${trimmedComments.length}).`;
  }

  if (Object.keys(errors).length > 0) {
    return {
      valid: false,
      errors,
      payload: null,
    };
  }

  // TypeScript narrowing guarantees these are valid once `errors` is empty
  const resolvedExamStructure =
    values.examStructureOption as ExamStructureOption;
  const resolvedExamStructureOther =
    resolvedExamStructure === "Other" ? trimmedExamOther : null;

  const payload: ReviewSubmissionPayload = {
    review: {
      course_id: trimmedCourseId,
      teaching_effectiveness: values.teachingEffectiveness as RatingScore,
      class_engagement: values.classEngagement as RatingScore,
      conceptual_difficulty: values.conceptualDifficulty as RatingScore,
      mathematical_intensity: values.mathematicalIntensity as RatingScore,
      exam_structure: resolvedExamStructure,
      exam_structure_other: resolvedExamStructureOther,
      exam_difficulty: values.examDifficulty as RatingScore,
      grading_leniency: values.gradingLeniency as RatingScore,
      would_recommend: values.wouldRecommend as RatingScore,
      additional_comments: trimmedComments.length > 0 ? trimmedComments : null,
    },
    teaching_methods: uniqueMethods,
  };

  return {
    valid: true,
    errors: {},
    payload,
  };
}
