import { useMemo, useState } from "react";

import type { Course, CourseProgramme, DeliveryMode } from "../types/course";
import type { FilterState, SortOption } from "../types/filters";
import { matchesCourseSearch } from "../utils/courseMetadata";

export function hasCourseReviews(course: Course): boolean {
  if (
    typeof course.reviewCount === "number" &&
    Number.isFinite(course.reviewCount)
  ) {
    return course.reviewCount > 0;
  }

  return false;
}

function compareUnreviewedFallback(a: Course, b: Course): number {
  return (
    a.code.localeCompare(b.code) ||
    a.name.localeCompare(b.name) ||
    a.id.localeCompare(b.id)
  );
}

export function sortCourses(courses: Course[], sortBy: SortOption): Course[] {
  return [...courses].sort((a, b) => {
    if (
      sortBy === "rating_desc" ||
      sortBy === "difficulty_asc" ||
      sortBy === "difficulty_desc"
    ) {
      const aReviewed = hasCourseReviews(a);
      const bReviewed = hasCourseReviews(b);

      if (aReviewed !== bReviewed) {
        return aReviewed ? -1 : 1;
      }

      if (!aReviewed && !bReviewed) {
        return compareUnreviewedFallback(a, b);
      }
    }

    switch (sortBy) {
      case "rating_desc":
        return (
          b.averageRating - a.averageRating || compareUnreviewedFallback(a, b)
        );

      case "difficulty_asc":
        return a.difficulty - b.difficulty || compareUnreviewedFallback(a, b);

      case "difficulty_desc":
        return b.difficulty - a.difficulty || compareUnreviewedFallback(a, b);

      case "dept_asc":
        return (
          a.department.localeCompare(b.department) ||
          compareUnreviewedFallback(a, b)
        );

      case "name_asc":
        return a.name.localeCompare(b.name) || compareUnreviewedFallback(a, b);

      default:
        return 0;
    }
  });
}

export const DEFAULT_FILTER_STATE: FilterState = {
  search: "",
  department: "",
  electiveType: "",
  deliveryMode: "",
  programme: "",
};

/**
 * Pure filter helper shared by runtime hook and unit tests.
 */
export function filterCourses(
  courses: readonly Course[],
  filters: FilterState
): Course[] {
  return courses.filter((course) => {
    if (!matchesCourseSearch(course, filters.search)) {
      return false;
    }

    if (filters.department !== "" && course.department !== filters.department) {
      return false;
    }

    if (
      filters.electiveType !== "" &&
      course.electiveType !== filters.electiveType
    ) {
      return false;
    }

    if (
      filters.deliveryMode !== "" &&
      course.deliveryMode !== filters.deliveryMode
    ) {
      return false;
    }

    if (filters.programme !== "" && course.programme !== filters.programme) {
      return false;
    }

    return true;
  });
}

export default function useCourseFilters(courses: Course[]) {
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTER_STATE);
  const [sortBy, setSortBy] = useState<SortOption>("rating_desc");

  // Dynamically generate available departments
  const uniqueDepts = useMemo(() => {
    const departments = courses
      .map((course) => course.department)
      .filter((department) => department && department !== "General");

    return Array.from(new Set(departments)).sort();
  }, [courses]);

  // Dynamically generate available delivery modes from non-null values
  const uniqueDeliveryModes = useMemo<DeliveryMode[]>(() => {
    const modes = courses
      .map((course) => course.deliveryMode)
      .filter(
        (mode): mode is DeliveryMode => mode === "Online" || mode === "Offline"
      );

    return Array.from(new Set(modes)).sort();
  }, [courses]);

  // Dynamically generate available programmes from non-null values
  const uniqueProgrammes = useMemo<CourseProgramme[]>(() => {
    const programmes = courses
      .map((course) => course.programme)
      .filter(
        (programme): programme is CourseProgramme =>
          programme === "B.Tech" || programme === "MCA"
      );

    return Array.from(new Set(programmes)).sort();
  }, [courses]);

  // Search, filter, and sort courses
  const processedCourses = useMemo(() => {
    const filtered = filterCourses(courses, filters);
    return sortCourses(filtered, sortBy);
  }, [courses, filters, sortBy]);

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.department !== "" ||
    filters.electiveType !== "" ||
    filters.deliveryMode !== "" ||
    filters.programme !== "" ||
    sortBy !== "rating_desc";

  // Reset search, metadata filters, and sorting
  const resetFilters = () => {
    setFilters(DEFAULT_FILTER_STATE);
    setSortBy("rating_desc");
  };

  return {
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
  };
}
