import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';

// The setup file is shared with the node-environment integration suite, so browser-only code is guarded.
if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react');
  afterEach(() => { cleanup(); localStorage.clear(); });

  // jsdom gaps
  window.matchMedia = window.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  globalThis.ResizeObserver = globalThis.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };
  window.HTMLElement.prototype.scrollTo = window.HTMLElement.prototype.scrollTo || function scrollTo() {};
  if (!URL.createObjectURL) { URL.createObjectURL = vi.fn(() => 'blob:mock'); URL.revokeObjectURL = vi.fn(); }
}
