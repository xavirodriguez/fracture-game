import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('FRACTURE UI ErrorBoundary:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#141619] text-[#eaecef] p-6">
          <div className="max-w-md w-full border border-[#2e333c] bg-[#1c1f24] p-6 space-y-4">
            <h1 className="font-display text-3xl font-semibold tracking-tight">Error al cargar la sesión</h1>
            <p className="text-sm text-[#a7b0bd] leading-relaxed">
              {this.state.message || 'Se produjo un fallo inesperado en la interfaz.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#22d3ee] text-[#111317] text-sm font-semibold hover:bg-[#67e8f9] transition-colors cursor-pointer whitespace-nowrap"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
