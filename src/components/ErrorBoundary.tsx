import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: (reset: () => void) => ReactNode;
}

interface State {
  error: Error | null;
}

// Error boundaries must be class components: there is no hook equivalent of
// componentDidCatch / getDerivedStateFromError. Without one, a render error
// anywhere unmounts the whole app and leaves a blank page.
// Note: they catch errors during rendering, not in event handlers or async
// code; those are handled with try/catch and toasts.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // In production this is where an error tracker (e.g. Sentry) gets called.
    console.error('UI crashed', error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(this.reset);
    return (
      <div className="error-screen" role="alert">
        <h2>Something went wrong</h2>
        <p>{this.state.error.message}</p>
        <button onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
