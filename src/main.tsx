import {Component} from 'react';
import type {ErrorInfo, ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Keep error handling quiet and provide clean recovery UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FBF9F5] p-6 text-[#1C1917]">
          <div className="max-w-md rounded-xl border border-[#E7E2D8] bg-white p-8 text-center shadow-sm">
            <h1 className="font-serif text-2xl font-semibold">Sayfa yüklenirken bir sorun oluştu</h1>
            <p className="mt-2 text-sm text-[#57534E]">
              Lütfen sayfayı yenileyerek tekrar deneyin.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#1E3A5F] px-5 text-xs font-semibold text-white hover:bg-[#162C49]"
            >
              Sayfayı Yenile
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
