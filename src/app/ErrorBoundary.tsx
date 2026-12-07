import { Component } from 'react';
import type { ReactNode, ErrorInfo } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  componentName?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by ErrorBoundary:', error, errorInfo);
    this.setState({
      error,
      errorInfo,
    });
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      // Use custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback UI
      return (
        <div className="flex flex-col items-start justify-center h-full min-h-[200px] p-6 border-y border-down">
          <div className="text-down font-bold mb-1">
            {this.props.componentName ? `${this.props.componentName} failed to load` : 'Something went wrong'}
          </div>
          <div className="text-fg-3 mb-4 max-w-md">
            {this.state.error?.message || 'An unexpected error occurred'}
          </div>
          <button
            onClick={this.handleReset}
            className="h-[30px] px-3.5 border border-rule-2 text-fg hover:border-fg-3"
          >
            Try again
          </button>
          {import.meta.env.MODE === 'development' && this.state.errorInfo && (
            <details className="mt-4 text-fg-3 max-w-xl">
              <summary className="cursor-pointer hover:text-fg">Stack trace</summary>
              <pre className="mt-2 p-2 bg-raise overflow-auto max-h-40 text-[11px]">
                {this.state.errorInfo.componentStack}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
