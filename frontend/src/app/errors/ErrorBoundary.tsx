import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { ServerErrorPage } from "./ServerErrorPage";

export interface ErrorBoundaryFallbackProps {
  error: Error;
  /** Clears the error and renders the children again. */
  reset: () => void;
}

export interface ErrorBoundaryProps {
  children: ReactNode;
  /** What to show after an error. Default: the "Something went wrong" page with a "Try again" button. */
  fallback?: (props: ErrorBoundaryFallbackProps) => ReactNode;
  /** Called after an error was caught (for example to send it to a logging service later). */
  onError?: (error: Error, info: ErrorInfo) => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches errors thrown while React renders the components below it (including a page whose lazy
 * chunk failed to load) and shows a recovery page instead of a blank screen.
 *
 * It does NOT catch errors in event handlers, in `setTimeout`, or in `fetch`/`async` code:
 * handle those where they happen (for example with a toast). In the shell it wraps each page and
 * is reset when the address changes, so the menu stays usable.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[Nadeena] Unexpected rendering error:", error, info.componentStack);
    this.props.onError?.(error, info);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (this.props.fallback) return this.props.fallback({ error, reset: this.reset });
    return <ServerErrorPage error={error} onRetry={this.reset} />;
  }
}
