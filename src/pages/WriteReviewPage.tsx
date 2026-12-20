import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import useWriteReviewData from "../hooks/useWriteReviewData";
import { submitReview } from "../services/reviewService";
import type { ReviewSubmissionPayload } from "../types/review";
import ReviewForm from "../components/courses/ReviewForm";

export default function WriteReviewPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    courses,
    teachingMethods,
    hasLoadedCourses,
    hasLoadedTeachingMethods,
    coursesLoading,
    teachingMethodsLoading,
    coursesError,
    teachingMethodsError,
    loadCourses,
    loadTeachingMethods,
    loadAll,
  } = useWriteReviewData();

  const courseIdParam = searchParams.get("courseId")?.trim() ?? "";
  const [dismissedInvalidNotice, setDismissedInvalidNotice] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    setDismissedInvalidNotice(false);
  }, [courseIdParam]);

  const isCourseParamValid = useMemo(() => {
    if (!courseIdParam) return false;
    return courses.some((course) => course.id === courseIdParam);
  }, [courses, courseIdParam]);

  const initialCourseId = isCourseParamValid ? courseIdParam : "";

  const invalidCourseNotice =
    hasLoadedCourses &&
    !coursesError &&
    Boolean(courseIdParam) &&
    !isCourseParamValid &&
    !dismissedInvalidNotice
      ? "The course specified in the link could not be found in the catalogue. Please select a course below to continue."
      : null;

  const handleReviewSubmit = useCallback(
    async (payload: ReviewSubmissionPayload) => {
      if (!hasLoadedTeachingMethods || teachingMethods.length === 0) {
        throw new Error(
          "Teaching methods catalogue is not available. Please retry loading before submitting."
        );
      }

      return submitReview(payload, teachingMethods);
    },
    [hasLoadedTeachingMethods, teachingMethods]
  );

  const isInitialLoading =
    (coursesLoading && !hasLoadedCourses) ||
    (teachingMethodsLoading && !hasLoadedTeachingMethods);

  const hasBlockingError =
    (coursesError && !hasLoadedCourses) ||
    (teachingMethodsError && !hasLoadedTeachingMethods);

  const handleRetry = () => {
    if (coursesError && teachingMethodsError) {
      void loadAll();
    } else if (coursesError) {
      void loadCourses();
    } else if (teachingMethodsError) {
      void loadTeachingMethods();
    }
  };

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-20">
        {/* Back to Explore Link */}
        <div className="mb-6">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-lg py-1 pr-2"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            <span>Back to Explore</span>
          </Link>
        </div>

        {/* Page Heading */}
        <header className="mb-6 sm:mb-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 mb-2">
            Student Feedback
          </p>
          <h1
            style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#F8FAFC]"
          >
            Share Your Experience
          </h1>
          <h2 
            style={{ fontFamily: "'Segoe Print', 'Bradley Hand', cursive" }}
            className="text-3xl sm:text-xl font-extrabold tracking-tight text-[#F8FAFC]">
            A few minutes of your time can make someone&apos;s next semester better.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Please take a moment to share your experience. It could help a fellow student make a more informed choice.
          </p>
        </header>

        {/* Loading / Error / Form */}
        {isInitialLoading ? (
          <div className="rounded-2xl border border-white/[0.14] bg-[#0B101E]/[0.72] backdrop-blur-xl p-10 text-center space-y-3">
            <i
              className="fa-solid fa-circle-notch fa-spin text-slate-200 text-2xl"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-200">
              Loading course catalogue and teaching methods...
            </p>
          </div>
        ) : hasBlockingError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/30 bg-[#0B101E]/[0.78] backdrop-blur-xl p-6 sm:p-8 text-center space-y-4"
          >
            <h2 className="text-xl font-bold text-white">
              {coursesError && teachingMethodsError
                ? "Unable to load review form data"
                : coursesError
                  ? "Unable to load course catalogue"
                  : "Unable to load teaching methods"}
            </h2>
            {coursesError && (
              <p className="text-sm text-rose-200 max-w-md mx-auto">
                {coursesError}
              </p>
            )}
            {teachingMethodsError && (
              <p className="text-sm text-rose-200 max-w-md mx-auto">
                {teachingMethodsError}
              </p>
            )}
            <button
              type="button"
              onClick={handleRetry}
              disabled={coursesLoading || teachingMethodsLoading}
              className="inline-flex items-center justify-center rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {coursesError && !teachingMethodsError
                ? "Retry Courses"
                : teachingMethodsError && !coursesError
                  ? "Retry Teaching Methods"
                  : "Try Again"}
            </button>
          </div>
        ) : (
          <ReviewForm
            courses={courses}
            teachingMethods={teachingMethods}
            initialCourseId={initialCourseId}
            invalidCourseNotice={invalidCourseNotice}
            onCourseChange={(courseId) => {
              if (courseId) {
                setDismissedInvalidNotice(true);
              }
            }}
            onViewCourseInExplore={(courseId) =>
              navigate(`/explore?courseId=${encodeURIComponent(courseId)}`)
            }
            onSubmitPayload={handleReviewSubmit}
          />
        )}
      </div>
    </div>
  );
}
