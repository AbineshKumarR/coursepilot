import { useEffect, useMemo, useRef, useState } from "react";

import useCourseData from "../hooks/useCourseData";
import useCourseFilters from "../hooks/useCourseFilters";

import FilterBar from "../components/courses/FilterBar";
import CourseCard from "../components/courses/CourseCard";
import CourseDetail from "../components/courses/CourseDetail";

import type { Course } from "../types/course";

export default function ExplorePage() {
  // 1. Fetch course and review data
  const {
    courses,
    reviews,
    isLoading,
    lastUpdated,
    loadData,
  } = useCourseData();

  // 2. Handle searching, filtering, and sorting
  const {
    filters,
    setFilters,
    sortBy,
    setSortBy,
    uniqueDepts,
    processedCourses,
    resetFilters,
  } = useCourseFilters(courses);

  // 3. Track the currently selected course
  const [selectedCourse, setSelectedCourse] =
    useState<Course | null>(null);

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

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-20">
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

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex items-center space-x-3 text-indigo-700 bg-white/95 px-5 py-2.5 rounded-2xl border border-white/20 shadow-lg shadow-black/25 animate-pulse">
              <i className="fa-solid fa-circle-notch fa-spin"></i>
              <span className="text-sm font-bold">Syncing Records...</span>
            </div>
          )}
        </div>

        {/* Unified Filter & Sort Controls */}
        <FilterBar
          ref={filterBarRef}
          filters={filters}
          onChange={setFilters}
          availableDepartments={uniqueDepts}
          sortBy={sortBy}
          onSortChange={setSortBy}
          courseCount={processedCourses.length}
        />

        {/* Course Grid */}
        {processedCourses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-10">
            {processedCourses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onClick={setSelectedCourse}
                revealKey={listRevealKey}
              />
            ))}
          </div>
        ) : (
          /* Empty State */
          <div className="mt-12 text-center py-24 px-6 bg-white rounded-[40px] border-2 border-dashed border-slate-200 shadow-xl shadow-black/25">
            <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <i className="fa-solid fa-search text-slate-300 text-3xl"></i>
            </div>

            <h3 className="text-2xl font-bold text-slate-800">
              No courses found
            </h3>

            <p className="text-slate-400 mt-3 max-w-sm mx-auto text-lg">
              Try adjusting your filters or search terms to find what
              you&apos;re looking for.
            </p>

            <button
              onClick={resetFilters}
              className="mt-10 bg-indigo-50 text-indigo-600 px-10 py-3 rounded-2xl font-bold hover:bg-indigo-100 transition-colors"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Last Successful Sync */}
        {lastUpdated && (
          <p className="mt-8 text-xs text-slate-400 text-right">
            Last synced: {lastUpdated.toLocaleTimeString()}
          </p>
        )}

        {/* Manual Refresh */}
        <div className="mt-4 text-right">
          <button
            onClick={loadData}
            disabled={isLoading}
            className="text-sm font-semibold text-slate-300 hover:text-indigo-300 disabled:opacity-50 transition-colors"
          >
            <i className="fa-solid fa-sync mr-2"></i>
            Refresh Courses
          </button>
        </div>
      </div>

      {/* Selected Course Modal */}
      {selectedCourse && (
        <CourseDetail
          course={selectedCourse}
          reviews={activeReviews}
          onClose={() => setSelectedCourse(null)}
        />
      )}

      {/* Contextual Move to Top Floating Button */}
      <button
        type="button"
        onClick={handleMoveToTop}
        aria-label="Move to top"
        aria-hidden={!showMoveToTop}
        tabIndex={showMoveToTop ? 0 : -1}
        className={`fixed bottom-5 right-5 sm:bottom-8 sm:right-8 z-40 inline-flex h-11 w-11 sm:h-auto sm:w-auto items-center justify-center gap-2 rounded-full sm:px-4 sm:py-2.5 text-sm font-semibold text-white border border-indigo-300/35 bg-indigo-600/80 backdrop-blur-xl shadow-[0_12px_28px_-8px_rgba(79,70,229,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] transition-[opacity,transform,background-color] duration-300 ease-out hover:bg-indigo-500/90 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a] motion-reduce:transition-none cursor-pointer ${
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
