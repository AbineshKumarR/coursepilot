import assert from "node:assert/strict";
import fs from "node:fs";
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

function collectSourceFiles(dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function makeFunctionsHttpError(status, body, headers = {}) {
  const response = new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });

  const error = new Error("Edge Function returned a non-2xx status code");
  error.name = "FunctionsHttpError";
  error.context = response;
  return error;
}

function makeNamedError(name, message) {
  const error = new Error(message);
  error.name = name;
  return error;
}

try {
  const { fetchCourseSummary } = await server.ssrLoadModule(
    "/src/services/courseSummaryService.ts"
  );
  const { default: CourseAISummary } = await server.ssrLoadModule(
    "/src/components/courses/CourseAISummary.tsx"
  );

  // 1 & 2. Correct UUID request payload + successful summary response
  const capturedCalls = [];
  const courseUuid1 = "2c20b805-c26f-48c5-9360-b6b7e1fd6aa7";
  const successResult = await fetchCourseSummary(`  ${courseUuid1}  `, {
    invoke: async (functionName, options) => {
      capturedCalls.push({ functionName, options });
      return {
        data: { summary: "  TEACHING STYLE\n- Clear lectures.  " },
        error: null,
      };
    },
  });

  assert.equal(capturedCalls.length, 1);
  assert.equal(capturedCalls[0].functionName, "course-summary");
  assert.deepEqual(capturedCalls[0].options, {
    body: { courseId: courseUuid1 },
  });
  assert.deepEqual(successResult, {
    ok: true,
    summary: "TEACHING STYLE\n- Clear lectures.",
  });

  // Missing / blank courseId fails early without invoking backend
  let blankCalled = 0;
  const blankResult = await fetchCourseSummary("   ", {
    invoke: async () => {
      blankCalled++;
      return { data: { summary: "nope" }, error: null };
    },
  });
  assert.equal(blankCalled, 0);
  assert.equal(blankResult.ok, false);
  assert.equal(blankResult.retryable, false);

  // 3. In-flight deduplication for the same course UUID (including case variants)
  const dedupeUuid = "11111111-1111-4111-8111-111111111111";
  let dedupeInvokeCount = 0;
  let releaseDedupe;
  const dedupeGate = new Promise((resolve) => {
    releaseDedupe = resolve;
  });

  const p1 = fetchCourseSummary(dedupeUuid, {
    invoke: async () => {
      dedupeInvokeCount++;
      await dedupeGate;
      return { data: { summary: "Deduplicated summary" }, error: null };
    },
  });
  const p2 = fetchCourseSummary(dedupeUuid.toUpperCase(), {
    invoke: async () => {
      dedupeInvokeCount++;
      return { data: { summary: "Should not run twice" }, error: null };
    },
  });

  assert.equal(dedupeInvokeCount, 1);
  releaseDedupe();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(dedupeInvokeCount, 1);
  assert.deepEqual(r1, { ok: true, summary: "Deduplicated summary" });
  assert.deepEqual(r2, { ok: true, summary: "Deduplicated summary" });

  // 4. Isolation between two different UUIDs (even for cross-department duplicate codes)
  const uuidDeptA = "22222222-2222-4222-8222-222222222222";
  const uuidDeptB = "33333333-3333-4333-8333-333333333333";
  let deptCalls = 0;

  const [resA, resB] = await Promise.all([
    fetchCourseSummary(uuidDeptA, {
      invoke: async (_fn, { body }) => {
        deptCalls++;
        return { data: { summary: `Summary for ${body.courseId}` }, error: null };
      },
    }),
    fetchCourseSummary(uuidDeptB, {
      invoke: async (_fn, { body }) => {
        deptCalls++;
        return { data: { summary: `Summary for ${body.courseId}` }, error: null };
      },
    }),
  ]);

  assert.equal(deptCalls, 2);
  assert.deepEqual(resA, { ok: true, summary: `Summary for ${uuidDeptA}` });
  assert.deepEqual(resB, { ok: true, summary: `Summary for ${uuidDeptB}` });

  // 5. Failed request cleanup in finally + retry succeeds
  const retryUuid = "44444444-4444-4444-8444-444444444444";
  let attempt = 0;

  const failedFirst = await fetchCourseSummary(retryUuid, {
    invoke: async () => {
      attempt++;
      throw makeNamedError("Error", "Simulated unexpected failure with secret_token_xyz");
    },
  });
  assert.equal(attempt, 1);
  assert.equal(failedFirst.ok, false);
  assert.equal(failedFirst.retryable, true);
  assert.equal(failedFirst.error.includes("secret_token_xyz"), false);

  const retriedSuccess = await fetchCourseSummary(retryUuid, {
    invoke: async () => {
      attempt++;
      return { data: { summary: "Recovered after retry" }, error: null };
    },
  });
  assert.equal(attempt, 2);
  assert.deepEqual(retriedSuccess, {
    ok: true,
    summary: "Recovered after retry",
  });

  // 6. HTTP error handling: 429, 503 (lease busy vs unavailable), 504, 404, FetchError, RelayError
  const err429Client = await fetchCourseSummary(
    "55555555-5555-4555-8555-555555555551",
    {
      invoke: async () => ({
        data: null,
        error: makeFunctionsHttpError(
          429,
          { error: "Too many summary requests. Please wait before trying again." },
          { "Retry-After": "42" }
        ),
      }),
    }
  );
  assert.equal(err429Client.ok, false);
  assert.equal(err429Client.retryable, true);
  assert.equal(err429Client.status, 429);
  assert.equal(err429Client.retryAfterSeconds, 42);
  assert.equal(err429Client.error.includes("42s"), true);

  const err429Global = await fetchCourseSummary(
    "55555555-5555-4555-8555-555555555552",
    {
      invoke: async () => ({
        data: null,
        error: makeFunctionsHttpError(
          429,
          { error: "Daily AI summary limit reached. Please try again tomorrow." },
          { "Retry-After": "3600" }
        ),
      }),
    }
  );
  assert.equal(err429Global.ok, false);
  assert.equal(err429Global.retryable, true);
  assert.equal(err429Global.status, 429);
  assert.equal(
    err429Global.error,
    "Daily AI summary limit reached. Please try again tomorrow."
  );

  const err503Generating = await fetchCourseSummary(
    "55555555-5555-4555-8555-555555555553",
    {
      invoke: async () => ({
        data: null,
        error: makeFunctionsHttpError(
          503,
          {
            error:
              "AI summary is currently being generated. Please try again shortly.",
          },
          { "Retry-After": "5" }
        ),
      }),
    }
  );
  assert.equal(err503Generating.ok, false);
  assert.equal(err503Generating.retryable, true);
  assert.equal(err503Generating.status, 503);
  assert.equal(
    err503Generating.error,
    "AI summary is currently being generated. Please try again shortly."
  );

  const err503Unavailable = await fetchCourseSummary(
    "55555555-5555-4555-8555-555555555554",
    {
      invoke: async () => ({
        data: null,
        error: makeFunctionsHttpError(503, {
          error: "Summary service is temporarily unavailable.",
        }),
      }),
    }
  );
  assert.equal(err503Unavailable.ok, false);
  assert.equal(err503Unavailable.retryable, true);
  assert.equal(err503Unavailable.status, 503);
  assert.equal(
    err503Unavailable.error,
    "AI summary is temporarily unavailable. Please try again later."
  );

  const err404 = await fetchCourseSummary(
    "55555555-5555-4555-8555-555555555555",
    {
      invoke: async () => ({
        data: null,
        error: makeFunctionsHttpError(404, { error: "Course not found." }),
      }),
    }
  );
  assert.equal(err404.ok, false);
  assert.equal(err404.retryable, false);
  assert.equal(err404.status, 404);

  const fetchErr = await fetchCourseSummary(
    "55555555-5555-4555-8555-555555555556",
    {
      invoke: async () => ({
        data: null,
        error: makeNamedError("FunctionsFetchError", "Failed to fetch"),
      }),
    }
  );
  assert.equal(fetchErr.ok, false);
  assert.equal(fetchErr.retryable, true);
  assert.equal(fetchErr.error.toLowerCase().includes("network error"), true);

  const relayErr = await fetchCourseSummary(
    "55555555-5555-4555-8555-555555555557",
    {
      invoke: async () => ({
        data: null,
        error: makeNamedError("FunctionsRelayError", "Relay unreachable"),
      }),
    }
  );
  assert.equal(relayErr.ok, false);
  assert.equal(relayErr.retryable, true);

  // 7. Invalid or empty response handling
  for (const badPayload of [
    null,
    {},
    { summary: "   " },
    { summary: 12345 },
    "raw string",
  ]) {
    const badRes = await fetchCourseSummary(
      `66666666-6666-4666-8666-66666666666${Math.floor(Math.random() * 10)}`,
      {
        invoke: async () => ({ data: badPayload, error: null }),
      }
    );
    assert.equal(badRes.ok, false);
    assert.equal(badRes.retryable, true);
    assert.equal(
      badRes.error,
      "Summary analysis is not available right now."
    );
  }

  // 8. CourseAISummary renders retry button only for retryable error state
  const retryableHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: null,
      loading: false,
      error: "AI summary is temporarily unavailable. Please try again later.",
      onRetry: () => {},
    })
  );
  assert.equal(retryableHtml.includes("Retry Summary"), true);
  assert.equal(
    retryableHtml.includes(
      "AI summary is temporarily unavailable. Please try again later."
    ),
    true
  );

  const nonRetryableHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: null,
      loading: false,
      error: "AI summary is unavailable because this course was not found.",
    })
  );
  assert.equal(nonRetryableHtml.includes("Retry Summary"), false);

  const successHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: "TEACHING STYLE\n- Clear lectures.",
      loading: false,
      error: null,
    })
  );
  assert.equal(successHtml.includes("Retry Summary"), false);
  assert.equal(successHtml.includes("Clear lectures."), true);

  // 8b. CourseAISummary v2 structured summary states
  const { parseCourseSummary } = await server.ssrLoadModule(
    "/src/utils/courseSummary.ts"
  );

  // Zero reviews empty state
  const emptyReviewsHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: "No student reviews available to summarize yet.",
      loading: false,
      error: null,
      reviewCount: 0,
      reviewsUnavailable: false,
    })
  );
  assert.equal(emptyReviewsHtml.includes("No summary available yet"), true);
  assert.equal(emptyReviewsHtml.includes("Awaiting reviews"), true);
  assert.equal(emptyReviewsHtml.includes("Limited data"), false);

  // Reviews unavailable state
  const unavailableHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: "AI summary is unavailable because student reviews could not be loaded.",
      loading: false,
      error: null,
      reviewCount: 0,
      reviewsUnavailable: true,
    })
  );
  assert.equal(unavailableHtml.includes("Unavailable"), true);
  assert.equal(unavailableHtml.includes("No summary available yet"), false);

  // Single review structured summary (only supported section rendered)
  const singleReviewJson = JSON.stringify({
    overview:
      "Based on one student review, this elective relies on slide-based lectures with moderate conceptual depth.",
    sections: [
      {
        title: "Teaching & Learning",
        content: "The reviewer reported PPT slides as the primary teaching method.",
      },
    ],
    takeaway:
      "Because this reflects a single student's experience, weigh it alongside course syllabus details.",
    confidence: "limited",
    reviewCount: 1,
  });
  const singleHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: singleReviewJson,
      loading: false,
      error: null,
      reviewCount: 1,
    })
  );
  assert.equal(singleHtml.includes("Course Overview"), true);
  assert.equal(singleHtml.includes("Teaching &amp; Learning"), true);
  assert.equal(singleHtml.includes("Learning Experience"), false);
  assert.equal(singleHtml.includes("Assessment &amp; Evaluation"), false);
  assert.equal(singleHtml.includes("Student Takeaway"), true);
  assert.equal(singleHtml.includes("1 review"), true);
  assert.equal(singleHtml.includes("Limited data"), true);

  // Multiple reviews (12 reviews -> stronger confidence, all 3 sections rendered)
  const multiReviewJson = JSON.stringify({
    overview:
      "Across recurring student feedback, this course balances clear lectures with demanding assignments.",
    sections: [
      {
        title: "Teaching & Learning",
        content: "Most reviewers cite live demonstrations and slides as effective.",
      },
      {
        title: "Learning Experience",
        content: "Students generally describe moderate-to-high mathematical rigor.",
      },
      {
        title: "Assessment & Evaluation",
        content: "Two CTs plus an end-semester exam are the most commonly reported format.",
      },
    ],
    takeaway:
      "Best suited for students comfortable with steady problem-solving throughout the semester.",
    confidence: "stronger",
    reviewCount: 12,
  });
  const multiHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: multiReviewJson,
      loading: false,
      error: null,
      reviewCount: 12,
    })
  );
  assert.equal(multiHtml.includes("12 reviews"), true);
  assert.equal(multiHtml.includes("Based on recurring feedback"), true);
  assert.equal(multiHtml.includes("Teaching &amp; Learning"), true);
  assert.equal(multiHtml.includes("Learning Experience"), true);
  assert.equal(multiHtml.includes("Assessment &amp; Evaluation"), true);
  assert.equal(multiHtml.includes("Student Takeaway"), true);

  // Malformed JSON and incomplete JSON NEVER leak raw braces to users
  for (const broken of [
    "{overview: broken",
    '{"overview":"Missing takeaway","sections":[]}',
    '```json\n{"broken":true}\n```',
  ]) {
    assert.deepEqual(parseCourseSummary(broken), { kind: "invalid" });
    const brokenHtml = renderToStaticMarkup(
      React.createElement(CourseAISummary, {
        summary: broken,
        loading: false,
        error: null,
        reviewCount: 3,
      })
    );
    assert.equal(brokenHtml.includes("{&quot;"), false);
    assert.equal(brokenHtml.includes("{overview"), false);
    assert.equal(
      brokenHtml.includes("AI summary is temporarily unavailable. Please try again later."),
      true
    );
  }

  // Loading skeleton state
  const loadingHtml = renderToStaticMarkup(
    React.createElement(CourseAISummary, {
      summary: null,
      loading: true,
      error: null,
      reviewCount: 2,
    })
  );
  assert.equal(loadingHtml.includes("aria-busy=\"true\""), true);
  assert.equal(loadingHtml.includes("Generating AI smart summary"), true);

  // 9. Static check: zero Gemini SDK / key references remain in src/
  const srcFiles = collectSourceFiles(path.resolve(process.cwd(), "src"));
  for (const filePath of srcFiles) {
    const content = fs.readFileSync(filePath, "utf8");
    assert.equal(
      content.includes("@google/genai"),
      false,
      `Found @google/genai in ${filePath}`
    );
    assert.equal(
      content.includes("VITE_GEMINI_API_KEY"),
      false,
      `Found VITE_GEMINI_API_KEY in ${filePath}`
    );
    assert.equal(
      content.includes("generativelanguage.googleapis.com"),
      false,
      `Found direct Gemini URL in ${filePath}`
    );
  }

  console.log("All Stage 3A-10 frontend AI summary service tests passed!");
} finally {
  await server.close();
}
