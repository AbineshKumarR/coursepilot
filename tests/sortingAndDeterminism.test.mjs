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

// Realistic CoursePilot examples mixing reviewed courses and zero-review courses
const REALISTIC_COURSES = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    code: "MTPE31",
    name: "Materials Science",
    department: "META",
    instructor: "",
    credits: null,
    description: "",
    averageRating: 0,
    difficulty: 0,
    teachingEffectiveness: 0,
    classEngagement: 0,
    reviewCount: 0,
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    code: "CSPE31",
    name: "Quantum Computing",
    department: "CSE",
    instructor: "",
    credits: 3,
    description: "",
    averageRating: 2.67,
    difficulty: 3.0,
    teachingEffectiveness: 3.0,
    classEngagement: 4.33,
    reviewCount: 3,
  },
  {
    id: "00000000-0000-0000-0000-000000000003",
    code: "ARPE31",
    name: "Sustainable Architecture",
    department: "ARCH",
    instructor: "",
    credits: null,
    description: "",
    averageRating: 0,
    difficulty: 0,
    teachingEffectiveness: 0,
    classEngagement: 0,
    reviewCount: 0,
  },
  {
    id: "00000000-0000-0000-0000-000000000004",
    code: "CHPE31",
    name: "Chemical Process Design",
    department: "CHEM",
    instructor: "",
    credits: null,
    description: "",
    averageRating: 2.75,
    difficulty: 4.5,
    teachingEffectiveness: 3.25,
    classEngagement: 3.0,
    reviewCount: 4,
  },
  {
    id: "00000000-0000-0000-0000-000000000005",
    code: "ECOP31",
    name: "Econometrics",
    department: "ECO",
    instructor: "",
    credits: null,
    description: "",
    averageRating: 4.33,
    difficulty: 2.0,
    teachingEffectiveness: 3.33,
    classEngagement: 4.0,
    reviewCount: 3,
  },
  {
    id: "00000000-0000-0000-0000-000000000006",
    code: "PRPE31",
    name: "Production Planning and Control",
    department: "PROD",
    instructor: "",
    credits: null,
    description: "",
    averageRating: 0,
    difficulty: 0,
    teachingEffectiveness: 0,
    classEngagement: 0,
    reviewCount: 0,
  },
];

