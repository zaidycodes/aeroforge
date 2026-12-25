import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  }

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'WebGL context failed to initialize.',
    }
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('AEROFORGE Stage Error:', error, info)
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#07080B] px-6 text-center">
          <div className="studio-glass max-w-md rounded-2xl p-6">
            <div className="font-mono text-[11px] tracking-[0.22em] text-[#FF4D00]">
              STAGE RECOVERY
            </div>
            <h2 className="mt-2 font-display text-lg font-semibold text-zinc-100">
              3D Viewport Unavailable
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-zinc-100 transition hover:bg-white/15"
            >
              Reload Studio
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
