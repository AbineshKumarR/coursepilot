import { useState, useEffect, useCallback, useRef } from "react";

import {
  getCourses,
  groupReviewMetricsByCourse,
  mapCourseToViewModel,
} from "../services/courseService";
import { getReviews } from "../services/reviewService";

import type { Course, CourseWithDepartment } from "../types/course";
import type { Review } from "../types/review";

export interface CourseDataFetchDeps {
  fetchCourses: () => Promise<CourseWithDepartment[]>;
  fetchReviews: () => Promise<Review[]>;
}

export interface CourseDataState {
  courseRecords: CourseWithDepartment[];
  courses: Course[];
  reviews: Review[];
  hasLoadedCourses: boolean;
  hasLoadedReviews: boolean;
  coursesLoading: boolean;
  reviewsLoading: boolean;
  isLoading: boolean;
  coursesError: string | null;
  reviewsError: string | null;
  refreshError: string | null;
  error: string | null;
  lastUpdated: Date | null;
}

export const INITIAL_COURSE_DATA_STATE: CourseDataState = {
  courseRecords: [],
  courses: [],
  reviews: [],
  hasLoadedCourses: false,
  hasLoadedReviews: false,
  coursesLoading: true,
  reviewsLoading: true,
  isLoading: true,
  coursesError: null,
  reviewsError: null,
  refreshError: null,
  error: null,
  lastUpdated: null,
};

function toErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

/**
 * Pure state-transition coordinator for `useCourseData` so decoupled
 * course/review fetching, partial-failure handling, data preservation on refresh,
 * and out-of-order response rejection are shared by both runtime and tests.
 */
export function createCourseDataController(
  deps: CourseDataFetchDeps = {
    fetchCourses: getCourses,
    fetchReviews: () => getReviews(),
  }
) {
  let state: CourseDataState = { ...INITIAL_COURSE_DATA_STATE };
  let latestRequestId = 0;
  let inFlightPromise: Promise<CourseDataState> | null = null;
  const listeners = new Set<(next: CourseDataState) => void>();

  const emit = (next: CourseDataState) => {
    state = next;
    listeners.forEach((listener) => listener(state));
  };

  const subscribe = (listener: (next: CourseDataState) => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const getState = () => state;

  const loadData = (options?: { force?: boolean }): Promise<CourseDataState> => {
    if (inFlightPromise && !options?.force) {
      return inFlightPromise;
    }

    const requestId = ++latestRequestId;
    const isRefresh = state.hasLoadedCourses || state.hasLoadedReviews;

    emit({
      ...state,
      coursesLoading: true,
      reviewsLoading: true,
      isLoading: true,
      coursesError: isRefresh ? state.coursesError : null,
      reviewsError: isRefresh ? state.reviewsError : null,
      refreshError: null,
      error: isRefresh ? state.error : null,
    });

    const run = async (): Promise<CourseDataState> => {
      const [coursesResult, reviewsResult] = await Promise.allSettled([
        deps.fetchCourses(),
        deps.fetchReviews(),
      ]);

      // Ignore stale responses if a newer request was initiated while in flight
      if (requestId !== latestRequestId) {
        return state;
      }

      const nextHasLoadedCourses =
        state.hasLoadedCourses || coursesResult.status === "fulfilled";
      const nextHasLoadedReviews =
        state.hasLoadedReviews || reviewsResult.status === "fulfilled";

      const nextCourseRecords =
        coursesResult.status === "fulfilled"
          ? coursesResult.value
          : state.courseRecords;

      // Never convert a failed review request into an empty review list:
      // preserve previously loaded reviews if any, or leave empty with reviewsError set.
      const nextReviews =
        reviewsResult.status === "fulfilled"
          ? reviewsResult.value
          : state.reviews;

      const nextCoursesError =
        coursesResult.status === "rejected"
          ? toErrorMessage(
              coursesResult.reason,
              "Failed to load courses from Supabase."
            )
          : null;

      const nextReviewsError =
        reviewsResult.status === "rejected"
          ? toErrorMessage(
              reviewsResult.reason,
              "Failed to load reviews from Supabase."
            )
          : null;

      if (coursesResult.status === "rejected") {
        console.error(
          "Failed to fetch courses from Supabase:",
          coursesResult.reason
        );
      }
      if (reviewsResult.status === "rejected") {
        console.error(
          "Failed to fetch reviews from Supabase:",
          reviewsResult.reason
        );
      }

      const metricsByCourse = nextHasLoadedReviews
        ? groupReviewMetricsByCourse(nextReviews)
        : new Map();

      const nextCourses: Course[] = nextHasLoadedCourses
        ? nextCourseRecords.map((record) =>
            mapCourseToViewModel(record, metricsByCourse.get(record.id))
          )
        : [];

      const failureMessages = [nextCoursesError, nextReviewsError].filter(
        (msg): msg is string => Boolean(msg)
      );

      const nextRefreshError =
        isRefresh && failureMessages.length > 0
          ? failureMessages.join(" ")
          : null;

      const bothSucceeded =
        coursesResult.status === "fulfilled" &&
        reviewsResult.status === "fulfilled";

      const nextState: CourseDataState = {
        courseRecords: nextCourseRecords,
        courses: nextCourses,
        reviews: nextReviews,
        hasLoadedCourses: nextHasLoadedCourses,
        hasLoadedReviews: nextHasLoadedReviews,
        coursesLoading: false,
        reviewsLoading: false,
        isLoading: false,
        coursesError: nextCoursesError,
        reviewsError: nextReviewsError,
        refreshError: nextRefreshError,
        error: nextCoursesError ?? nextReviewsError,
        lastUpdated: bothSucceeded ? new Date() : state.lastUpdated,
      };

      emit(nextState);
      return nextState;
    };

    const currentPromise = run().finally(() => {
      if (requestId === latestRequestId) {
        inFlightPromise = null;
      }
    });

    inFlightPromise = currentPromise;
    return currentPromise;
  };

  return {
    getState,
    subscribe,
    loadData,
  };
}

export default function useCourseData() {
  const controllerRef = useRef<ReturnType<
    typeof createCourseDataController
  > | null>(null);

  if (!controllerRef.current) {
    controllerRef.current = createCourseDataController();
  }

  const [state, setState] = useState<CourseDataState>(() =>
    controllerRef.current!.getState()
  );

  useEffect(() => {
    const controller = controllerRef.current!;
    const unsubscribe = controller.subscribe(setState);
    void controller.loadData();
    return unsubscribe;
  }, []);

  const loadData = useCallback(() => {
    return controllerRef.current!.loadData();
  }, []);

  return {
    courses: state.courses,
    reviews: state.reviews,
    hasLoadedCourses: state.hasLoadedCourses,
    hasLoadedReviews: state.hasLoadedReviews,
    coursesLoading: state.coursesLoading,
    reviewsLoading: state.reviewsLoading,
    isLoading: state.isLoading,
    coursesError: state.coursesError,
    reviewsError: state.reviewsError,
    refreshError: state.refreshError,
    error: state.error,
    lastUpdated: state.lastUpdated,
    loadData,
  };
}
