import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import useCourseData from "../hooks/useCourseData";
import useCourseFilters from "../hooks/useCourseFilters";
import useNetworkStatus from "../hooks/useNetworkStatus";
import { getCourseLoadErrorCopy } from "../utils/errorMessages";

import FilterBar from "../components/courses/FilterBar";
import CourseCard from "../components/courses/CourseCard";
import CourseDetail from "../components/courses/CourseDetail";

export default function ExplorePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isOnline } = useNetworkStatus();
  // 1. Fetch course and review data
  const {
    courses,
    reviews,
    hasLoadedCourses,
    hasLoadedReviews,
    coursesLoading,
    isLoading,
    coursesError,
    reviewsError,
    refreshError,
    lastUpdated,
    loadData,
  } = useCourseData();

  const reviewsUnavailable = Boolean(reviewsError) && !hasLoadedReviews;

  // 2. Handle searching, filtering, and sorting
  const {
    filters,
    setFilters,
    sortBy,
    setSortBy,
    uniqueDepts,
    uniqueDeliveryModes,
    uniqueProgrammes,
    processedCourses,
    hasActiveFilters,
    resetFilters,
  } = useCourseFilters(courses);

  // 3. Track selected course strictly by UUID so refreshes keep modal data fresh
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const handledCourseParamRef = useRef<string | null>(null);

  const courseIdParam = searchParams.get("courseId")?.trim() ?? "";

  useEffect(() => {
    if (!courseIdParam) {
      handledCourseParamRef.current = null;
      return;
    }

    if (!hasLoadedCourses) {
      return;
    }

    if (handledCourseParamRef.current === courseIdParam) {
      return;
    }

    const exists = courses.some((course) => course.id === courseIdParam);
    handledCourseParamRef.current = courseIdParam;

    if (exists) {
      setSelectedCourseId(courseIdParam);
    }
  }, [hasLoadedCourses, courseIdParam, courses]);

  const selectedCourse = useMemo(() => {
    if (!selectedCourseId) return null;
    return courses.find((course) => course.id === selectedCourseId) ?? null;
  }, [courses, selectedCourseId]);

  const handleCloseDetail = () => {
    setSelectedCourseId(null);
    if (courseIdParam) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("courseId");
      setSearchParams(nextParams, { replace: true });
    }
  };

  // 4. Show floating "Move to Top" button once FilterBar scrolls past top of viewport
  const filterBarRef = useRef<HTMLDivElement>(null);
  const [showMoveToTop, setShowMoveToTop] = useState(false);

  useEffect(() => {
    const filterEl = filterBarRef.current;
    if (!filterEl || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        const topBoundary = entry.rootBounds?.top ?? 0;
        const hasPassedAbove =
          !entry.isIntersecting && entry.boundingClientRect.top < topBoundary;

        setShowMoveToTop((prev) =>
          prev === hasPassedAbove ? prev : hasPassedAbove
        );
      },
      {
        threshold: 0,
        rootMargin: "-64px 0px 0px 0px",
      }
    );

    observer.observe(filterEl);

    return () => observer.disconnect();
  }, []);

  const handleMoveToTop = () => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    window.scrollTo({
      top: 0,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  // 5. Get reviews belonging to the selected course
  const activeReviews = useMemo(() => {
    if (!selectedCourse) return [];

    return reviews.filter(
      (review) => review.courseId === selectedCourse.id
    );
  }, [selectedCourse, reviews]);

  // Stable signature of visible ordered courses to replay card reveal on filter/search/sort changes
  const listRevealKey = useMemo(
    () => processedCourses.map((course) => course.id).join("|"),
    [processedCourses]
  );

  const courseLoadErrorCopy = getCourseLoadErrorCopy({
    isOnline,
    error: coursesError,
  });

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-28 sm:pb-24">
        {/* Page Heading */}
        <div className="mb-10 sm:mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-black text-white mb-3 tracking-tight">
              Student Feedback Hub
            </h1>

            <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
              Aggregated, real-time insights from across the NIT Trichy
              student community. Choose your academic path with confidence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 min-w-0 md:shrink-0">
            {/* Sync Status / Refresh Controls */}
            {isLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center space-x-3 text-slate-100 bg-white/[0.08] px-5 py-2.5 rounded-2xl border border-white/15 backdrop-blur-xl shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] animate-pulse motion-reduce:animate-none whitespace-nowrap shrink-0"
              >
                <i
                  className="fa-solid fa-circle-notch fa-spin text-indigo-300"
                  aria-hidden="true"
                ></i>
                <span className="text-sm font-semibold">Syncing Records...</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-2.5 backdrop-blur-xl shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]">
                {lastUpdated && (
                  <>
                    <span className="text-xs text-slate-300 whitespace-nowrap tabular-nums">
                      Last synced: {lastUpdated.toLocaleTimeString()}
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline-block h-3.5 w-px bg-white/20"
                    />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void loadData()}
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-2 py-0.5 text-sm font-semibold text-white hover:bg-white/[0.10] hover:text-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 cursor-pointer"
                >
                  <i
                    className="fa-solid fa-sync text-xs text-slate-300"
                    aria-hidden="true"
                  ></i>
                  <span>Refresh Courses</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate("/write-review")}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white border border-indigo-400/30 shadow-[0_12px_28px_-8px_rgba(79,70,229,0.55)] hover:bg-indigo-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 cursor-pointer"
            >
              <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
              <span>Write a Review</span>
            </button>
          </div>
        </div>

        {/* Unified Filter & Sort Controls */}
        <FilterBar
          ref={filterBarRef}
          filters={filters}
          onChange={setFilters}
          availableDepartments={uniqueDepts}
          availableDeliveryModes={uniqueDeliveryModes}
          availableProgrammes={uniqueProgrammes}
          sortBy={sortBy}
          onSortChange={setSortBy}
          courseCount={processedCourses.length}
          hasActiveFilters={hasActiveFilters}
          onReset={resetFilters}
        />

        {/* Offline / Refresh / Partial Review Error Banner */}
        {hasLoadedCourses && !isOnline && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-rose-400/30 bg-[#12090d]/85 backdrop-blur-xl px-5 py-3.5 text-sm text-rose-100"
          >
            <div className="flex items-start sm:items-center gap-3">
              <i
                className="fa-solid fa-wifi text-rose-300 mt-0.5 sm:mt-0 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-white">
                  You&apos;re currently offline.
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Please check your internet connection and try again. Showing
                  previously loaded courses.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="self-start sm:self-auto shrink-0 rounded-xl border border-white/20 bg-white/[0.08] px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.15] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        )}

        {hasLoadedCourses && isOnline && refreshError && (
          <div
            role="alert"
            className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 backdrop-blur-xl px-5 py-3.5 text-sm text-amber-100"
          >
            <span>
              We couldn&apos;t refresh the latest course data right now. Showing
              previously loaded records.
            </span>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="self-start sm:self-auto rounded-xl border border-amber-300/35 bg-amber-400/15 px-4 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-400/25 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        )}

        {hasLoadedCourses && isOnline && !refreshError && reviewsUnavailable && (
          <div
            role="alert"
            className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 backdrop-blur-xl px-5 py-3.5 text-sm text-amber-100"
          >
            <span>
              Courses loaded, but student reviews couldn&apos;t be retrieved
              right now.
            </span>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="self-start sm:self-auto rounded-xl border border-amber-300/35 bg-amber-400/15 px-4 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-400/25 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 cursor-pointer"
            >
              Retry Reviews
            </button>
          </div>
        )}

        {/* Course Grid / Loading / Error / Empty States */}
        {coursesError && !hasLoadedCourses ? (
          <div
            role="alert"
            className="mt-12 text-center py-20 px-6 bg-[#0B101E]/[0.78] rounded-[32px] border border-white/[0.12] backdrop-blur-xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="bg-rose-500/[0.12] border border-rose-400/25 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <i
                className={`fa-solid ${
                  !isOnline ? "fa-wifi" : "fa-triangle-exclamation"
                } text-rose-400 text-2xl`}
                aria-hidden="true"
              ></i>
            </div>

            <h3 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
              {courseLoadErrorCopy.title}
            </h3>

            <p className="text-slate-300 mt-3 max-w-md mx-auto text-base leading-relaxed">
              {courseLoadErrorCopy.description}
            </p>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-8 py-3 text-sm font-bold text-slate-950 hover:bg-slate-200 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : coursesLoading && !hasLoadedCourses ? (
          <div className="mt-12 text-center py-24 px-6 bg-white/10 rounded-[40px] border border-white/15 backdrop-blur-xl shadow-xl shadow-black/25">
            <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-5">
              <i className="fa-solid fa-circle-notch fa-spin text-indigo-300 text-2xl"></i>
            </div>
            <h3 className="text-xl font-bold text-white">Loading courses...</h3>
            <p className="text-slate-300 mt-2 text-sm">
              Fetching latest course records from Supabase.
            </p>
          </div>
        ) : processedCourses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-10">
            {processedCourses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onClick={(clickedCourse) => setSelectedCourseId(clickedCourse.id)}
                revealKey={listRevealKey}
                reviewsUnavailable={reviewsUnavailable}
              />
            ))}
          </div>
        ) : courses.length === 0 ? (
          /* No courses available in catalogue */
          <div className="mt-12 text-center py-24 px-6 bg-white/[0.06] rounded-[40px] border border-white/15 backdrop-blur-xl shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.10)]">
            <div className="bg-white/[0.08] border border-white/15 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <i
                className="fa-solid fa-book-open text-slate-300 text-3xl"
                aria-hidden="true"
              ></i>
            </div>

            <h3 className="text-2xl font-bold text-white">
              No courses available yet.
            </h3>

            <p className="text-slate-300 mt-3 max-w-md mx-auto text-base sm:text-lg leading-relaxed">
              The elective catalogue is currently empty. Please check back soon.
            </p>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="mt-10 rounded-2xl border border-white/20 bg-white/[0.10] px-10 py-3 font-bold text-white hover:bg-white/[0.18] hover:border-white/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50 cursor-pointer"
            >
              Refresh Courses
            </button>
          </div>
        ) : (
          /* Empty search/filter results state */
          <div className="mt-12 text-center py-24 px-6 bg-white/[0.07] rounded-[40px] border-2 border-dashed border-white/20 backdrop-blur-xl shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.14)]">
            <div className="bg-white/[0.08] border border-white/15 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <i
                className="fa-solid fa-search text-slate-300 text-3xl"
                aria-hidden="true"
              ></i>
            </div>

            <h3 className="text-2xl font-bold text-white">
              Looks like we haven&apos;t found your match yet.
            </h3>

            <p className="text-slate-300 mt-3 max-w-md mx-auto text-lg leading-relaxed">
              Try adjusting your filters. There&apos;s more to explore.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="mt-10 rounded-2xl border border-white/20 bg-white/[0.10] px-10 py-3 font-bold text-white hover:bg-white/[0.18] hover:border-white/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Selected Course Modal */}
      {selectedCourse && (
        <CourseDetail
          course={selectedCourse}
          reviews={activeReviews}
          onClose={handleCloseDetail}
          onWriteReview={(courseId) =>
            navigate(`/write-review?courseId=${encodeURIComponent(courseId)}`)
          }
          reviewsUnavailable={reviewsUnavailable}
          reviewsError={reviewsError}
        />
      )}

      {/* Contextual Move to Top Floating Button */}
      <button
        type="button"
        onClick={handleMoveToTop}
        aria-label="Move to top"
        aria-hidden={!showMoveToTop}
        tabIndex={showMoveToTop ? 0 : -1}
        className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 sm:left-auto sm:bottom-6 sm:right-6 z-40 inline-flex h-10 w-10 sm:h-auto sm:w-auto items-center justify-center gap-2 rounded-full sm:px-4 sm:py-2.5 text-sm font-semibold text-white border border-indigo-300/35 bg-indigo-600/85 backdrop-blur-xl shadow-[0_12px_28px_-8px_rgba(79,70,229,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] transition-[opacity,transform,background-color] duration-300 ease-out hover:bg-indigo-500/95 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a] motion-reduce:transition-none cursor-pointer ${
          showMoveToTop
            ? "opacity-100 translate-y-0 pointer-events-auto"
            : "opacity-0 translate-y-4 pointer-events-none"
        }`}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 19V5" />
          <path d="m5 12 7-7 7 7" />
        </svg>
        <span className="hidden sm:inline">Move to Top</span>
      </button>
    </div>
  );
}
