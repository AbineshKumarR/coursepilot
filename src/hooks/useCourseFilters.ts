
import { useMemo, useState } from "react";

import type { Course } from "../types/course";
import type { FilterState, SortOption } from "../types/filters";

export default function useCourseFilters(courses: Course[]) {
  const [filters, setFilters] = useState<FilterState>({
    search: "",
    department: "",
  });

  const [sortBy, setSortBy] = useState<SortOption>("rating_desc");

  // Dynamically generate available departments
  const uniqueDepts = useMemo(() => {
    const departments = courses
      .map((course) => course.department)
      .filter((department) => department && department !== "General");

    return Array.from(new Set(departments)).sort();
  }, [courses]);

  // Search, filter, and sort courses
  const processedCourses = useMemo(() => {
    const searchTerm = filters.search.toLowerCase();

    const filtered = courses.filter((course) => {
      const matchesSearch =
        course.name.toLowerCase().includes(searchTerm) ||
        course.code.toLowerCase().includes(searchTerm) ||
        course.instructor.toLowerCase().includes(searchTerm);

      const matchesDepartment =
        filters.department === "" ||
        course.department === filters.department;

      return matchesSearch && matchesDepartment;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "rating_desc":
          return b.averageRating - a.averageRating;

        case "difficulty_asc":
          return a.difficulty - b.difficulty;

        case "difficulty_desc":
          return b.difficulty - a.difficulty;

        case "dept_asc":
          return a.department.localeCompare(b.department);

        case "name_asc":
          return a.name.localeCompare(b.name);

        default:
          return 0;
      }
    });
  }, [courses, filters, sortBy]);

  // Reset search, department, and sorting
  const resetFilters = () => {
    setFilters({
      search: "",
      department: "",
    });

    setSortBy("rating_desc");
  };

  return {
    filters,
    setFilters,
    sortBy,
    setSortBy,
    uniqueDepts,
    processedCourses,
    resetFilters,
  };
}