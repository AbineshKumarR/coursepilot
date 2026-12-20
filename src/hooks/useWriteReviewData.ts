import { useCallback, useEffect, useRef, useState } from "react";

import { getCourses, mapCourseToViewModel } from "../services/courseService";
import { getTeachingMethods } from "../services/reviewService";

import type { Course, CourseWithDepartment } from "../types/course";
import type { TeachingMethodRecord } from "../types/review";

export interface WriteReviewFetchDeps {
  fetchCourses: () => Promise<CourseWithDepartment[]>;
  fetchTeachingMethods: () => Promise<TeachingMethodRecord[]>;
}

export interface WriteReviewDataState {
  courses: Course[];
  teachingMethods: TeachingMethodRecord[];
  hasLoadedCourses: boolean;
  hasLoadedTeachingMethods: boolean;
  coursesLoading: boolean;
  teachingMethodsLoading: boolean;
  coursesError: string | null;
  teachingMethodsError: string | null;
}

export const INITIAL_WRITE_REVIEW_STATE: WriteReviewDataState = {
  courses: [],
  teachingMethods: [],
  hasLoadedCourses: false,
  hasLoadedTeachingMethods: false,
  coursesLoading: true,
  teachingMethodsLoading: true,
  coursesError: null,
  teachingMethodsError: null,
};

function toErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

/**
 * Independent state coordinator for `/write-review` fetching only `courses`
 * and `teaching_methods` (never `reviews`), with per-resource retry and
 * out-of-order response guards.
 */
export function createWriteReviewDataController(
  deps: WriteReviewFetchDeps = {
    fetchCourses: getCourses,
    fetchTeachingMethods: getTeachingMethods,
  }
) {
  let state: WriteReviewDataState = { ...INITIAL_WRITE_REVIEW_STATE };
  let latestCoursesReqId = 0;
  let latestMethodsReqId = 0;
  let coursesInFlight: Promise<void> | null = null;
  let methodsInFlight: Promise<void> | null = null;
  const listeners = new Set<(next: WriteReviewDataState) => void>();

  const emit = (updater: (prev: WriteReviewDataState) => WriteReviewDataState) => {
    state = updater(state);
    listeners.forEach((listener) => listener(state));
  };

  const subscribe = (listener: (next: WriteReviewDataState) => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const getState = () => state;

  const loadCourses = (options?: { force?: boolean }): Promise<void> => {
    if (coursesInFlight && !options?.force) {
      return coursesInFlight;
    }

    const reqId = ++latestCoursesReqId;
    emit((prev) => ({
      ...prev,
      coursesLoading: true,
      coursesError: null,
    }));

    const promise = (async () => {
      try {
        const records = await deps.fetchCourses();
        if (reqId !== latestCoursesReqId) return;

        const mapped = records.map((record) => mapCourseToViewModel(record));
        emit((prev) => ({
          ...prev,
          courses: mapped,
          hasLoadedCourses: true,
          coursesLoading: false,
          coursesError: null,
        }));
      } catch (err) {
        if (reqId !== latestCoursesReqId) return;

        const message = toErrorMessage(
          err,
          "Failed to load course catalogue from Supabase."
        );
        console.error("Failed to load courses for review form:", err);
        emit((prev) => ({
          ...prev,
          coursesLoading: false,
          coursesError: message,
        }));
      }
    })().finally(() => {
      if (reqId === latestCoursesReqId) {
        coursesInFlight = null;
      }
    });

    coursesInFlight = promise;
    return promise;
  };

  const loadTeachingMethods = (options?: {
    force?: boolean;
  }): Promise<void> => {
    if (methodsInFlight && !options?.force) {
      return methodsInFlight;
    }

    const reqId = ++latestMethodsReqId;
    emit((prev) => ({
      ...prev,
      teachingMethodsLoading: true,
      teachingMethodsError: null,
    }));

    const promise = (async () => {
      try {
        const methods = await deps.fetchTeachingMethods();
        if (reqId !== latestMethodsReqId) return;

        if (!methods || methods.length === 0) {
          throw new Error(
            "Teaching methods catalogue is empty and cannot support review submission."
          );
        }

        emit((prev) => ({
          ...prev,
          teachingMethods: methods,
          hasLoadedTeachingMethods: true,
          teachingMethodsLoading: false,
          teachingMethodsError: null,
        }));
      } catch (err) {
        if (reqId !== latestMethodsReqId) return;

        const message = toErrorMessage(
          err,
          "Failed to load teaching methods from Supabase."
        );
        console.error("Failed to load teaching methods:", err);
        emit((prev) => ({
          ...prev,
          teachingMethods: [],
          hasLoadedTeachingMethods: false,
          teachingMethodsLoading: false,
          teachingMethodsError: message,
        }));
      }
    })().finally(() => {
      if (reqId === latestMethodsReqId) {
        methodsInFlight = null;
      }
    });

    methodsInFlight = promise;
    return promise;
  };

  const loadAll = async () => {
    await Promise.allSettled([loadCourses(), loadTeachingMethods()]);
  };

  return {
    getState,
    subscribe,
    loadCourses,
    loadTeachingMethods,
    loadAll,
  };
}

export default function useWriteReviewData() {
  const controllerRef = useRef<ReturnType<
    typeof createWriteReviewDataController
  > | null>(null);

  if (!controllerRef.current) {
    controllerRef.current = createWriteReviewDataController();
  }

  const [state, setState] = useState<WriteReviewDataState>(() =>
    controllerRef.current!.getState()
  );

  useEffect(() => {
    const controller = controllerRef.current!;
    const unsubscribe = controller.subscribe(setState);
    void controller.loadAll();
    return unsubscribe;
  }, []);

  const loadCourses = useCallback(() => {
    return controllerRef.current!.loadCourses();
  }, []);

  const loadTeachingMethods = useCallback(() => {
    return controllerRef.current!.loadTeachingMethods();
  }, []);

  const loadAll = useCallback(() => {
    return controllerRef.current!.loadAll();
  }, []);

  return {
    ...state,
    loadCourses,
    loadTeachingMethods,
    loadAll,
  };
}
