import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { AlertTriangleIcon, RefreshIcon } from "./Icons";

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string | undefined;
  fallbackMessage?: string | undefined;
  reloadLabel?: string | undefined;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: "",
    };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected rendering error.",
    };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("Akatsuki Store runtime error:", error, errorInfo);
  }

  private readonly handleReload = (): void => {
    window.location.reload();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.fallbackTitle ?? "Application Error";
    const message =
      this.props.fallbackMessage ??
      "The storefront encountered an unexpected interruption. Reload the page to restore your session.";
    const reloadLabel = this.props.reloadLabel ?? "Reload Storefront";

    return (
      <div className="error-boundary" role="alert" aria-live="assertive">
        <section
          className="error-boundary__card"
          data-surface="light"
          aria-labelledby="error-boundary-heading"
        >
          <div className="error-boundary__header">
            <span className="error-boundary__mark" aria-hidden="true">
              <AlertTriangleIcon size={18} />
            </span>
            <h1 id="error-boundary-heading" className="error-boundary__title">
              {title}
            </h1>
          </div>

          <p className="error-boundary__body">{message}</p>

          {this.state.errorMessage ? (
            <p className="error-boundary__detail ltr-value">
              {this.state.errorMessage}
            </p>
          ) : null}

          <div className="error-boundary__actions">
            <button
              type="button"
              className="error-boundary__reload"
              onClick={this.handleReload}
            >
              <RefreshIcon size={16} />
              <span>{reloadLabel}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }
}
