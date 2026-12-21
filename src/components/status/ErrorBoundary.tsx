import { Component, type ErrorInfo, type ReactNode } from "react";
import ErrorFallback from "./ErrorFallback";

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (helpers: {
    resetErrorBoundary: () => void;
    goHome: () => void;
  }) => ReactNode;
  onReset?: () => void;
  onGoHome?: () => void;
  /** Optional key; when this value changes while errored, the boundary resets cleanly. */
  resetKey?: string | number;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Reusable React Error Boundary that prevents blank screens on unexpected
 * rendering errors and never leaks stack traces or internal details to users.
 */
export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (import.meta.env?.DEV) {
      console.error("[CoursePilot ErrorBoundary]", error, errorInfo);
    } else {
      console.error(
        "[CoursePilot ErrorBoundary]",
        error instanceof Error ? error.name : "UnexpectedError"
      );
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (
      this.state.hasError &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false });
    }
  }

  resetErrorBoundary = () => {
    this.props.onReset?.();
    this.setState({ hasError: false });
  };

  goHome = () => {
    if (this.props.onGoHome) {
      this.props.onGoHome();
      this.setState({ hasError: false });
      return;
    }
    this.setState({ hasError: false });
    if (typeof window !== "undefined") {
      window.location.assign("/");
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback({
          resetErrorBoundary: this.resetErrorBoundary,
          goHome: this.goHome,
        });
      }

      return (
        <ErrorFallback
          onRetry={this.resetErrorBoundary}
          onGoHome={this.goHome}
        />
      );
    }

    return this.props.children;
  }
}
