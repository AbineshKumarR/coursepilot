
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

import { MAINTENANCE_MODE } from "./config/maintenance";
import ErrorBoundary from "./components/status/ErrorBoundary";
import ErrorFallback from "./components/status/ErrorFallback";
import MaintenancePage from "./components/status/MaintenancePage";

function AppBootstrap() {
  const [AppComponent, setAppComponent] =
    useState<React.ComponentType | null>(null);

  const [bootstrapError, setBootstrapError] =
    useState<Error | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    setBootstrapError(null);

    import("./App")
      .then((mod) => {
        if (active) {
          setAppComponent(() => mod.default);
        }
      })
      .catch((err: unknown) => {
        // TEMPORARY PRODUCTION DEBUGGING
        console.error(
          "[CoursePilot Bootstrap] Full Error:",
          err
        );

        if (err instanceof Error) {
          console.error(
            "[CoursePilot Bootstrap] Error Name:",
            err.name
          );

          console.error(
            "[CoursePilot Bootstrap] Error Message:",
            err.message
          );

          console.error(
            "[CoursePilot Bootstrap] Stack Trace:",
            err.stack
          );
        }

        if (active) {
          setBootstrapError(
            err instanceof Error
              ? err
              : new Error(String(err))
          );
        }
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  if (bootstrapError) {
    return (
      <ErrorFallback
        onRetry={() => {
          setAttempt((prev) => prev + 1);
          window.location.reload();
        }}
        onGoHome={() => window.location.assign("/")}
      />
    );
  }

  if (!AppComponent) {
    return (
      <div
        className="min-h-screen bg-[#05060a]"
        aria-busy="true"
      />
    );
  }

  return <AppComponent />;
}

ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <ErrorBoundary
      onReset={() => window.location.reload()}
    >
      {MAINTENANCE_MODE ? (
        <MaintenancePage />
      ) : (
        <AppBootstrap />
      )}
    </ErrorBoundary>
  </React.StrictMode>
);
