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

try {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");

  const { isMaintenanceModeEnabled } = await server.ssrLoadModule(
    "/src/config/maintenance.ts"
  );
  const {
    isNetworkError,
    getCourseLoadErrorCopy,
    getReviewSubmitErrorCopy,
  } = await server.ssrLoadModule("/src/utils/errorMessages.ts");
  const { default: MaintenancePage } = await server.ssrLoadModule(
    "/src/components/status/MaintenancePage.tsx"
  );
  const { default: ErrorFallback } = await server.ssrLoadModule(
    "/src/components/status/ErrorFallback.tsx"
  );
  const { default: ErrorBoundary } = await server.ssrLoadModule(
    "/src/components/status/ErrorBoundary.tsx"
  );

  // 1. Maintenance mode flag parsing (strict opt-in only)
  assert.equal(isMaintenanceModeEnabled("true"), true);
  assert.equal(isMaintenanceModeEnabled(" TRUE "), true);
  assert.equal(isMaintenanceModeEnabled("True"), true);
  assert.equal(isMaintenanceModeEnabled("false"), false);
  assert.equal(isMaintenanceModeEnabled(""), false);
  assert.equal(isMaintenanceModeEnabled(undefined), false);
  assert.equal(isMaintenanceModeEnabled("1"), false);
  assert.equal(isMaintenanceModeEnabled("yes"), false);

  // 2. Network & contextual error copy helpers
  assert.equal(isNetworkError(new Error("Failed to fetch")), true);
  assert.equal(isNetworkError(new Error("NetworkError when attempting to fetch")), true);
  assert.equal(isNetworkError(new Error("Request timeout")), true);
  assert.equal(isNetworkError(new Error("PGRST301 internal schema error")), false);

  assert.deepEqual(
    getCourseLoadErrorCopy({ isOnline: false, error: new Error("anything") }),
    {
      title: "You're currently offline.",
      description: "Please check your internet connection and try again.",
    }
  );
  assert.deepEqual(
    getCourseLoadErrorCopy({ isOnline: true, error: new Error("Failed to fetch") }),
    {
      title: "You're currently offline.",
      description: "Please check your internet connection and try again.",
    }
  );
  assert.deepEqual(
    getCourseLoadErrorCopy({ isOnline: true, error: new Error("DB error 500") }),
    {
      title: "Unable to load courses.",
      description: "We couldn't retrieve the course catalogue right now.",
    }
  );

  const offlineSubmitCopy = getReviewSubmitErrorCopy({
    isOnline: false,
    error: new Error("Failed to fetch"),
  });
  assert.equal(offlineSubmitCopy.title, "You're currently offline.");
  assert.equal(offlineSubmitCopy.description.includes("preserved"), true);

  const genericSubmitCopy = getReviewSubmitErrorCopy({
    isOnline: true,
    error: new Error("SQLSTATE 42501 permission denied"),
  });
  assert.equal(genericSubmitCopy.title, "Your review couldn't be submitted.");
  assert.equal(genericSubmitCopy.description.includes("SQLSTATE"), false);
  assert.equal(genericSubmitCopy.description.includes("preserved"), true);

  // 3. MaintenancePage SSR output (exact requested wording)
  const maintenanceHtml = renderToStaticMarkup(
    React.createElement(MaintenancePage)
  );
  assert.equal(maintenanceHtml.includes("We&#x27;ll be back shortly."), true);
  assert.equal(
    maintenanceHtml.includes(
      "CoursePilot is undergoing scheduled maintenance to make your experience better."
    ),
    true
  );
  assert.equal(
    maintenanceHtml.includes("Thank you for your patience."),
    true
  );
  assert.equal(maintenanceHtml.includes("COURSEPILOT"), true);
  assert.equal(maintenanceHtml.includes("NIT TRICHY"), true);
  assert.equal(maintenanceHtml.includes("maintenance-robot"), true);
  assert.equal(maintenanceHtml.includes("cp-status-float"), true);

  // 4. ErrorFallback SSR output (exact requested wording + actions)
  const errorHtml = renderToStaticMarkup(React.createElement(ErrorFallback));
  assert.equal(errorHtml.includes("Oops! Something went wrong."), true);
  assert.equal(
    errorHtml.includes(
      "Something unexpected happened while loading CoursePilot."
    ),
    true
  );
  assert.equal(errorHtml.includes("Try Again"), true);
  assert.equal(errorHtml.includes("Go Home"), true);
  assert.equal(errorHtml.includes("Sorry for the inconvenience."), true);
  assert.equal(errorHtml.includes("COURSEPILOT"), true);
  assert.equal(errorHtml.includes("NIT TRICHY"), true);
  assert.equal(errorHtml.includes("error-robot"), true);

  // 5. ErrorBoundary catches state transition without leaking internal details
  assert.deepEqual(ErrorBoundary.getDerivedStateFromError(), {
    hasError: true,
  });

  const boundaryInstance = new ErrorBoundary({
    children: React.createElement("div", null, "Healthy Content"),
  });
  boundaryInstance.state = { hasError: true };
  const caughtMarkup = renderToStaticMarkup(boundaryInstance.render());
  assert.equal(caughtMarkup.includes("Oops! Something went wrong."), true);
  assert.equal(caughtMarkup.includes("Try Again"), true);
  assert.equal(caughtMarkup.includes("Go Home"), true);
  assert.equal(caughtMarkup.includes("Healthy Content"), false);

  // Healthy boundary renders children normally
  const healthyInstance = new ErrorBoundary({
    children: React.createElement("div", null, "Healthy Content"),
  });
  const healthyMarkup = renderToStaticMarkup(healthyInstance.render());
  assert.equal(healthyMarkup.includes("Healthy Content"), true);
  assert.equal(healthyMarkup.includes("Oops! Something went wrong."), false);

  console.log("All maintenance mode, ErrorBoundary, and error state tests passed!");
} finally {
  await server.close();
}
