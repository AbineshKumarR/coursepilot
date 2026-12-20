import { useEffect, useMemo, useRef, useState } from "react";
import type { Course, ElectiveType } from "../../types/course";
import {
  formatCourseOptionLabel,
  getDeliveryModeLabel,
  getElectiveTypeLabel,
  getProgrammeInfo,
  getSemesterInfo,
  matchesCourseSearch,
} from "../../utils/courseMetadata";

export interface CoursePickerProps {
  courses: Course[];
  selectedCourseId: string;
  onSelect: (courseId: string) => void;
  resetNonce?: number;
  disabled?: boolean;
  error?: string;
}

export default function CoursePicker({
  courses,
  selectedCourseId,
  onSelect,
  resetNonce = 0,
  disabled = false,
  error,
}: CoursePickerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [electiveTypeFilter, setElectiveTypeFilter] = useState<
    "" | ElectiveType
  >("");
  const prevResetNonceRef = useRef(resetNonce);

  useEffect(() => {
    if (prevResetNonceRef.current === resetNonce) return;
    prevResetNonceRef.current = resetNonce;
    setSearchQuery("");
    setDepartmentFilter("");
    setElectiveTypeFilter("");
  }, [resetNonce]);

  const availableDepartments = useMemo(() => {
    const depts = courses
      .map((course) => course.department)
      .filter((department) => department && department !== "General");
    return Array.from(new Set(depts)).sort();
  }, [courses]);

  const selectedCourse = useMemo(
    () => courses.find((course) => course.id === selectedCourseId) ?? null,
    [courses, selectedCourseId]
  );

  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      if (!matchesCourseSearch(course, searchQuery)) {
        return false;
      }

      if (departmentFilter !== "" && course.department !== departmentFilter) {
        return false;
      }

      if (
        electiveTypeFilter !== "" &&
        course.electiveType !== electiveTypeFilter
      ) {
        return false;
      }

      return true;
    });
  }, [courses, searchQuery, departmentFilter, electiveTypeFilter]);

  const hasPickerFilters =
    searchQuery.trim() !== "" ||
    departmentFilter !== "" ||
    electiveTypeFilter !== "";

  const resetPickerFilters = () => {
    setSearchQuery("");
    setDepartmentFilter("");
    setElectiveTypeFilter("");
  };

  const selectedElectiveLabel = getElectiveTypeLabel(
    selectedCourse?.electiveType
  );
  const selectedDeliveryMode = getDeliveryModeLabel(
    selectedCourse?.deliveryMode
  );
  const selectedSemesterInfo = getSemesterInfo(selectedCourse?.semester);
  const selectedProgrammeInfo = getProgrammeInfo(
    selectedCourse?.programme,
    selectedCourse?.programmeInferred
  );

  return (
    <div className="space-y-3.5">
      {/* Currently Selected Course Summary */}
      {selectedCourse && (
        <div
          aria-live="polite"
          className="rounded-xl border border-indigo-300/35 bg-indigo-500/[0.12] px-3.5 py-3 text-xs text-[#E2E8F0] space-y-2"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-200/90">
                Selected Course
              </p>
              <p className="text-sm font-semibold text-white leading-snug break-words">
                {selectedCourse.code} — {selectedCourse.name}
              </p>
            </div>

            {!disabled && (
              <button
                type="button"
                onClick={() => onSelect("")}
                className="shrink-0 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.14] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {selectedCourse.department &&
              selectedCourse.department !== "General" && (
                <span className="rounded-full border border-white/20 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-white">
                  {selectedCourse.department}
                </span>
              )}

            {selectedElectiveLabel && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  selectedCourse.electiveType === "open"
                    ? "border-sky-300/30 bg-sky-400/15 text-sky-100"
                    : "border-white/20 bg-white/[0.08] text-slate-200"
                }`}
              >
                {selectedElectiveLabel}
              </span>
            )}

            {selectedDeliveryMode && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  selectedCourse.deliveryMode === "Online"
                    ? "border-emerald-300/30 bg-emerald-400/15 text-emerald-100"
                    : "border-white/20 bg-white/[0.08] text-slate-200"
                }`}
              >
                {selectedDeliveryMode}
              </span>
            )}

            {selectedSemesterInfo && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  selectedSemesterInfo.isUnspecified
                    ? "border-white/15 bg-white/[0.04] text-[#94A3B8]"
                    : "border-white/20 bg-white/[0.08] text-slate-200"
                }`}
              >
                {selectedSemesterInfo.isUnspecified
                  ? `Semester: ${selectedSemesterInfo.raw}`
                  : selectedSemesterInfo.label}
              </span>
            )}

            {selectedProgrammeInfo && (
              <span
                title={selectedProgrammeInfo.description}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  selectedProgrammeInfo.inferred
                    ? "border-amber-300/25 bg-amber-400/[0.08] text-amber-100/90"
                    : "border-white/20 bg-white/[0.08] text-slate-200"
                }`}
              >
                <span>{selectedProgrammeInfo.programme}</span>
                {selectedProgrammeInfo.inferred && (
                  <span className="text-[10px] uppercase tracking-wider text-amber-200/80">
                    Inferred
                  </span>
                )}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-7 relative">
          <label htmlFor="review-course-search" className="sr-only">
            Search courses by code or name
          </label>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            id="review-course-search"
            type="text"
            value={searchQuery}
            disabled={disabled || courses.length === 0}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by code or name (e.g. CS454, Robotics)"
            className="w-full rounded-xl border border-white/15 bg-slate-950/75 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-slate-400 focus:border-white/45 focus:outline-none focus:ring-2 focus:ring-white/40 disabled:opacity-50"
          />
        </div>

        <div className="sm:col-span-5 relative">
          <label htmlFor="review-course-dept-filter" className="sr-only">
            Filter courses by department
          </label>
          <select
            id="review-course-dept-filter"
            value={departmentFilter}
            disabled={disabled || courses.length === 0}
            onChange={(event) => setDepartmentFilter(event.target.value)}
            className="cp-select w-full appearance-none rounded-xl border border-white/15 bg-slate-950/75 py-2.5 pl-3.5 pr-9 text-sm font-medium text-white whitespace-nowrap focus:border-white/45 focus:outline-none focus:ring-2 focus:ring-white/40 disabled:opacity-50 cursor-pointer"
          >
            <option value="" className="bg-slate-900 text-white">
              All Departments
            </option>
            {availableDepartments.map((department) => (
              <option
                key={department}
                value={department}
                className="bg-slate-900 text-white"
              >
                {department}
              </option>
            ))}
          </select>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>

      {/* Elective Type Quick-Filter & Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter courses by elective type"
          className="inline-flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { value: "", label: "All" },
              { value: "department", label: "Department" },
              { value: "open", label: "Open" },
            ] as const
          ).map((item) => {
            const active = electiveTypeFilter === item.value;
            return (
              <button
                key={item.value || "all"}
                type="button"
                disabled={disabled || courses.length === 0}
                aria-pressed={active}
                onClick={() => setElectiveTypeFilter(item.value)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                  active
                    ? "border-white/50 bg-white/[0.16] text-white"
                    : "border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/[0.09] hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#94A3B8] tabular-nums">
          <span>
            Showing {filteredCourses.length} of {courses.length}
          </span>
          {hasPickerFilters && !disabled && (
            <button
              type="button"
              onClick={resetPickerFilters}
              className="font-semibold text-slate-200 underline underline-offset-2 hover:text-white cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Accessible Course Options List */}
      <div
        id="review-course-select"
        role="radiogroup"
        aria-label="Select a course"
        aria-required="true"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "review-course-error" : undefined}
        style={{
          scrollbarColor: "rgba(255, 255, 255, 0.22) transparent",
          scrollbarWidth: "thin",
        }}
        className={`max-h-64 sm:max-h-72 overflow-y-auto overscroll-contain rounded-xl border bg-slate-950/60 p-2 space-y-1.5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20 ${
          error ? "border-rose-400/60" : "border-white/15"
        }`}
      >
        {courses.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#94A3B8]">
            No courses available
          </p>
        ) : filteredCourses.length === 0 ? (
          <div className="py-8 text-center space-y-2.5">
            <p className="text-sm text-[#94A3B8]">
              No courses match your search or filters.
            </p>
            {hasPickerFilters && !disabled && (
              <button
                type="button"
                onClick={resetPickerFilters}
                className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.14] hover:text-white transition-colors cursor-pointer"
              >
                Reset Search &amp; Filters
              </button>
            )}
          </div>
        ) : (
          filteredCourses.map((course) => {
            const isSelected = course.id === selectedCourseId;
            const deliveryMode = getDeliveryModeLabel(course.deliveryMode);
            const semesterInfo = getSemesterInfo(course.semester);
            const showSemesterPill =
              semesterInfo && !semesterInfo.isUnspecified;

            return (
              <label
                key={course.id}
                className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors select-none ${
                  disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                } ${
                  isSelected
                    ? "border-indigo-300/60 bg-indigo-500/[0.18] text-white"
                    : "border-transparent bg-white/[0.025] text-[#CBD5E1] hover:border-white/15 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <input
                  type="radio"
                  name="review-course-id"
                  value={course.id}
                  data-course-id={course.id}
                  checked={isSelected}
                  disabled={disabled}
                  onChange={() => onSelect(course.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 border-white/30 bg-slate-900 accent-indigo-400 focus:ring-white/60"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="block text-sm font-medium leading-snug break-words">
                    {formatCourseOptionLabel(course)}
                  </span>

                  {(deliveryMode || showSemesterPill) && (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {deliveryMode && (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            course.deliveryMode === "Online"
                              ? "border-emerald-300/30 bg-emerald-400/15 text-emerald-100"
                              : "border-white/15 bg-white/[0.06] text-slate-300"
                          }`}
                        >
                          {deliveryMode}
                        </span>
                      )}
                      {showSemesterPill && (
                        <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                          {semesterInfo.label}
                        </span>
                      )}
                    </span>
                  )}
                </div>
              </label>
            );
          })
        )}
      </div>

      {error && (
        <p
          id="review-course-error"
          role="alert"
          className="text-xs font-medium text-rose-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}
