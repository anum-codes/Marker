import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAF8F3] dark:bg-[#14191D] text-[#1A1916] dark:text-[#F3F5F7]">
          <div className="max-w-md w-full p-6 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329]">
            <h2 className="text-lg font-semibold mb-2">Something went wrong</h2>
            <p className="text-sm text-[#5C5850] dark:text-[#9AA5B1] mb-4 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D]"
            >
              Reload Marker
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
