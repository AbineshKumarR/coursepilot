import { forwardRef, type ChangeEvent } from "react";
import type { FilterState, SortOption } from "../../types/filters";

export interface FilterBarProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  availableDepartments: string[];
  sortBy: SortOption;
  onSortChange: (sortBy: SortOption) => void;
  courseCount: number;
}

const FilterBar = forwardRef<HTMLDivElement, FilterBarProps>(function FilterBar(
  {
    filters,
    onChange,
    availableDepartments,
    sortBy,
    onSortChange,
    courseCount,
  },
  ref
) {
  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;

    onChange({
      ...filters,
      [name]: value,
    });
  };

  return (
    <div
      ref={ref}
      className="relative overflow-hidden rounded-[22px] border border-white/15 bg-white/10 p-5 sm:p-6 backdrop-blur-xl shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]"
    >
      {/* Subtle top specular reflection */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
      />

      <div className="relative z-10 space-y-4 sm:space-y-5">
        {/* Search Course (full width on desktop & mobile) */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor="course-search-input"
            className="text-xs font-bold uppercase tracking-wider text-slate-200/80"
          >
            Search Course
          </label>

          <div className="relative">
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
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>

            <input
              id="course-search-input"
              type="text"
              name="search"
              value={filters.search}
              onChange={handleChange}
              placeholder="e.g. CS101 or Physics"
              className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 transition-all duration-200 focus:border-indigo-400/70 focus:bg-slate-950/75 focus:outline-none focus:ring-2 focus:ring-indigo-400/35"
            />
          </div>
        </div>

        {/* Department & Sort By (side-by-side on desktop, stacked on mobile) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {/* Department */}
          <div className="flex flex-col gap-2 min-w-0">
            <label
              htmlFor="course-department-select"
              className="text-xs font-bold uppercase tracking-wider text-slate-200/80"
            >
              Department
            </label>

            <div className="relative">
              <select
                id="course-department-select"
                name="department"
                value={filters.department}
                onChange={handleChange}
                className="w-full appearance-none rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-4 pr-10 text-sm font-medium text-white transition-all duration-200 focus:border-indigo-400/70 focus:bg-slate-950/75 focus:outline-none focus:ring-2 focus:ring-indigo-400/35 cursor-pointer"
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
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>

          {/* Sort By */}
          <div className="flex flex-col gap-2 min-w-0">
            <label
              htmlFor="course-sort-select"
              className="text-xs font-bold uppercase tracking-wider text-slate-200/80"
            >
              Sort By
            </label>

            <div className="relative">
              <select
                id="course-sort-select"
                name="sortBy"
                value={sortBy}
                onChange={(event) =>
                  onSortChange(event.target.value as SortOption)
                }
                className="w-full appearance-none rounded-xl border border-white/15 bg-slate-950/60 py-2.5 pl-4 pr-10 text-sm font-medium text-white transition-all duration-200 focus:border-indigo-400/70 focus:bg-slate-950/75 focus:outline-none focus:ring-2 focus:ring-indigo-400/35 cursor-pointer"
              >
                <option value="rating_desc" className="bg-slate-900 text-white">
                  Highest Easiness
                </option>
                <option value="difficulty_asc" className="bg-slate-900 text-white">
                  Lowest Difficulty
                </option>
                <option value="difficulty_desc" className="bg-slate-900 text-white">
                  Highest Difficulty
                </option>
                <option value="dept_asc" className="bg-slate-900 text-white">
                  By Department
                </option>
                <option value="name_asc" className="bg-slate-900 text-white">
                  A - Z
                </option>
              </select>

              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-indigo-300"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>
        </div>

        {/* Subtle footer course count */}
        <div className="flex items-center justify-between border-t border-white/15 pt-3.5 text-xs text-slate-300/85">
          <span>
            Showing{" "}
            <span className="font-bold text-white tabular-nums">
              {courseCount}
            </span>{" "}
            {courseCount === 1 ? "course" : "courses"}
          </span>
        </div>
      </div>
    </div>
  );
});

export default FilterBar;
