import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import useWriteReviewData from "../hooks/useWriteReviewData";
import useNetworkStatus from "../hooks/useNetworkStatus";
import { getCourseLoadErrorCopy } from "../utils/errorMessages";
import { submitReview } from "../services/reviewService";
import type { ReviewSubmissionPayload } from "../types/review";
import ReviewForm from "../components/courses/ReviewForm";

export default function WriteReviewPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isOnline } = useNetworkStatus();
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
          (() => {
            const loadCopy = getCourseLoadErrorCopy({
              isOnline,
              error: coursesError ?? teachingMethodsError,
            });
            const heading = !isOnline
              ? loadCopy.title
              : coursesError && teachingMethodsError
                ? "Unable to load review form data."
                : coursesError
                  ? "Unable to load courses."
                  : "Unable to load teaching methods.";
            const description = !isOnline
              ? loadCopy.description
              : coursesError && !teachingMethodsError
                ? "We couldn't retrieve the course catalogue right now."
                : "We couldn't retrieve the form details right now. Please try again.";

            return (
              <div
                role="alert"
                className="rounded-2xl border border-white/[0.12] bg-[#0B101E]/[0.82] backdrop-blur-xl p-6 sm:p-8 text-center space-y-4 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]"
              >
                <div className="bg-rose-500/[0.12] border border-rose-400/25 w-14 h-14 rounded-2xl flex items-center justify-center mx-auto">
                  <i
                    className={`fa-solid ${
                      !isOnline ? "fa-wifi" : "fa-triangle-exclamation"
                    } text-rose-400 text-xl`}
                    aria-hidden="true"
                  />
                </div>
                <h2 className="text-xl font-bold text-[#F8FAFC]">{heading}</h2>
                <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                  {description}
                </p>
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={coursesLoading || teachingMethodsLoading}
                  className="inline-flex items-center justify-center rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-50 cursor-pointer"
                >
                  {coursesError && !teachingMethodsError
                    ? "Retry Courses"
                    : teachingMethodsError && !coursesError
                      ? "Retry Teaching Methods"
                      : "Try Again"}
                </button>
              </div>
            );
          })()
        ) : (
          <div className="space-y-5">
            {!isOnline && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-[#12090d]/85 backdrop-blur-xl px-4 py-3.5 text-sm text-rose-100"
              >
                <i
                  className="fa-solid fa-wifi text-rose-300 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-white">
                    You&apos;re currently offline.
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Please check your internet connection before submitting.
                    Your entered review details stay preserved here.
                  </p>
                </div>
              </div>
            )}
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
          </div>
        )}
      </div>
    </div>
  );
}
