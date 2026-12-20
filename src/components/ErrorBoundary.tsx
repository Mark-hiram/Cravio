import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Something went wrong while loading the page.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error.includes('Quota exceeded')
          ? 'Daily database quota has been reached. Please try again tomorrow.'
          : 'Unable to complete that request right now. Please sign in or try again.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F7] text-[#171614] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E1D8] rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#171614]">
              We ran into an issue
            </h1>
            <p className="mt-3 text-sm text-[#5C5852] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] px-6 py-2.5 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors whitespace-nowrap"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
