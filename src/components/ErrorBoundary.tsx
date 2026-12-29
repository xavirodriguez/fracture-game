import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getMessages } from '../fracture/i18n';
import { FractureButton } from './ui/FractureUI';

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
      const m = getMessages().errorBoundary;
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0C0F] text-[#F4F3EF] p-6">
          <div className="max-w-md w-full border border-[#2E323C] border-t-2 border-t-[#FF4D6D] bg-[#17191F] p-7 space-y-5 clip-fracture-md">
            <h1 className="font-display text-3xl font-bold tracking-tight">{m.title}</h1>
            <p className="text-sm text-[#9296A1] leading-relaxed">
              {this.state.message || m.fallback}
            </p>
            <FractureButton variant="primary" size="lg" onClick={() => window.location.reload()}>
              {m.reload}
            </FractureButton>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
