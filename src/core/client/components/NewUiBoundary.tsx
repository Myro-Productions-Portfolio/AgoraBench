import { Component, type ErrorInfo, type ReactNode } from 'react';

const RELOAD_KEY = 'agora.chunk-reload';
const RELOAD_WINDOW_MS = 60_000;
const CHUNK_ERROR = /dynamically imported module|importing a module script|loading chunk|loading css chunk/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === 'ChunkLoadError' || CHUNK_ERROR.test(error.message);
}

function reloadedRecently(): boolean {
  try {
    const at = Number(sessionStorage.getItem(RELOAD_KEY));
    return Number.isFinite(at) && Date.now() - at < RELOAD_WINDOW_MS;
  } catch {
    return true;
  }
}

function reloadOnce(): boolean {
  if (reloadedRecently()) return false;
  try {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

interface Props {
  fallback: ReactNode;
  children: ReactNode;
}

/** Guards the lazy new-UI subtree: a stale chunk reloads once, any other failure shows the legacy UI. */
export class NewUiBoundary extends Component<Props, { failed: boolean; reloading: boolean }> {
  state = { failed: false, reloading: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isChunkLoadError(error) && reloadOnce()) {
      this.setState({ reloading: true });
      return;
    }
    console.error('New UI failed, showing the legacy page', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return this.state.reloading ? null : this.props.fallback;
  }
}
