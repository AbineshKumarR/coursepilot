import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import type { Course } from "../../types/course";
import type { Review } from "../../types/review";
import { getCourseSummary } from "../../services/geminiService";

import CourseAISummary from "./CourseAISummary";
import CourseReviewCard from "./CourseReviewCard";

interface CourseDetailProps {
  course: Course;
  reviews: Review[];
  onClose: () => void;
}

export default function CourseDetail({
  course,
  reviews,
  onClose,
}: CourseDetailProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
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

    const fetchSummary = async () => {
      setLoadingSummary(true);
      setSummary(null);

      try {
        const result = await getCourseSummary(course, reviews);

        if (isActive) {
          setSummary(result);
        }
      } catch (error) {
        console.error("Failed to generate course summary:", error);

        if (isActive) {
          setSummary(null);
        }
      } finally {
        if (isActive) {
          setLoadingSummary(false);
        }
      }
    };

    fetchSummary();

    return () => {
      isActive = false;
    };
  }, [course, reviews]);

  const hasValidDept =
    course.department && course.department !== "General";

  const ratingAccentClass =
    course.averageRating >= 4
      ? "text-emerald-300 border-emerald-400/25 bg-emerald-400/[0.10]"
      : course.averageRating >= 3
        ? "text-[#E2E8F0] border-white/[0.16] bg-white/[0.08]"
        : "text-rose-300 border-rose-400/25 bg-rose-400/[0.10]";

  const scoreFillPercent = Math.min(
    100,
    Math.max(0, (course.averageRating / 5) * 100)
  );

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
            <h1
              id="course-detail-title"
              className="font-['Manrope',sans-serif] text-2xl sm:text-3xl lg:text-[32px] font-bold tracking-tight text-[#F8FAFC] leading-tight mb-3.5"
            >
              {course.name}
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              {hasValidDept && (
                <span className="inline-flex items-center rounded-full border border-white/[0.16] bg-white/[0.07] px-3.5 py-1 text-xs font-medium tracking-wide text-[#E2E8F0]">
                  {course.department}
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-3.5 py-1 text-xs font-medium tracking-wide text-[#CBD5E1] tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300/80" />
                {reviews.length} Responses
              </span>
            </div>
          </div>

          {/* Main Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            {/* Left Column */}
            <div className="lg:col-span-4 space-y-5">
              {/* Easiness Score */}
              <div className="rounded-2xl border border-white/[0.15] bg-gradient-to-br from-white/[0.09] via-white/[0.05] to-slate-400/[0.04] backdrop-blur-xl p-5 sm:p-6 shadow-[0_12px_32px_rgba(2,6,23,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#CBD5E1]">
                    Easiness Score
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
                    {course.averageRating.toFixed(1)}
                  </span>
                  <span className="text-base font-medium text-[#94A3B8]">
                    / 5
                  </span>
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

                <p className="text-xs text-[#94A3B8] leading-snug">
                  Calculated from student responses
                </p>
              </div>

              {/* AI Summary */}
              <CourseAISummary
                summary={summary}
                loading={loadingSummary}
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

                <span className="inline-flex items-center rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] tabular-nums">
                  {reviews.length}{" "}
                  {reviews.length === 1 ? "Entry" : "Entries"}
                </span>
              </div>

              <div className="space-y-4 sm:space-y-5">
                {reviews.length > 0 ? (
                  reviews.map((review) => (
                    <CourseReviewCard
                      key={review.id}
                      review={review}
                    />
                  ))
                ) : (
                  <div className="rounded-2xl border border-white/[0.12] bg-white/[0.04] p-8 text-center">
                    <p className="text-sm text-[#94A3B8]">
                      No student responses available for this course yet.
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