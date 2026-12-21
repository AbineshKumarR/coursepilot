import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import type { Course } from "../../types/course";
import {
  EXAM_STRUCTURE_OPTIONS,
  type RatingScore,
  type ReviewFormValues,
  type ReviewSubmissionPayload,
  type TeachingMethodName,
  type TeachingMethodRecord,
} from "../../types/review";
import {
  MAX_ADDITIONAL_COMMENTS_LENGTH,
  MAX_EXAM_STRUCTURE_OTHER_LENGTH,
  validateReviewForm,
  type ReviewFormField,
  type ReviewValidationErrors,
} from "../../utils/reviewValidation";
import RatingScaleInput from "./RatingScaleInput";
import CoursePicker from "./CoursePicker";
import ReviewSuccessModal from "./ReviewSuccessModal";
import useNetworkStatus from "../../hooks/useNetworkStatus";
import { getReviewSubmitErrorCopy } from "../../utils/errorMessages";

export interface ReviewFormProps {
  courses: Course[];
  teachingMethods: TeachingMethodRecord[];
  initialCourseId?: string;
  invalidCourseNotice?: string | null;
  onCourseChange?: (courseId: string) => void;
  /**
   * Optional navigation callback triggered from the success screen to inspect
   * the just-reviewed course inside `/explore`.
   */
  onViewCourseInExplore?: (courseId: string) => void;
  /**
   * Transactional Supabase submission handler (`submitReview`).
   * Resolves with the newly created review UUID on success.
   */
  onSubmitPayload?: (payload: ReviewSubmissionPayload) => Promise<string | void>;
}

const SCALE_DESCRIPTIONS: Record<
  | "teachingEffectiveness"
  | "classEngagement"
  | "conceptualDifficulty"
  | "mathematicalIntensity"
  | "examDifficulty"
  | "gradingLeniency"
  | "wouldRecommend",
  {
    lowLabel: string;
    highLabel: string;
    descriptions: Record<RatingScore, string>;
  }
> = {
  teachingEffectiveness: {
    lowLabel: "Very poor",
    highLabel: "Exceptional",
    descriptions: {
      1: "Very poor",
      2: "Unclear",
      3: "Adequate",
      4: "Clear",
      5: "Exceptional",
    },
  },
  classEngagement: {
    lowLabel: "Very dry",
    highLabel: "Highly engaging",
    descriptions: {
      1: "Very dry",
      2: "Passive",
      3: "Moderate",
      4: "Interactive",
      5: "Engaging",
    },
  },
  conceptualDifficulty: {
    lowLabel: "Very intuitive",
    highLabel: "Very challenging",
    descriptions: {
      1: "Very easy",
      2: "Manageable",
      3: "Moderate",
      4: "Demanding",
      5: "Very tough",
    },
  },
  mathematicalIntensity: {
    lowLabel: "Minimal math",
    highLabel: "Heavy math",
    descriptions: {
      1: "Minimal",
      2: "Light",
      3: "Moderate",
      4: "Math-heavy",
      5: "Intensive",
    },
  },
  examDifficulty: {
    lowLabel: "Very easy",
    highLabel: "Very tough",
    descriptions: {
      1: "Very easy",
      2: "Fairly easy",
      3: "Balanced",
      4: "Challenging",
      5: "Very tough",
    },
  },
  gradingLeniency: {
    lowLabel: "Very strict",
    highLabel: "Very lenient",
    descriptions: {
      1: "Very strict",
      2: "Strict",
      3: "Fair",
      4: "Generous",
      5: "Very lenient",
    },
  },
  wouldRecommend: {
    lowLabel: "Strongly avoid",
    highLabel: "Must take",
    descriptions: {
      1: "Avoid",
      2: "Hesitant",
      3: "Neutral",
      4: "Recommend",
      5: "Must take",
    },
  },
};

function createInitialValues(initialCourseId = ""): ReviewFormValues {
  return {
    courseId: initialCourseId,
    teachingMethods: [],
    teachingEffectiveness: null,
    classEngagement: null,
    conceptualDifficulty: null,
    mathematicalIntensity: null,
    examStructureOption: "",
    examStructureOther: "",
    examDifficulty: null,
    gradingLeniency: null,
    wouldRecommend: null,
    additionalComments: "",
  };
}

