import { Component } from 'react';

// Last line of defence: a render crash shows a recovery screen instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  componentDidCatch(error, info) { console.error('UI crashed:', error, info?.componentStack); }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="flex h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="max-w-sm rounded-2xl bg-white p-8 text-center shadow-xl dark:bg-slate-900">
          <h1 className="text-xl font-bold">Something went wrong</h1>
          <p className="mt-2 text-sm text-slate-500">The app hit an unexpected error. Your messages are safe on the server.</p>
          <button type="button" onClick={() => { window.location.href = '/'; }} className="mt-6 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700">Reload the app</button>
        </div>
      </div>
    );
  }
}
