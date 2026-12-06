import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { applyTheme, useUiStore } from './store/uiStore';
import './index.css';

// Follow the OS theme live while the user's choice is "system".
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (useUiStore.getState().theme === 'system') applyTheme('system');
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>
);
