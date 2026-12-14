import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Произошла непредвиденная ошибка.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `Ошибка доступа к базе данных (${parsed.operationType || 'read'} ${parsed.path || ''}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] px-4">
          <div className="max-w-lg w-full border border-[#E0C2BE] bg-white p-8 text-center space-y-4">
            <h1 className="font-display text-3xl font-semibold text-[#231B15]">
              Не удалось отобразить страницу
            </h1>
            <p className="text-sm text-[#5A4B3E] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-[#231B15] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#4A3525]"
            >
              Обновить страницу
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
