

import React, { ErrorInfo, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { SettingsProvider } from './contexts/SettingsContext';
import { TutorialProvider } from './contexts/TutorialContext';
import { downloadText, exportBackup } from './utils/storage';

// Dopo una pubblicazione i file della versione vecchia non esistono più: ricarica, ma una volta sola.
window.addEventListener('vite:preloadError', e => {
  const last = Number(sessionStorage.getItem('chunkReload') || 0);
  if (Date.now() - last < 30_000) return;
  sessionStorage.setItem('chunkReload', String(Date.now()));
  e.preventDefault();
  window.location.reload();
});

class ErrorBoundary extends React.Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) { return { error }; }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Errore di rendering:', error, info); }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6" role="alert">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Qualcosa si è rotto</h1>
          <p className="mt-2 text-sm text-slate-600">I tuoi budget sono ancora in questo browser. Ricarica la pagina; se l’errore torna, scarica prima un backup.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-slate-900">Ricarica</button>
            <button onClick={() => downloadText(exportBackup(), 'backup-plan-budget-pro.json')} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 border border-slate-200">Scarica backup</button>
          </div>
          <details className="mt-5 text-xs text-slate-500">
            <summary className="cursor-pointer">Dettaglio tecnico</summary>
            <code className="mt-2 block whitespace-pre-wrap break-words">{this.state.error.message}</code>
          </details>
        </div>
      </div>
    );
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <SettingsProvider>
          <TutorialProvider>
            <App />
          </TutorialProvider>
        </SettingsProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}
