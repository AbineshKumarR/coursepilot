import { useState, useEffect, useCallback } from "react";

import { MOCK_COURSES, MOCK_REVIEWS } from "../constants";
import { fetchLiveReviews } from "../services/dataLoader";

import type { Course} from "../types/course";
import type { Review } from "../types/review";

export default function useCourseData() {
  const [courses, setCourses] = useState<Course[]>(MOCK_COURSES);
  const [reviews, setReviews] = useState<Review[]>(MOCK_REVIEWS);

  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);

    try {
      const data = await fetchLiveReviews();

      if (data.courses.length > 0) {
        setCourses(data.courses);
        setReviews(data.reviews);
        setLastUpdated(new Date());
      }
    } catch (error) {
      console.error("Failed to refresh data", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    courses,
    reviews,
    isLoading,
    lastUpdated,
    loadData,
  };
}
