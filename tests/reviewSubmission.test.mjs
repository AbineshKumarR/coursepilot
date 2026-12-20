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

const SAMPLE_TEACHING_METHODS = [
  { id: "11111111-1111-1111-1111-111111111111", name: "PPT / Slides" },
  { id: "22222222-2222-2222-2222-222222222222", name: "Chalk and board" },
  {
    id: "33333333-3333-3333-3333-333333333333",
    name: "Live coding / Demonstrations",
  },
];

try {
  const { validateReviewForm } = await server.ssrLoadModule(
    "/src/utils/reviewValidation.ts"
  );
  const {
    mapTeachingMethodNamesToIds,
    buildSubmitReviewRpcArgs,
    submitReview,
  } = await server.ssrLoadModule("/src/services/reviewService.ts");

  // 1. Teaching method name-to-UUID mapping (and error on missing method)
  const mappedIds = mapTeachingMethodNamesToIds(
    ["PPT / Slides", "Live coding / Demonstrations", "PPT / Slides"],
    SAMPLE_TEACHING_METHODS
  );
  assert.deepEqual(mappedIds, [
    "11111111-1111-1111-1111-111111111111",
    "33333333-3333-3333-3333-333333333333",
  ]);

  assert.throws(
    () =>
      mapTeachingMethodNamesToIds(
        ["Textbook-based teaching"],
        SAMPLE_TEACHING_METHODS
      ),
    /Unable to resolve teaching method/
  );

  // 2. Correct RPC payload construction (Standard + Other exam structures)
  const validCourseIds = new Set(["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]);
  const validationOther = validateReviewForm(
    {
      courseId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      teachingMethods: ["PPT / Slides", "Chalk and board"],
      teachingEffectiveness: 5,
      classEngagement: 4,
      conceptualDifficulty: 3,
      mathematicalIntensity: 2,
      examStructureOption: "Other",
      examStructureOther: "  Quiz + Project  ",
      examDifficulty: 4,
      gradingLeniency: 5,
      wouldRecommend: 5,
      additionalComments: "  Great elective!  ",
    },
    validCourseIds
  );
  assert.equal(validationOther.valid, true);
  assert.deepEqual(validationOther.payload, {
    review: {
      course_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      teaching_effectiveness: 5,
      class_engagement: 4,
      conceptual_difficulty: 3,
      mathematical_intensity: 2,
      exam_structure: "Other",
      exam_structure_other: "Quiz + Project",
      exam_difficulty: 4,
      grading_leniency: 5,
      would_recommend: 5,
      additional_comments: "Great elective!",
    },
    teaching_methods: ["PPT / Slides", "Chalk and board"],
  });

  const rpcArgsOther = buildSubmitReviewRpcArgs(
    validationOther.payload,
    SAMPLE_TEACHING_METHODS
  );
  assert.deepEqual(rpcArgsOther, {
    p_course_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    p_teaching_effectiveness: 5,
    p_class_engagement: 4,
    p_conceptual_difficulty: 3,
    p_mathematical_intensity: 2,
    p_exam_structure: "Other",
    p_exam_structure_other: "Quiz + Project",
    p_exam_difficulty: 4,
    p_grading_leniency: 5,
    p_would_recommend: 5,
    p_additional_comments: "Great elective!",
    p_teaching_method_ids: [
      "11111111-1111-1111-1111-111111111111",
      "22222222-2222-2222-2222-222222222222",
    ],
  });

  const validationStandard = validateReviewForm(
    {
      courseId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      teachingMethods: ["Chalk and board"],
      teachingEffectiveness: 4,
      classEngagement: 4,
      conceptualDifficulty: 3,
      mathematicalIntensity: 3,
      examStructureOption: "2 CTs + Endsem",
      examStructureOther: "ignored text should become null",
      examDifficulty: 3,
      gradingLeniency: 4,
      wouldRecommend: 4,
      additionalComments: "   ",
    },
    validCourseIds
  );
  assert.equal(validationStandard.valid, true);
  assert.equal(validationStandard.payload.review.exam_structure, "2 CTs + Endsem");
  assert.equal(validationStandard.payload.review.exam_structure_other, null);
  assert.equal(validationStandard.payload.review.additional_comments, null);

  // 3. RPC success response
  let capturedFn = null;
  let capturedArgs = null;
  const createdReviewId = await submitReview(
    validationOther.payload,
    SAMPLE_TEACHING_METHODS,
    {
      async rpc(fn, args) {
        capturedFn = fn;
        capturedArgs = args;
        return {
          data: "99999999-9999-9999-9999-999999999999",
          error: null,
        };
      },
    }
  );
  assert.equal(capturedFn, "submit_review");
  assert.deepEqual(capturedArgs, rpcArgsOther);
  assert.equal(createdReviewId, "99999999-9999-9999-9999-999999999999");

  // 4. RPC failure handling (Supabase error + invalid empty response)
  await assert.rejects(
    () =>
      submitReview(validationOther.payload, SAMPLE_TEACHING_METHODS, {
        async rpc() {
          return {
            data: null,
            error: { message: "permission denied for function submit_review" },
          };
        },
      }),
    /Failed to submit review: permission denied for function submit_review/
  );

  await assert.rejects(
    () =>
      submitReview(validationOther.payload, SAMPLE_TEACHING_METHODS, {
        async rpc() {
          return {
            data: null,
            error: null,
          };
        },
      }),
    /did not return a valid review identifier/
  );

  console.log("All Stage 2B-2 unit tests passed!");
} finally {
  await server.close();
}
