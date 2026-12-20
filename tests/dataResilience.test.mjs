import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const viteEntry = pathToFileURL(
  path.resolve(process.cwd(), "node_modules/vite/dist/node/index.js")
).href;
const { createServer } = await import(viteEntry);

const server = await createServer({
  root: process.cwd(),
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const COURSE_1 = {
  id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  course_code: "CSPE31",
  course_name: "Quantum Computing",
  department_id: "dddddddd-dddd-dddd-dddd-dddddddddddd",
  credits: 3,
  created_at: "2026-12-16T00:00:00Z",
  department: {
    id: "dddddddd-dddd-dddd-dddd-dddddddddddd",
    name: "CSE",
    created_at: "2026-12-16T00:00:00Z",
  },
};

const COURSE_2 = {
  id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  course_code: "ECPE31",
  course_name: "Digital Signal Processing",
  department_id: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
  credits: null,
  created_at: "2026-12-16T00:00:00Z",
  department: {
    id: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
    name: "ECE",
    created_at: "2026-12-16T00:00:00Z",
  },
};

const REVIEW_1 = {
  id: "rev-1",
  courseId: COURSE_1.id,
  timestamp: "2026-12-17T08:00:00Z",
  examStructure: "Midsem + Endsem",
  comment: "Great course",
  teachingMethods: ["PPT / Slides"],
  teachingEffectiveness: 5,
  classEngagement: 4,
  conceptualDifficulty: 3,
  mathematicalIntensity: 3,
  examDifficulty: 3,
  gradingLeniency: 4,
  wouldRecommend: 5,
};

const TEACHING_METHODS = [
  { id: "11111111-1111-1111-1111-111111111111", name: "PPT / Slides" },
  { id: "22222222-2222-2222-2222-222222222222", name: "Chalk and board" },
];

try {
  const { createCourseDataController } = await server.ssrLoadModule(
    "/src/hooks/useCourseData.ts"
  );
  const { createWriteReviewDataController } = await server.ssrLoadModule(
    "/src/hooks/useWriteReviewData.ts"
  );
  const { validateReviewForm } = await server.ssrLoadModule(
    "/src/utils/reviewValidation.ts"
  );
  const { submitReview } = await server.ssrLoadModule(
    "/src/services/reviewService.ts"
  );

  // Scenario 1: Courses and reviews both load successfully
  {
    const controller = createCourseDataController({
      fetchCourses: async () => [COURSE_1, COURSE_2],
      fetchReviews: async () => [REVIEW_1],
    });

    const state = await controller.loadData();
    assert.equal(state.hasLoadedCourses, true);
    assert.equal(state.hasLoadedReviews, true);
    assert.equal(state.coursesError, null);
    assert.equal(state.reviewsError, null);
    assert.equal(state.refreshError, null);
    assert.equal(state.courses.length, 2);
    assert.equal(state.reviews.length, 1);
    assert.equal(state.courses[0].averageRating, 5);
    assert.equal(state.courses[0].difficulty, 3);
    assert.equal(state.courses[0].teachingEffectiveness, 5);
    assert.equal(state.courses[0].classEngagement, 4);
    assert.equal(state.courses[1].averageRating, 0);
    assert.ok(state.lastUpdated instanceof Date);
  }

  // Scenario 2: Courses load but reviews fail
  {
    const controller = createCourseDataController({
      fetchCourses: async () => [COURSE_1],
      fetchReviews: async () => {
        throw new Error("Reviews network timeout");
      },
    });

    const state = await controller.loadData();
    assert.equal(state.hasLoadedCourses, true);
    assert.equal(state.hasLoadedReviews, false);
    assert.equal(state.courses.length, 1);
    assert.equal(state.courses[0].code, "CSPE31");
    assert.equal(state.courses[0].averageRating, 0);
    assert.equal(state.coursesError, null);
    assert.equal(state.reviewsError, "Reviews network timeout");
    assert.equal(state.refreshError, null);
    assert.equal(state.lastUpdated, null);
  }

  // Scenario 3: Courses fail but reviews load
  {
    const controller = createCourseDataController({
      fetchCourses: async () => {
        throw new Error("Courses table unavailable");
      },
      fetchReviews: async () => [REVIEW_1],
    });

    const state = await controller.loadData();
    assert.equal(state.hasLoadedCourses, false);
    assert.equal(state.hasLoadedReviews, true);
    assert.equal(state.courses.length, 0);
    assert.equal(state.reviews.length, 1);
    assert.equal(state.reviews[0].id, "rev-1");
    assert.equal(state.coursesError, "Courses table unavailable");
    assert.equal(state.reviewsError, null);
  }

  // Scenario 4: Initial course loading fails (both fail)
  {
    const controller = createCourseDataController({
      fetchCourses: async () => {
        throw new Error("Supabase offline");
      },
      fetchReviews: async () => {
        throw new Error("Supabase offline");
      },
    });

    const state = await controller.loadData();
    assert.equal(state.hasLoadedCourses, false);
    assert.equal(state.hasLoadedReviews, false);
    assert.equal(state.courses.length, 0);
    assert.equal(state.reviews.length, 0);
    assert.equal(state.coursesError, "Supabase offline");
    assert.equal(state.reviewsError, "Supabase offline");
    assert.equal(state.refreshError, null);
  }

  // Scenario 5: Manual refresh fails after successful initial loading
  {
    let shouldFail = false;
    const controller = createCourseDataController({
      fetchCourses: async () => {
        if (shouldFail) throw new Error("Refresh courses failed");
        return [COURSE_1];
      },
      fetchReviews: async () => {
        if (shouldFail) throw new Error("Refresh reviews failed");
        return [REVIEW_1];
      },
    });

    const initial = await controller.loadData();
    assert.equal(initial.courses.length, 1);
    assert.equal(initial.reviews.length, 1);
    const initialTimestamp = initial.lastUpdated;

    shouldFail = true;
    const refreshed = await controller.loadData();
    assert.equal(refreshed.courses.length, 1);
    assert.equal(refreshed.reviews.length, 1);
    assert.equal(refreshed.courses[0].averageRating, 5);
    assert.equal(refreshed.lastUpdated, initialTimestamp);
    assert.match(refreshed.refreshError ?? "", /Refresh courses failed/);
    assert.match(refreshed.refreshError ?? "", /Refresh reviews failed/);
  }

  // Scenario 6 & 8: Teaching method loading fails, retry succeeds (without re-fetching courses), and submission works
  {
    let coursesCalls = 0;
    let methodsCalls = 0;
    const controller = createWriteReviewDataController({
      fetchCourses: async () => {
        coursesCalls++;
        return [COURSE_1, COURSE_2];
      },
      fetchTeachingMethods: async () => {
        methodsCalls++;
        if (methodsCalls === 1) {
          throw new Error("Teaching methods fetch failed");
        }
        return TEACHING_METHODS;
      },
    });

    await controller.loadAll();
    let state = controller.getState();
    assert.equal(coursesCalls, 1);
    assert.equal(methodsCalls, 1);
    assert.equal(state.hasLoadedCourses, true);
    assert.equal(state.hasLoadedTeachingMethods, false);
    assert.equal(state.coursesError, null);
    assert.equal(state.teachingMethodsError, "Teaching methods fetch failed");
    assert.equal(state.teachingMethods.length, 0);

    // Retry only teaching methods
    await controller.loadTeachingMethods();
    state = controller.getState();
    assert.equal(coursesCalls, 1, "Courses should not be refetched on method retry");
    assert.equal(methodsCalls, 2);
    assert.equal(state.hasLoadedTeachingMethods, true);
    assert.equal(state.teachingMethodsError, null);
    assert.equal(state.teachingMethods.length, 2);

    // Scenario 8: Validate & submit review using loaded courses + teaching methods
    const validIds = new Set(state.courses.map((c) => c.id));
    const validMethods = new Set(state.teachingMethods.map((m) => m.name));
    const validation = validateReviewForm(
      {
        courseId: COURSE_1.id,
        teachingMethods: ["PPT / Slides"],
        teachingEffectiveness: 5,
        classEngagement: 4,
        conceptualDifficulty: 3,
        mathematicalIntensity: 3,
        examStructureOption: "Midsem + Endsem",
        examStructureOther: "",
        examDifficulty: 3,
        gradingLeniency: 4,
        wouldRecommend: 5,
        additionalComments: "Clean submission check",
      },
      validIds,
      validMethods
    );
    assert.equal(validation.valid, true);

    const reviewId = await submitReview(
      validation.payload,
      state.teachingMethods,
      {
        async rpc(fn, args) {
          assert.equal(fn, "submit_review");
          assert.deepEqual(args.p_teaching_method_ids, [
            "11111111-1111-1111-1111-111111111111",
          ]);
          return { data: "new-review-uuid", error: null };
        },
      }
    );
    assert.equal(reviewId, "new-review-uuid");
  }

  // Scenario 7: Two overlapping requests finish in reverse order + in-flight deduplication
  {
    const req1Courses = deferred();
    const req1Reviews = deferred();
    const req2Courses = deferred();
    const req2Reviews = deferred();

    let callIndex = 0;
    const controller = createCourseDataController({
      fetchCourses: () => {
        callIndex++;
        return callIndex === 1 ? req1Courses.promise : req2Courses.promise;
      },
      fetchReviews: () => {
        return callIndex === 1 ? req1Reviews.promise : req2Reviews.promise;
      },
    });

    // Non-forced duplicate call shares in-flight request (no extra fetch)
    const p1 = controller.loadData();
    const p1Dup = controller.loadData();
    assert.equal(p1, p1Dup);
    assert.equal(callIndex, 1);

    // Forced newer overlapping request
    const p2 = controller.loadData({ force: true });
    assert.equal(callIndex, 2);

    // Request 2 (newer) finishes FIRST with COURSE_2
    req2Courses.resolve([COURSE_2]);
    req2Reviews.resolve([]);
    await p2;
    assert.equal(controller.getState().courses.length, 1);
    assert.equal(controller.getState().courses[0].code, "ECPE31");

    // Request 1 (older) finishes SECOND with stale COURSE_1 / error — must be ignored!
    req1Courses.resolve([COURSE_1]);
    req1Reviews.reject(new Error("Stale request 1 error"));
    await p1;

    const finalState = controller.getState();
    assert.equal(finalState.courses.length, 1);
    assert.equal(finalState.courses[0].code, "ECPE31");
    assert.equal(finalState.reviewsError, null);
  }

  console.log("All Stage 2C-1 data resilience tests (8/8 scenarios) passed!");
} finally {
  await server.close();
}
