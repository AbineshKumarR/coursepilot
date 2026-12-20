import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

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

try {

  const { default: CourseCard } = await server.ssrLoadModule(
    "/src/components/courses/CourseCard.tsx"
  );
  const { default: CourseDetail } = await server.ssrLoadModule(
    "/src/components/courses/CourseDetail.tsx"
  );
  const { default: CourseReviewCard } = await server.ssrLoadModule(
    "/src/components/courses/CourseReviewCard.tsx"
  );
  const { default: ReviewForm } = await server.ssrLoadModule(
    "/src/components/courses/ReviewForm.tsx"
  );
  const { validateReviewForm, MAX_EXAM_STRUCTURE_OTHER_LENGTH } =
    await server.ssrLoadModule("/src/utils/reviewValidation.ts");

  const sampleCourseNullCredits = {
    id: "course-1",
    code: "CSPE31",
    name: "Quantum Computing",
    department: "CSE",
    instructor: "",
    credits: null,
    description: "",
    averageRating: 4.2,
    difficulty: 3.1,
    teachingEffectiveness: 4.0,
    classEngagement: 4.5,
    reviewCount: 3,
  };

  const sampleCourseWithCredits = {
    ...sampleCourseNullCredits,
    credits: 4,
  };

  // 1, 2 & 3. CourseCard: no "Various", displays course code, hides missing credits instead of "Credits N/A"
  const cardHtmlNull = renderToStaticMarkup(
    React.createElement(CourseCard, {
      course: sampleCourseNullCredits,
      onClick: () => {},
    })
  );
  assert.equal(cardHtmlNull.includes("Various"), false);
  assert.equal(cardHtmlNull.includes("CSPE31"), true);
  assert.equal(cardHtmlNull.includes("Credits N/A"), false);
  assert.equal(cardHtmlNull.includes("0 Credits"), false);
  assert.equal(cardHtmlNull.includes("undefined Credits"), false);

  const cardHtmlUndefined = renderToStaticMarkup(
    React.createElement(CourseCard, {
      course: { ...sampleCourseNullCredits, credits: undefined },
      onClick: () => {},
    })
  );
  assert.equal(cardHtmlUndefined.includes("Credits N/A"), false);
  assert.equal(cardHtmlUndefined.includes("undefined Credits"), false);

  const cardHtmlCredits = renderToStaticMarkup(
    React.createElement(CourseCard, {
      course: sampleCourseWithCredits,
      onClick: () => {},
    })
  );
  assert.equal(cardHtmlCredits.includes("4 Credits"), true);

  // 2 & 3. CourseDetail: shows course code alongside name, department, and hides missing credits
  const detailHtmlNull = renderToStaticMarkup(
    React.createElement(CourseDetail, {
      course: sampleCourseNullCredits,
      reviews: [],
      onClose: () => {},
    })
  );
  assert.equal(detailHtmlNull.includes("CSPE31"), true);
  assert.equal(detailHtmlNull.includes("Quantum Computing"), true);
  assert.equal(detailHtmlNull.includes("CSE"), true);
  assert.equal(detailHtmlNull.includes("Credits N/A"), false);
  assert.equal(detailHtmlNull.includes("0 Credits"), false);
  assert.equal(detailHtmlNull.includes("undefined Credits"), false);

  const detailHtmlWithCredits = renderToStaticMarkup(
    React.createElement(CourseDetail, {
      course: sampleCourseWithCredits,
      reviews: [],
      onClose: () => {},
    })
  );
  assert.equal(detailHtmlWithCredits.includes("4 Credits"), true);

  // 4. CourseReviewCard: multiline review comments preserve line breaks via whitespace-pre-line
  const reviewHtml = renderToStaticMarkup(
    React.createElement(CourseReviewCard, {
      review: {
        id: "rev-multiline",
        courseId: "course-1",
        timestamp: "2026-12-17T08:00:00Z",
        examStructure: "Midsem + Endsem",
        comment: "First line\nSecond line\nThird line",
        teachingMethods: ["Seminar Discussions"],
        teachingEffectiveness: 4,
        classEngagement: 4,
        conceptualDifficulty: 3,
        mathematicalIntensity: 2,
        examDifficulty: 3,
        gradingLeniency: 4,
        wouldRecommend: 5,
      },
    })
  );
  assert.equal(reviewHtml.includes("whitespace-pre-line"), true);
  assert.equal(reviewHtml.includes("First line\nSecond line\nThird line"), true);

  // 5. ReviewForm: teaching methods render exclusively from Supabase-loaded catalogue
  const dynamicMethods = [
    { id: "tm-a", name: "Seminar Discussions" },
    { id: "tm-b", name: "Studio Critiques" },
  ];
  const formHtmlDynamic = renderToStaticMarkup(
    React.createElement(ReviewForm, {
      courses: [sampleCourseNullCredits],
      teachingMethods: dynamicMethods,
    })
  );
  assert.equal(formHtmlDynamic.includes("Seminar Discussions"), true);
  assert.equal(formHtmlDynamic.includes("Studio Critiques"), true);
  assert.equal(formHtmlDynamic.includes("PPT / Slides"), false);

  // 5b. ReviewForm: cross-listed courses with identical code & name are distinguished by department and keyed by UUID
  const crossListedCourses = [
    {
      ...sampleCourseNullCredits,
      id: "11111111-1111-4111-8111-111111111111",
      code: "CS454",
      name: "Network Security",
      department: "CSE",
      electiveType: "department",
    },
    {
      ...sampleCourseNullCredits,
      id: "22222222-2222-4222-8222-222222222222",
      code: "CS454",
      name: "Network Security",
      department: "ECE",
      electiveType: "department",
    },
    {
      ...sampleCourseNullCredits,
      id: "33333333-3333-4333-8333-333333333333",
      code: "CSOE11",
      name: "Big Data Analytics",
      department: "CSE",
      electiveType: "open",
    },
  ];
  const formHtmlCrossListed = renderToStaticMarkup(
    React.createElement(ReviewForm, {
      courses: crossListedCourses,
      teachingMethods: dynamicMethods,
    })
  );
  assert.equal(
    formHtmlCrossListed.includes(
      'value="11111111-1111-4111-8111-111111111111"'
    ),
    true
  );
  assert.equal(
    formHtmlCrossListed.includes("CS454 — Network Security (CSE)"),
    true
  );
  assert.equal(
    formHtmlCrossListed.includes(
      'value="22222222-2222-4222-8222-222222222222"'
    ),
    true
  );
  assert.equal(
    formHtmlCrossListed.includes("CS454 — Network Security (ECE)"),
    true
  );
  assert.equal(
    formHtmlCrossListed.includes("CSOE11 — Big Data Analytics (CSE · Open)"),
    true
  );

  // Empty teachingMethods locks submission
  const formHtmlEmptyMethods = renderToStaticMarkup(
    React.createElement(ReviewForm, {
      courses: [sampleCourseNullCredits],
      teachingMethods: [],
    })
  );
  assert.match(formHtmlEmptyMethods, /type="submit"[^>]*disabled/);

  // 6. exam_structure_other enforces 200-char limit in TypeScript validation
  assert.equal(MAX_EXAM_STRUCTURE_OTHER_LENGTH, 200);
  const valid200 = validateReviewForm(
    {
      courseId: "course-1",
      teachingMethods: ["Seminar Discussions"],
      teachingEffectiveness: 4,
      classEngagement: 4,
      conceptualDifficulty: 3,
      mathematicalIntensity: 3,
      examStructureOption: "Other",
      examStructureOther: "x".repeat(200),
      examDifficulty: 3,
      gradingLeniency: 4,
      wouldRecommend: 4,
      additionalComments: "",
    },
    new Set(["course-1"]),
    new Set(["Seminar Discussions"])
  );
  assert.equal(valid200.valid, true);

  const invalid201 = validateReviewForm(
    {
      courseId: "course-1",
      teachingMethods: ["Seminar Discussions"],
      teachingEffectiveness: 4,
      classEngagement: 4,
      conceptualDifficulty: 3,
      mathematicalIntensity: 3,
      examStructureOption: "Other",
      examStructureOther: "x".repeat(201),
      examDifficulty: 3,
      gradingLeniency: 4,
      wouldRecommend: 4,
      additionalComments: "",
    },
    new Set(["course-1"]),
    new Set(["Seminar Discussions"])
  );
  assert.equal(invalid201.valid, false);
  assert.equal(
    invalid201.errors.examStructureOther,
    "Examination details must be 200 characters or fewer."
  );

  console.log("All Stage 2C-3 display correctness tests passed!");
} finally {
  await server.close();
}
