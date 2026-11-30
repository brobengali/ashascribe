import { Component, ErrorInfo, ReactNode } from "react";
import { RotateCcw, ShieldAlert } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected application error",
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error boundary prevents blank white screens during live sessions
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="stu-canvas flex min-h-screen items-center justify-center p-4">
          <div className="stu-card max-w-md rounded-2xl p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-[#191a23] bg-red-50 text-red-700">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-[#191a23]">
              AshaScribe recovered from an unexpected error
            </h1>
            <p className="mt-2 text-xs text-slate-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="stu-btn-primary mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reload AshaScribe</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