try {
  const { sortCourses, hasCourseReviews } = await server.ssrLoadModule(
    "/src/hooks/useCourseFilters.ts"
  );
  const { getReviews, compareReviewsNewestFirst } = await server.ssrLoadModule(
    "/src/services/reviewService.ts"
  );

  // 1 & 4 & 5. Lowest Difficulty (difficulty_asc):
  // Rated courses first in ascending difficulty (2.0 -> 3.0 -> 4.5),
  // followed by unreviewed courses in deterministic course-code order (ARPE31 -> MTPE31 -> PRPE31).
  const lowestDiff = sortCourses(REALISTIC_COURSES, "difficulty_asc");
  assert.deepEqual(
    lowestDiff.map((c) => c.code),
    ["ECOP31", "CSPE31", "CHPE31", "ARPE31", "MTPE31", "PRPE31"]
  );

  // 2 & 4 & 5. Highest Difficulty (difficulty_desc):
  // Rated courses first in descending difficulty (4.5 -> 3.0 -> 2.0),
  // followed by unreviewed courses in deterministic course-code order (ARPE31 -> MTPE31 -> PRPE31).
  const highestDiff = sortCourses(REALISTIC_COURSES, "difficulty_desc");
  assert.deepEqual(
    highestDiff.map((c) => c.code),
    ["CHPE31", "CSPE31", "ECOP31", "ARPE31", "MTPE31", "PRPE31"]
  );

  // 3 & 4 & 5. Highest Recommendation (rating_desc):
  // Rated courses first in descending recommendation score (4.33 -> 2.75 -> 2.67),
  // followed by unreviewed courses in deterministic course-code order (ARPE31 -> MTPE31 -> PRPE31).
  const highestRec = sortCourses(REALISTIC_COURSES, "rating_desc");
  assert.deepEqual(
    highestRec.map((c) => c.code),
    ["ECOP31", "CHPE31", "CSPE31", "ARPE31", "MTPE31", "PRPE31"]
  );

  // Verify unreviewed deterministic order is independent of input order
  const reversedUnreviewed = sortCourses(
    [...REALISTIC_COURSES].reverse(),
    "difficulty_asc"
  );
  assert.deepEqual(
    reversedUnreviewed.map((c) => c.code),
    ["ECOP31", "CSPE31", "CHPE31", "ARPE31", "MTPE31", "PRPE31"]
  );

  // Verify non-metric sorts (name_asc, dept_asc) still work across all courses
  const byName = sortCourses(REALISTIC_COURSES, "name_asc");
  assert.equal(byName[0].code, "CHPE31");
  const byDept = sortCourses(REALISTIC_COURSES, "dept_asc");
  assert.equal(byDept[0].code, "ARPE31");

  // 6. Reviews with identical timestamps are ordered deterministically by ID DESC
  const orderCalls = [];
  const fakeQuery = {
    select() {
      return fakeQuery;
    },
    order(column, opts) {
      orderCalls.push({ column, ascending: opts?.ascending });
      return fakeQuery;
    },
    eq() {
      return fakeQuery;
    },
    async returns() {
      return { data: [], error: null };
    },
  };
  await getReviews(undefined, { from: () => fakeQuery });
  assert.deepEqual(orderCalls, [
    { column: "created_at", ascending: false },
    { column: "id", ascending: false },
  ]);

  // Frontend comparator matches created_at DESC, id DESC for identical timestamps
  const sameTimestampReviews = [
    {
      id: "89fe0046-3cb5-45b9-9642-5fa9f20959d8",
      courseId: "c1",
      timestamp: "2026-12-16T06:16:54.722565+00:00",
      examStructure: "2 CTs + Endsem",
      comment: "",
    },
    {
      id: "e5a9105d-9052-4610-b3c9-f7fdeb9cbe89",
      courseId: "c1",
      timestamp: "2026-12-16T06:16:54.722565+00:00",
      examStructure: "Other",
      comment: "",
    },
    {
      id: "c41e87cd-e68d-4d4b-91d7-8c61795eb5a1",
      courseId: "c1",
      timestamp: "2026-12-16T06:16:54.722565+00:00",
      examStructure: "Other",
      comment: "",
    },
    {
      id: "2c1f36a6-ba72-4b54-b0ea-96ab4a2a93f9",
      courseId: "c1",
      timestamp: "2026-12-17T07:49:40.548417+00:00",
      examStructure: "Midsem + Endsem",
      comment: "",
    },
  ];
  const sortedReviews = [...sameTimestampReviews].sort(
    compareReviewsNewestFirst
  );
  assert.deepEqual(
    sortedReviews.map((r) => r.id),
    [
      "2c1f36a6-ba72-4b54-b0ea-96ab4a2a93f9", // newest timestamp
      "e5a9105d-9052-4610-b3c9-f7fdeb9cbe89", // equal timestamp, highest UUID
      "c41e87cd-e68d-4d4b-91d7-8c61795eb5a1",
      "89fe0046-3cb5-45b9-9642-5fa9f20959d8", // equal timestamp, lowest UUID
    ]
  );

  // Verify live Supabase getReviews() already conforms to compareReviewsNewestFirst
  const liveReviews = await getReviews();
  const resortedLive = [...liveReviews].sort(compareReviewsNewestFirst);
  assert.deepEqual(
    liveReviews.map((r) => r.id),
    resortedLive.map((r) => r.id),
    "Live Supabase reviews should match created_at DESC, id DESC order"
  );

  // Follow-up audit Case 1: reviewCount === 0 is treated as unreviewed even if metric fields are nonzero
  const zeroCountWithMetrics = {
    ...REALISTIC_COURSES[0],
    code: "ABPE31",
    averageRating: 5,
    difficulty: 1,
    reviewCount: 0,
  };
  assert.equal(hasCourseReviews(zeroCountWithMetrics), false);
  const zeroCountSorted = sortCourses(
    [zeroCountWithMetrics, REALISTIC_COURSES[1]], // CSPE31 has reviewCount: 3, diff: 3.0
    "difficulty_asc"
  );
  assert.deepEqual(
    zeroCountSorted.map((c) => c.code),
    ["CSPE31", "ABPE31"]
  );

  // Follow-up audit Case 2: reviewCount === undefined is explicitly treated as unreviewed without inferring from metrics
  const undefinedCountCourse = {
    id: "00000000-0000-0000-0000-000000000099",
    code: "AAPE31",
    name: "Legacy Uncounted Course",
    department: "CSE",
    instructor: "",
    credits: 3,
    description: "",
    averageRating: 4.9,
    difficulty: 1.1,
    // reviewCount intentionally omitted (undefined)
  };
  assert.equal(hasCourseReviews(undefinedCountCourse), false);
  const undefinedCountSorted = sortCourses(
    [undefinedCountCourse, REALISTIC_COURSES[1]],
    "rating_desc"
  );
  assert.deepEqual(
    undefinedCountSorted.map((c) => c.code),
    ["CSPE31", "AAPE31"]
  );

  // Follow-up audit Cases 3, 4 & 5: Valid, identical, and invalid timestamps (never NaN, always deterministic)
  const mixedTimestampReviews = [
    {
      id: "uuid-4",
      courseId: "c1",
      timestamp: "not-a-date",
      examStructure: "Midsem + Endsem",
      comment: "",
    },
    {
      id: "uuid-1",
      courseId: "c1",
      timestamp: "2026-12-17T10:00:00Z",
      examStructure: "Midsem + Endsem",
      comment: "",
    },
    {
      id: "uuid-2",
      courseId: "c1",
      timestamp: "2026-12-16T10:00:00Z",
      examStructure: "2 CTs + Endsem",
      comment: "",
    },
    {
      id: "uuid-3",
      courseId: "c1",
      timestamp: "2026-12-16T10:00:00Z",
      examStructure: "2 CTs + Endsem",
      comment: "",
    },
    {
      id: "uuid-5",
      courseId: "c1",
      timestamp: "",
      examStructure: "Midsem + Endsem",
      comment: "",
    },
  ];

  // Assert comparator never returns NaN for any pair
  for (const r1 of mixedTimestampReviews) {
    for (const r2 of mixedTimestampReviews) {
      const cmp = compareReviewsNewestFirst(r1, r2);
      assert.equal(Number.isNaN(cmp), false);
    }
  }

  const expectedOrder = ["uuid-1", "uuid-3", "uuid-2", "uuid-5", "uuid-4"];
  assert.deepEqual(
    [...mixedTimestampReviews].sort(compareReviewsNewestFirst).map((r) => r.id),
    expectedOrder
  );
  assert.deepEqual(
    [...mixedTimestampReviews]
      .reverse()
      .sort(compareReviewsNewestFirst)
      .map((r) => r.id),
    expectedOrder
  );

  console.log(
    `All Stage 2C-2 sorting & determinism tests passed! (Verified live ${liveReviews.length} reviews order)`
  );
} finally {
  await server.close();
}