export default function ReviewForm({
  courses,
  teachingMethods,
  initialCourseId = "",
  invalidCourseNotice = null,
  onCourseChange,
  onViewCourseInExplore,
  onSubmitPayload,
}: ReviewFormProps) {
  const { isOnline } = useNetworkStatus();
  const [values, setValues] = useState<ReviewFormValues>(() =>
    createInitialValues(initialCourseId)
  );
  const [errors, setErrors] = useState<ReviewValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<{
    title: string;
    description?: string;
  } | null>(null);
  const [submittedReviewId, setSubmittedReviewId] = useState<string | null>(
    null
  );
  const [submittedCourseId, setSubmittedCourseId] = useState<string | null>(
    null
  );
  const [pickerResetNonce, setPickerResetNonce] = useState(0);

  const availableMethodNames = useMemo<TeachingMethodName[]>(() => {
    return Array.from(
      new Set(
        teachingMethods
          .map((method) => method.name.trim())
          .filter((name) => name.length > 0)
      )
    );
  }, [teachingMethods]);

  const validTeachingMethodNames = useMemo(
    () => new Set<string>(availableMethodNames),
    [availableMethodNames]
  );

  const hasIncompleteCatalogue = availableMethodNames.length === 0;

  const submittingRef = useRef(false);
  const isLocked =
    isSubmitting || submittedReviewId !== null || hasIncompleteCatalogue;

  const validCourseIds = useMemo(
    () => new Set(courses.map((course) => course.id)),
    [courses]
  );

  useEffect(() => {
    setValues((prev) =>
      prev.courseId === initialCourseId
        ? prev
        : { ...prev, courseId: initialCourseId }
    );
  }, [initialCourseId]);

  const clearFieldError = (field: ReviewFormField) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleToggleTeachingMethod = (method: TeachingMethodName) => {
    if (isSubmitting || submittedReviewId !== null) return;
    setSubmitError(null);
    clearFieldError("teachingMethods");

    setValues((prev) => {
      const exists = prev.teachingMethods.includes(method);
      const nextMethods = exists
        ? prev.teachingMethods.filter((item) => item !== method)
        : [...prev.teachingMethods, method];
      return {
        ...prev,
        teachingMethods: nextMethods,
      };
    });
  };

  const handleRatingChange = (
    field:
      | "teachingEffectiveness"
      | "classEngagement"
      | "conceptualDifficulty"
      | "mathematicalIntensity"
      | "examDifficulty"
      | "gradingLeniency"
      | "wouldRecommend",
    score: RatingScore
  ) => {
    if (isSubmitting || submittedReviewId !== null) return;
    setSubmitError(null);
    clearFieldError(field);
    setValues((prev) => ({
      ...prev,
      [field]: score,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || submittedReviewId !== null) return;

    setSubmitError(null);

    if (hasIncompleteCatalogue) {
      setSubmitError({
        title: "Unable to submit right now.",
        description:
          "Teaching methods catalogue is incomplete. Please retry loading before submitting.",
      });
      return;
    }

    const validation = validateReviewForm(
      values,
      validCourseIds,
      validTeachingMethodNames
    );
    if (!validation.valid || !validation.payload) {
      setErrors(validation.errors);
      return;
    }

    if (!onSubmitPayload) {
      setSubmitError({
        title: "Your review couldn't be submitted.",
        description: "Review submission service is temporarily unavailable.",
      });
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const targetCourseId = validation.payload.review.course_id;
      const createdId = await onSubmitPayload(validation.payload);
      setSubmittedCourseId(targetCourseId);
      setSubmittedReviewId(
        typeof createdId === "string" && createdId.trim() !== ""
          ? createdId
          : "submitted"
      );
    } catch (err) {
      if (import.meta.env?.DEV) {
        console.error("Review submission error:", err);
      }
      setSubmitError(getReviewSubmitErrorCopy({ isOnline, error: err }));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    if (isSubmitting) return;
    setValues(createInitialValues(initialCourseId));
    setErrors({});
    setSubmitError(null);
    setSubmittedReviewId(null);
    setSubmittedCourseId(null);
    setPickerResetNonce((prev) => prev + 1);
  };

  const examOtherLength = values.examStructureOther.length;
  const trimmedCommentLength = values.additionalComments.trim().length;
  const errorCount = Object.keys(errors).length;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Invalid query-param course notice */}
      {invalidCourseNotice && (
        <div
          role="status"
          className="rounded-2xl border border-amber-400/35 bg-amber-500/10 backdrop-blur-xl px-4 py-3.5 text-sm text-amber-100"
        >
          {invalidCourseNotice}
        </div>
      )}

      {/* Validation Summary */}
      {errorCount > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/35 bg-rose-500/10 backdrop-blur-xl px-4 py-3 text-sm text-rose-200"
        >
          Please complete {errorCount} highlighted{" "}
          {errorCount === 1 ? "field" : "fields"} before submitting.
        </div>
      )}

      {/* Submission Error */}
      {submitError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/35 bg-[#160b0f]/85 backdrop-blur-xl px-4 py-3.5 text-sm text-rose-100 space-y-1"
        >
          <p className="font-semibold text-white">{submitError.title}</p>
          {submitError.description && (
            <p className="text-xs sm:text-sm text-rose-200/90 leading-relaxed">
              {submitError.description}
            </p>
          )}
        </div>
      )}

      {/* Submission Success Modal */}
      {submittedReviewId && (
        <ReviewSuccessModal
          courseId={submittedCourseId}
          onViewCourseInExplore={onViewCourseInExplore}
          onSubmitAnother={handleReset}
        />
      )}

      {/* Section 1: Course Information */}
      <section className="rounded-2xl border border-white/[0.14] bg-[#0B101E]/[0.72] backdrop-blur-xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#CBD5E1]">
          1. Course Information
        </h2>

        <div className="space-y-2">
          <span className="block text-xs font-semibold uppercase tracking-wider text-[#E2E8F0]">
            Select Course <span className="text-rose-300">*</span>
          </span>

          <CoursePicker
            courses={courses}
            selectedCourseId={values.courseId}
            resetNonce={pickerResetNonce}
            disabled={isLocked || courses.length === 0}
            error={errors.courseId}
            onSelect={(nextId) => {
              if (isLocked) return;
              setSubmitError(null);
              clearFieldError("courseId");
              setValues((prev) => ({
                ...prev,
                courseId: nextId,
              }));
              onCourseChange?.(nextId);
            }}
          />
        </div>
      </section>

      {/* Section 2: Teaching Experience */}
      <section className="rounded-2xl border border-white/[0.14] bg-[#0B101E]/[0.72] backdrop-blur-xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] space-y-5">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#CBD5E1]">
          2. Teaching Experience
        </h2>

        <fieldset
          aria-invalid={Boolean(errors.teachingMethods)}
          aria-describedby={
            errors.teachingMethods ? "review-methods-error" : undefined
          }
          className="space-y-2.5"
        >
          <legend className="text-xs font-semibold uppercase tracking-wider text-[#E2E8F0]">
            Teaching Methods (select all that apply){" "}
            <span className="text-rose-300">*</span>
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {availableMethodNames.map((method) => {
              const checked = values.teachingMethods.includes(method);
              return (
                <label
                  key={method}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-all cursor-pointer select-none ${
                    checked
                      ? "border-white/55 bg-white/[0.14] text-white"
                      : errors.teachingMethods
                        ? "border-rose-400/40 bg-white/[0.03] text-[#CBD5E1] hover:bg-white/[0.07]"
                        : "border-white/[0.12] bg-white/[0.03] text-[#CBD5E1] hover:border-white/25 hover:bg-white/[0.07]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isLocked}
                    onChange={() => handleToggleTeachingMethod(method)}
                    className="h-4 w-4 rounded border-white/30 bg-slate-900 accent-white focus:ring-white/60"
                  />
                  <span className="leading-snug">{method}</span>
                </label>
              );
            })}
          </div>

          {errors.teachingMethods && (
            <p
              id="review-methods-error"
              role="alert"
              className="text-xs font-medium text-rose-300"
            >
              {errors.teachingMethods}
            </p>
          )}
        </fieldset>

        <RatingScaleInput
          id="review-teaching-effectiveness"
          label="Teaching Effectiveness"
          value={values.teachingEffectiveness}
          onChange={(score) =>
            handleRatingChange("teachingEffectiveness", score)
          }
          descriptions={SCALE_DESCRIPTIONS.teachingEffectiveness.descriptions}
          lowLabel={SCALE_DESCRIPTIONS.teachingEffectiveness.lowLabel}
          highLabel={SCALE_DESCRIPTIONS.teachingEffectiveness.highLabel}
          error={errors.teachingEffectiveness}
          disabled={isLocked}
        />

        <RatingScaleInput
          id="review-class-engagement"
          label="Class Engagement"
          value={values.classEngagement}
          onChange={(score) => handleRatingChange("classEngagement", score)}
          descriptions={SCALE_DESCRIPTIONS.classEngagement.descriptions}
          lowLabel={SCALE_DESCRIPTIONS.classEngagement.lowLabel}
          highLabel={SCALE_DESCRIPTIONS.classEngagement.highLabel}
          error={errors.classEngagement}
          disabled={isLocked}
        />
      </section>

      {/* Section 3: Difficulty */}
      <section className="rounded-2xl border border-white/[0.14] bg-[#0B101E]/[0.72] backdrop-blur-xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] space-y-5">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#CBD5E1]">
          3. Difficulty
        </h2>

        <RatingScaleInput
          id="review-conceptual-difficulty"
          label="Conceptual Difficulty"
          value={values.conceptualDifficulty}
          onChange={(score) =>
            handleRatingChange("conceptualDifficulty", score)
          }
          descriptions={SCALE_DESCRIPTIONS.conceptualDifficulty.descriptions}
          lowLabel={SCALE_DESCRIPTIONS.conceptualDifficulty.lowLabel}
          highLabel={SCALE_DESCRIPTIONS.conceptualDifficulty.highLabel}
          error={errors.conceptualDifficulty}
          disabled={isLocked}
        />

        <RatingScaleInput
          id="review-mathematical-intensity"
          label="Mathematical Intensity"
          value={values.mathematicalIntensity}
          onChange={(score) =>
            handleRatingChange("mathematicalIntensity", score)
          }
          descriptions={SCALE_DESCRIPTIONS.mathematicalIntensity.descriptions}
          lowLabel={SCALE_DESCRIPTIONS.mathematicalIntensity.lowLabel}
          highLabel={SCALE_DESCRIPTIONS.mathematicalIntensity.highLabel}
          error={errors.mathematicalIntensity}
          disabled={isLocked}
        />
      </section>

      {/* Section 4: Examination Experience */}
      <section className="rounded-2xl border border-white/[0.14] bg-[#0B101E]/[0.72] backdrop-blur-xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] space-y-5">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#CBD5E1]">
          4. Examination Experience
        </h2>

        <fieldset
          aria-invalid={Boolean(errors.examStructureOption)}
          aria-describedby={
            errors.examStructureOption ? "review-exam-opt-error" : undefined
          }
          className="space-y-2.5"
        >
          <legend className="text-xs font-semibold uppercase tracking-wider text-[#E2E8F0]">
            Examination Structure <span className="text-rose-300">*</span>
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {EXAM_STRUCTURE_OPTIONS.map((option) => {
              const selected = values.examStructureOption === option;
              return (
                <label
                  key={option}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all cursor-pointer select-none ${
                    selected
                      ? "border-white/55 bg-white/[0.14] text-white"
                      : errors.examStructureOption
                        ? "border-rose-400/40 bg-white/[0.03] text-[#CBD5E1] hover:bg-white/[0.07]"
                        : "border-white/[0.12] bg-white/[0.03] text-[#CBD5E1] hover:border-white/25 hover:bg-white/[0.07]"
                  }`}
                >
                  <input
                    type="radio"
                    name="examStructureOption"
                    value={option}
                    checked={selected}
                    disabled={isLocked}
                    onChange={() => {
                      setSubmitError(null);
                      clearFieldError("examStructureOption");
                      if (option !== "Other") {
                        clearFieldError("examStructureOther");
                      }
                      setValues((prev) => ({
                        ...prev,
                        examStructureOption: option,
                      }));
                    }}
                    className="h-4 w-4 border-white/30 bg-slate-900 accent-white focus:ring-white/60"
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>

          {errors.examStructureOption && (
            <p
              id="review-exam-opt-error"
              role="alert"
              className="text-xs font-medium text-rose-300"
            >
              {errors.examStructureOption}
            </p>
          )}
        </fieldset>

        {values.examStructureOption === "Other" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="review-exam-other"
                className="block text-xs font-semibold uppercase tracking-wider text-[#E2E8F0]"
              >
                Specify Examination Structure{" "}
                <span className="text-rose-300">*</span>
              </label>

              <span
                className={`text-xs font-medium tabular-nums ${
                  examOtherLength > MAX_EXAM_STRUCTURE_OTHER_LENGTH
                    ? "text-rose-300"
                    : "text-[#94A3B8]"
                }`}
              >
                {examOtherLength}/{MAX_EXAM_STRUCTURE_OTHER_LENGTH}
              </span>
            </div>

            <input
              id="review-exam-other"
              type="text"
              maxLength={MAX_EXAM_STRUCTURE_OTHER_LENGTH}
              value={values.examStructureOther}
              disabled={isLocked}
              aria-required="true"
              aria-invalid={Boolean(errors.examStructureOther)}
              aria-describedby={
                errors.examStructureOther ? "review-exam-other-error" : undefined
              }
              placeholder="e.g. 1 Midsem + Weekly Quizzes + Project"
              onChange={(event) => {
                setSubmitError(null);
                clearFieldError("examStructureOther");
                setValues((prev) => ({
                  ...prev,
                  examStructureOther: event.target.value,
                }));
              }}
              className={`w-full rounded-xl border bg-slate-950/75 px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/45 disabled:opacity-50 ${
                errors.examStructureOther
                  ? "border-rose-400/60"
                  : "border-white/15 focus:border-white/45"
              }`}
            />
            {errors.examStructureOther && (
              <p
                id="review-exam-other-error"
                role="alert"
                className="text-xs font-medium text-rose-300"
              >
                {errors.examStructureOther}
              </p>
            )}
          </div>
        )}

        <RatingScaleInput
          id="review-exam-difficulty"
          label="Exam Difficulty"
          value={values.examDifficulty}
          onChange={(score) => handleRatingChange("examDifficulty", score)}
          descriptions={SCALE_DESCRIPTIONS.examDifficulty.descriptions}
          lowLabel={SCALE_DESCRIPTIONS.examDifficulty.lowLabel}
          highLabel={SCALE_DESCRIPTIONS.examDifficulty.highLabel}
          error={errors.examDifficulty}
          disabled={isLocked}
        />

        <RatingScaleInput
          id="review-grading-leniency"
          label="Grading Leniency"
          value={values.gradingLeniency}
          onChange={(score) => handleRatingChange("gradingLeniency", score)}
          descriptions={SCALE_DESCRIPTIONS.gradingLeniency.descriptions}
          lowLabel={SCALE_DESCRIPTIONS.gradingLeniency.lowLabel}
          highLabel={SCALE_DESCRIPTIONS.gradingLeniency.highLabel}
          error={errors.gradingLeniency}
          disabled={isLocked}
        />
      </section>

      {/* Section 5: Overall Recommendation */}
      <section className="rounded-2xl border border-white/[0.14] bg-[#0B101E]/[0.72] backdrop-blur-xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] space-y-5">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#CBD5E1]">
          5. Overall Recommendation
        </h2>

        <RatingScaleInput
          id="review-would-recommend"
          label="Would Recommend"
          value={values.wouldRecommend}
          onChange={(score) => handleRatingChange("wouldRecommend", score)}
          descriptions={SCALE_DESCRIPTIONS.wouldRecommend.descriptions}
          lowLabel={SCALE_DESCRIPTIONS.wouldRecommend.lowLabel}
          highLabel={SCALE_DESCRIPTIONS.wouldRecommend.highLabel}
          error={errors.wouldRecommend}
          disabled={isLocked}
        />
      </section>

      {/* Section 6: Additional Comments */}
      <section className="rounded-2xl border border-white/[0.14] bg-[#0B101E]/[0.72] backdrop-blur-xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="review-additional-comments"
            className="text-xs font-bold uppercase tracking-[0.14em] text-[#CBD5E1]"
          >
            6. Additional Comments (Optional)
          </label>

          <span
            className={`text-xs font-medium tabular-nums ${
              trimmedCommentLength > MAX_ADDITIONAL_COMMENTS_LENGTH
                ? "text-rose-300"
                : "text-[#94A3B8]"
            }`}
          >
            {trimmedCommentLength} / {MAX_ADDITIONAL_COMMENTS_LENGTH}
          </span>
        </div>

        <textarea
          id="review-additional-comments"
          rows={4}
          value={values.additionalComments}
          disabled={isLocked}
          aria-invalid={Boolean(errors.additionalComments)}
          aria-describedby={
            errors.additionalComments ? "review-comments-error" : undefined
          }
          placeholder="Share tips on prerequisites, project workload, attendance, or exam preparation..."
          onChange={(event) => {
            setSubmitError(null);
            clearFieldError("additionalComments");
            setValues((prev) => ({
              ...prev,
              additionalComments: event.target.value,
            }));
          }}
          className={`w-full rounded-xl border bg-slate-950/75 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/45 disabled:opacity-50 ${
            errors.additionalComments
              ? "border-rose-400/60"
              : "border-white/15 focus:border-white/45"
          }`}
        />

        {errors.additionalComments && (
          <p
            id="review-comments-error"
            role="alert"
            className="text-xs font-medium text-rose-300"
          >
            {errors.additionalComments}
          </p>
        )}
      </section>

      {/* Form Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={handleReset}
          disabled={isSubmitting}
          className="w-full sm:w-auto rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2.5 text-sm font-semibold text-[#CBD5E1] hover:bg-white/[0.11] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
        >
          Reset Form
        </button>

        <button
          type="submit"
          disabled={isLocked}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3 text-sm font-bold text-slate-950 hover:bg-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <i
                className="fa-solid fa-circle-notch fa-spin"
                aria-hidden="true"
              />
              <span>Submitting...</span>
            </>
          ) : submittedReviewId !== null ? (
            <span>Submitted</span>
          ) : (
            <span>Submit Review</span>
          )}
        </button>
      </div>
    </form>
  );
}
