import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import type { Course } from "../../types/course";
import type { Review } from "../../types/review";
import {
  type CourseSummaryErrorResult,
  fetchCourseSummary,
} from "../../services/courseSummaryService";
import { compareReviewsNewestFirst } from "../../services/reviewService";
import { hasCourseReviews } from "../../hooks/useCourseFilters";
import {
  getDeliveryModeLabel,
  getElectiveTypeLabel,
  getProgrammeInfo,
  getSemesterInfo,
} from "../../utils/courseMetadata";

import CourseAISummary from "./CourseAISummary";
import CourseReviewCard from "./CourseReviewCard";

interface CourseDetailProps {
  course: Course;
  reviews: Review[];
  onClose: () => void;
  onWriteReview?: (courseId: string) => void;
  reviewsUnavailable?: boolean;
  reviewsError?: string | null;
}

export default function CourseDetail({
  course,
  reviews,
  onClose,
  onWriteReview,
  reviewsUnavailable = false,
  reviewsError = null,
}: CourseDetailProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [canRetrySummary, setCanRetrySummary] = useState(false);
  const [summaryRetryNonce, setSummaryRetryNonce] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const rafId = window.requestAnimationFrame(() => {
      setMounted(true);
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  useEffect(() => {
    let isActive = true;
    const requestedCourseId = course.id;

    if (reviewsUnavailable) {
      setLoadingSummary(false);
      setSummary(
        "AI summary is unavailable because student reviews could not be loaded."
      );
      setSummaryError(null);
      setCanRetrySummary(false);
      return () => {
        isActive = false;
      };
    }

    if (reviews.length === 0) {
      setLoadingSummary(false);
      setSummary("No student reviews available to summarize yet.");
      setSummaryError(null);
      setCanRetrySummary(false);
      return () => {
        isActive = false;
      };
    }

    const loadSummary = async () => {
      setLoadingSummary(true);
      setSummary(null);
      setSummaryError(null);
      setCanRetrySummary(false);

      try {
        const result = await fetchCourseSummary(requestedCourseId);

        if (!isActive || requestedCourseId !== course.id) {
          return;
        }

        if (result.ok) {
          setSummary(result.summary);
          setSummaryError(null);
          setCanRetrySummary(false);
        } else {
          const errorResult = result as CourseSummaryErrorResult;
          setSummary(null);
          setSummaryError(errorResult.error);
          setCanRetrySummary(errorResult.retryable);
        }
      } catch (error) {
        console.error(
          "Failed to generate course summary:",
          error instanceof Error ? error.name : "UnknownError"
        );

        if (isActive && requestedCourseId === course.id) {
          setSummary(null);
          setSummaryError(
            "AI summary is temporarily unavailable. Please try again later."
          );
          setCanRetrySummary(true);
        }
      } finally {
        if (isActive && requestedCourseId === course.id) {
          setLoadingSummary(false);
        }
      }
    };

    void loadSummary();

    return () => {
      isActive = false;
    };
  }, [course.id, reviews.length, reviewsUnavailable, summaryRetryNonce]);

  const handleRetrySummary = () => {
    if (loadingSummary || !canRetrySummary) {
      return;
    }
    setSummaryRetryNonce((prev) => prev + 1);
  };

  const sortedReviews = [...reviews].sort(compareReviewsNewestFirst);

  const hasValidDept =
    course.department && course.department !== "General";

  const electiveTypeLabel = getElectiveTypeLabel(course.electiveType);
  const deliveryModeLabel = getDeliveryModeLabel(course.deliveryMode);
  const semesterInfo = getSemesterInfo(course.semester);
  const programmeInfo = getProgrammeInfo(
    course.programme,
    course.programmeInferred
  );

  const hasReviews = hasCourseReviews(course);
  const hasRating = hasReviews && course.averageRating > 0;
  const hasDifficulty = hasReviews && course.difficulty > 0;
  const hasTeachingEffectiveness =
    hasReviews && (course.teachingEffectiveness ?? 0) > 0;
  const hasClassEngagement = hasReviews && (course.classEngagement ?? 0) > 0;

  const ratingAccentClass = !hasRating
    ? "text-[#CBD5E1] border-white/[0.16] bg-white/[0.08]"
    : course.averageRating >= 4
      ? "text-emerald-300 border-emerald-400/25 bg-emerald-400/[0.10]"
      : course.averageRating >= 3
        ? "text-[#E2E8F0] border-white/[0.16] bg-white/[0.08]"
        : "text-rose-300 border-rose-400/25 bg-rose-400/[0.10]";

  const scoreFillPercent = hasRating
    ? Math.min(100, Math.max(0, (course.averageRating / 5) * 100))
    : 0;

  const modalContent = (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#030611]/[0.78] backdrop-blur-md overflow-hidden transition-opacity duration-200 motion-reduce:transition-none ${
        mounted ? "opacity-100" : "opacity-0"
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-detail-title"
        style={{
          scrollbarColor: "rgba(255, 255, 255, 0.22) transparent",
          scrollbarWidth: "thin",
        }}
        className={`relative w-full max-w-6xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto overscroll-contain rounded-2xl sm:rounded-3xl border border-white/[0.15] bg-[#0B101E]/[0.88] backdrop-blur-2xl text-[#F1F5F9] shadow-[0_24px_80px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all duration-200 motion-reduce:transition-none motion-reduce:transform-none [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20 hover:[&::-webkit-scrollbar-thumb]:bg-white/30 ${
          mounted
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 translate-y-2 scale-[0.985]"
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Top glass specular highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
        />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close course details"
          className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/[0.15] bg-white/[0.06] hover:bg-white/[0.14] hover:border-white/25 text-[#CBD5E1] hover:text-white transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/60"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6L6 18" />
            <path d="M6 6l12 12" />
          </svg>
        </button>

        <div className="p-5 sm:p-8 lg:p-10">
          {/* Course Heading */}
          <div className="mb-8 pb-6 border-b border-white/[0.10] pr-12">
            <div className="flex flex-wrap items-baseline gap-3 mb-3.5">
              {course.code && (
                <span className="inline-flex items-center rounded-lg border border-indigo-300/30 bg-indigo-400/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-100">
                  {course.code}
                </span>
              )}

              <h1
                id="course-detail-title"
                className="font-['Manrope',sans-serif] text-2xl sm:text-3xl lg:text-[32px] font-bold tracking-tight text-[#F8FAFC] leading-tight"
              >
                {course.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {hasValidDept && (
                  <span className="inline-flex items-center rounded-full border border-white/[0.16] bg-white/[0.07] px-3.5 py-1 text-xs font-medium tracking-wide text-[#E2E8F0]">
                    {course.department}
                  </span>
                )}

                {electiveTypeLabel && (
                  <span
                    className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-medium tracking-wide ${
                      course.electiveType === "open"
                        ? "border-sky-300/30 bg-sky-400/15 text-sky-100"
                        : "border-white/[0.16] bg-white/[0.07] text-[#E2E8F0]"
                    }`}
                  >
                    {electiveTypeLabel}
                  </span>
                )}

                {deliveryModeLabel && (
                  <span
                    className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-medium tracking-wide ${
                      course.deliveryMode === "Online"
                        ? "border-emerald-300/30 bg-emerald-400/15 text-emerald-100"
                        : "border-white/[0.14] bg-white/[0.06] text-[#E2E8F0]"
                    }`}
                  >
                    {deliveryModeLabel}
                  </span>
                )}

                {semesterInfo && (
                  <span
                    className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-medium tracking-wide ${
                      semesterInfo.isUnspecified
                        ? "border-white/[0.12] bg-white/[0.04] text-[#94A3B8]"
                        : "border-white/[0.14] bg-white/[0.06] text-[#E2E8F0]"
                    }`}
                  >
                    {semesterInfo.isUnspecified
                      ? `Semester: ${semesterInfo.raw}`
                      : semesterInfo.label}
                  </span>
                )}

                {programmeInfo && (
                  <span
                    title={programmeInfo.description}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-medium tracking-wide ${
                      programmeInfo.inferred
                        ? "border-amber-300/25 bg-amber-400/[0.08] text-amber-100/90"
                        : "border-white/[0.16] bg-white/[0.07] text-[#E2E8F0]"
                    }`}
                  >
                    <span>{programmeInfo.programme}</span>
                    {programmeInfo.inferred && (
                      <span className="text-[10px] uppercase tracking-wider text-amber-200/80">
                        Inferred
                      </span>
                    )}
                  </span>
                )}

                {typeof course.credits === "number" &&
                  Number.isFinite(course.credits) && (
                    <span className="inline-flex items-center rounded-full border border-white/[0.14] bg-white/[0.06] px-3.5 py-1 text-xs font-medium tracking-wide text-[#E2E8F0] tabular-nums">
                      {course.credits} Credits
                    </span>
                  )}

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-medium tracking-wide tabular-nums ${
                    reviewsUnavailable
                      ? "border-rose-400/25 bg-rose-500/[0.10] text-rose-200"
                      : "border-white/[0.12] bg-white/[0.04] text-[#CBD5E1]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      reviewsUnavailable ? "bg-rose-300/80" : "bg-slate-300/80"
                    }`}
                  />
                  {reviewsUnavailable
                    ? "Reviews unavailable"
                    : `${reviews.length} ${reviews.length === 1 ? "Response" : "Responses"}`}
                </span>
              </div>

              {onWriteReview && (
                <button
                  type="button"
                  onClick={() => onWriteReview(course.id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-indigo-950/50 hover:bg-indigo-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 cursor-pointer"
                >
                  <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                  <span>Write a Review</span>
                </button>
              )}
            </div>
          </div>

          {/* Main Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            {/* Left Column */}
            <div className="lg:col-span-4 space-y-5">
              {/* Recommendation Score */}
              <div className="rounded-2xl border border-white/[0.15] bg-gradient-to-br from-white/[0.09] via-white/[0.05] to-slate-400/[0.04] backdrop-blur-xl p-5 sm:p-6 shadow-[0_12px_32px_rgba(2,6,23,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#CBD5E1]">
                    Recommendation Score
                  </h4>

                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border ${ratingAccentClass}`}
                    aria-hidden="true"
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 mb-3 font-['Manrope',sans-serif] tabular-nums">
                  <span className="text-4xl font-extrabold tracking-tight text-[#F8FAFC]">
                    {hasRating ? course.averageRating.toFixed(1) : "N/A"}
                  </span>
                  {hasRating && (
                    <span className="text-base font-medium text-[#94A3B8]">
                      / 5
                    </span>
                  )}
                </div>

                <div
                  className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden mb-3"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-slate-400/75 via-slate-200/85 to-white/95"
                    style={{ width: `${scoreFillPercent}%` }}
                  />
                </div>

                <p className="text-xs text-[#94A3B8] leading-snug mb-4">
                  {hasRating
                    ? "Average would-recommend score from student responses"
                    : reviewsUnavailable
                      ? "Unable to load student reviews"
                      : "No student reviews yet"}
                </p>

                <div className="pt-4 border-t border-white/[0.10] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#94A3B8]">Conceptual Difficulty</span>
                    <span className="font-semibold text-[#F1F5F9] tabular-nums">
                      {hasDifficulty
                        ? `${course.difficulty.toFixed(1)} / 5`
                        : "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#94A3B8]">Teaching Effectiveness</span>
                    <span className="font-semibold text-[#F1F5F9] tabular-nums">
                      {hasTeachingEffectiveness
                        ? `${(course.teachingEffectiveness ?? 0).toFixed(1)} / 5`
                        : "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#94A3B8]">Class Engagement</span>
                    <span className="font-semibold text-[#F1F5F9] tabular-nums">
                      {hasClassEngagement
                        ? `${(course.classEngagement ?? 0).toFixed(1)} / 5`
                        : "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              {/* AI Summary */}
              <CourseAISummary
                summary={summary}
                loading={loadingSummary}
                error={summaryError}
                onRetry={canRetrySummary ? handleRetrySummary : undefined}
                reviewCount={reviews.length}
                reviewsUnavailable={reviewsUnavailable}
              />
            </div>

            {/* Right Column */}
            <div className="lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.10]">
                <div>
                  <h3 className="font-['Manrope',sans-serif] text-lg sm:text-xl font-bold tracking-tight text-[#F8FAFC]">
                    Full Student Responses
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Course structure, grading details, and student feedback
                  </p>
                </div>

                <span
                  className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums ${
                    reviewsUnavailable
                      ? "border-rose-400/25 bg-rose-500/[0.10] text-rose-200"
                      : "border-white/[0.12] bg-white/[0.05] text-[#CBD5E1]"
                  }`}
                >
                  {reviewsUnavailable
                    ? "Unavailable"
                    : `${reviews.length} ${reviews.length === 1 ? "Entry" : "Entries"}`}
                </span>
              </div>

              <div className="space-y-4 sm:space-y-5">
                {sortedReviews.length > 0 ? (
                  sortedReviews.map((review) => (
                    <CourseReviewCard
                      key={review.id}
                      review={review}
                    />
                  ))
                ) : reviewsUnavailable ? (
                  <div className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] p-8 text-center space-y-2">
                    <p className="text-sm font-medium text-rose-200">
                      Unable to load student reviews right now.
                    </p>
                    {reviewsError && (
                      <p className="text-xs text-rose-200/80">{reviewsError}</p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/[0.12] bg-white/[0.04] p-8 text-center space-y-2">
                    <h4 className="font-['Manrope',sans-serif] text-base sm:text-lg font-semibold tracking-tight text-[#F8FAFC]">
                      Every great choice begins with a shared experience.
                    </h4>
                    <p className="text-sm text-[#94A3B8] leading-relaxed">
                      Your experience could help someone make their next great choice.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
}