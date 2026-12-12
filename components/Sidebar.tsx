import React from 'react';
import { BudgetSummary, formatEUR } from '../utils/calculations';
import type { CloudState } from './AccountModal';

export type BudgetView = 'topsheet' | 'settings' | 'actuals' | 'mic' | 'report' | 'archive';

interface SidebarProps {
  view: BudgetView;
  summary: BudgetSummary;
  isOpen: boolean;
  onNavigate: (view: BudgetView) => void;
  onArchiveBudget: () => void;
  onResetBudget: () => void;
  onSaveTemplate: () => void;
  onBackToSuite: () => void;
  cloud: CloudState;
  onOpenAccount: () => void;
  onClose: () => void;
}

const Icon: React.FC<{ d: string }> = ({ d }) => (
  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={d} />
  </svg>
);

const NAV: { key: BudgetView; label: string; d: string }[] = [
  { key: 'topsheet', label: 'Top sheet', d: 'M4 6h16M4 10h16M4 14h10M4 18h7' },
  { key: 'settings', label: 'Globali e oneri', d: 'M12 6V4m0 16v-2m6-6h2M4 12h2m10.95 4.95l1.41 1.41M5.64 5.64l1.41 1.41m0 9.9l-1.41 1.41M18.36 5.64l-1.41 1.41M12 15a3 3 0 100-6 3 3 0 000 6z' },
  { key: 'actuals', label: 'Consuntivo', d: 'M9 14l2 2 4-4M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2z' },
  { key: 'mic', label: 'Preventivo MiC', d: 'M3 10l9-6 9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 20h18' },
  { key: 'report', label: 'Report e PDF', d: 'M9 17v-6m3 6V7m3 10v-3M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z' },
  { key: 'archive', label: 'Archivio versioni', d: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4' },
];

const Sidebar: React.FC<SidebarProps> = ({ view, summary, isOpen, onNavigate, onArchiveBudget, onResetBudget, onSaveTemplate, onBackToSuite, cloud, onOpenAccount, onClose }) => {
  const net = summary.net || 1;
  const go = (v: BudgetView) => { onNavigate(v); onClose(); };

  return (
    <>
      <div className={`fixed inset-0 bg-slate-900/40 z-40 lg:hidden transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={onClose} />

      <aside className={`tutorial-budget-sidebar fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col
        transform transition-transform duration-200 lg:relative lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-16 px-4 flex items-center gap-3 border-b border-slate-200 shrink-0">
          <button onClick={onBackToSuite} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" aria-label="Torna alla suite" title="Torna alla suite">
            <Icon d="M15 19l-7-7 7-7" />
          </button>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight">SmartSet</div>
            <div className="text-[11px] text-slate-400">Plan Budget Pro</div>
          </div>
        </div>

        {/* Striscia sezioni: la forma del budget a colpo d'occhio */}
        <div className="px-4 pt-5">
          <div className="flex h-2 rounded-full overflow-hidden bg-slate-100">
            {summary.sections.map(s => s.total > 0 && (
              <div key={s.key} style={{ width: `${(s.total / net) * 100}%`, background: s.color }} title={`${s.label}: ${formatEUR(s.total, 0)}`} />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5">
            {summary.sections.map(s => (
              <li key={s.key} className="flex items-center gap-2 text-xs">
                <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: s.color }} />
                <span className="text-slate-600 flex-1 truncate">{s.label}</span>
                <span className="font-mono tabular-nums text-slate-500">{summary.net ? Math.round((s.total / net) * 100) : 0}%</span>
              </li>
            ))}
          </ul>
        </div>

        <nav className="px-2 pt-6 space-y-0.5">
          {NAV.map(n => (
            <button key={n.key} onClick={() => go(n.key)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${view === n.key ? 'bg-slate-100 text-slate-900 font-semibold' : 'text-slate-600 hover:bg-slate-50'}`}>
              <Icon d={n.d} />{n.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto p-3 border-t border-slate-200 space-y-0.5">
          <button onClick={() => { onOpenAccount(); onClose(); }}
            className="w-full flex items-center gap-3 px-3 py-2 mb-1 rounded-lg text-sm text-left hover:bg-slate-50">
            <span className={`w-2 h-2 rounded-full shrink-0 ${!cloud.email ? 'bg-slate-300' : cloud.status === 'error' ? 'bg-red-500' : cloud.status === 'syncing' ? 'bg-amber-400' : 'bg-emerald-500'}`} />
            <span className="min-w-0">
              <span className="block truncate font-medium text-slate-700">{cloud.email || 'Salva online'}</span>
              <span className="block text-[11px] text-slate-400">{!cloud.email ? 'Ora solo su questo dispositivo' : cloud.status === 'error' ? 'Errore di salvataggio' : cloud.status === 'syncing' ? 'Salvataggio…' : 'Salvato online'}</span>
            </span>
          </button>
          <button onClick={() => { onArchiveBudget(); onClose(); }} className="tutorial-budget-save w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50">
            <Icon d="M5 5a2 2 0 012-2h7l5 5v11a2 2 0 01-2 2H7a2 2 0 01-2-2V5zm4 0v4h6" />Salva versione
          </button>
          <button onClick={() => { onSaveTemplate(); onClose(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50">
            <Icon d="M4 5h16v4H4zM4 13h7v6H4zM15 13h5v6h-5z" />Salva come modello
          </button>
          <button onClick={() => { onResetBudget(); onClose(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50">
            <Icon d="M12 4v16m8-8H4" />Nuovo budget
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
