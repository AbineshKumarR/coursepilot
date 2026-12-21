import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

import { MAINTENANCE_MODE } from "./config/maintenance";
import ErrorBoundary from "./components/status/ErrorBoundary";
import ErrorFallback from "./components/status/ErrorFallback";
import MaintenancePage from "./components/status/MaintenancePage";

/**
 * Loads `App` dynamically only when maintenance mode is disabled so that:
 * 1. Maintenance mode never imports `supabase.ts` or fires unnecessary requests.
 * 2. Module-level initialization errors (e.g., missing env vars) are caught by
 *    the top-level ErrorBoundary instead of rendering a blank screen.
 */
function AppBootstrap() {
  const [AppComponent, setAppComponent] = useState<React.ComponentType | null>(
    null
  );
  const [bootstrapError, setBootstrapError] = useState<Error | null>(null);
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
      .catch((err) => {
        if (import.meta.env?.DEV) {
          console.error("[CoursePilot Bootstrap]", err);
        } else {
          console.error(
            "[CoursePilot Bootstrap]",
            err instanceof Error ? err.name : "LoadError"
          );
        }
        if (active) {
          setBootstrapError(
            err instanceof Error ? err : new Error("Failed to load app")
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
    return <div className="min-h-screen bg-[#05060a]" aria-busy="true" />;
  }

  return <AppComponent />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary onReset={() => window.location.reload()}>
      {MAINTENANCE_MODE ? <MaintenancePage /> : <AppBootstrap />}
    </ErrorBoundary>
  </React.StrictMode>
);
