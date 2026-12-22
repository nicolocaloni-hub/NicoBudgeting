import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Category, Account, BudgetLine, GlobalVar, Fringe, UnitType } from '../types';
import { BudgetSummary, tryEvaluate, isFormula, formatEUR, sectionColor, SECTIONS, sectionOf } from '../utils/calculations';

export type NavState =
  | { type: 'root' }
  | { type: 'category'; catId: string }
  | { type: 'account'; catId: string; accId: string };

interface BudgetTableProps {
  categories: Category[];
  summary: BudgetSummary;
  globals: GlobalVar[];
  fringes: Fringe[];
  nav: NavState;
  onNavigate: (nav: NavState) => void;
  onUpdateLine: (catId: string, accId: string, lineId: string, field: keyof BudgetLine, value: string | number | string[]) => void;
  onAddLine: (catId: string, accId: string, afterId?: string) => string;
  onDuplicateLine: (catId: string, accId: string, lineId: string) => void;
  onDeleteLine: (catId: string, accId: string, lineId: string) => void;
  onAddAccount: (catId: string) => string;
  onAddCategory: () => void;
  onImport: () => void;
  onUpdateCategory: (catId: string, patch: Partial<Category>) => void;
  onUpdateAccount: (catId: string, accId: string, patch: Partial<Account>) => void;
  onDeleteAccount: (catId: string, accId: string) => void;
  onDeleteCategory: (catId: string) => void;
  onOpenSettings: () => void;
}

const UNITS: { value: UnitType | ''; label: string }[] = [
  { value: 'D', label: 'Giorni' }, { value: 'W', label: 'Sett.' }, { value: 'H', label: 'Ore' }, { value: 'FLAT', label: 'Forfait' }, { value: '', label: '—' },
];

const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
const money = (n: number) => formatEUR(n, 0);

const Chevron = () => (
  <svg className="w-4 h-4 text-slate-300 group-hover:text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
);
const Trash = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
);

const BudgetTable: React.FC<BudgetTableProps> = (props) => {
  const { categories, nav, onNavigate } = props;
  const category = nav.type !== 'root' ? categories.find(c => c.id === nav.catId) : undefined;
  const account = nav.type === 'account' && category ? category.accounts.find(a => a.id === nav.accId) : undefined;

  // Navigazione verso un elemento eliminato: torna su
  useEffect(() => {
    if (nav.type !== 'root' && !category) onNavigate({ type: 'root' });
    else if (nav.type === 'account' && category && !account) onNavigate({ type: 'category', catId: category.id });
  }, [nav, category, account, onNavigate]);

  return (
    <div className="max-w-6xl mx-auto px-3 md:px-6 py-4 md:py-6">
      <nav aria-label="Percorso" className="flex items-center gap-1.5 text-sm mb-4 min-w-0">
        <button onClick={() => onNavigate({ type: 'root' })} className={`shrink-0 ${nav.type === 'root' ? 'font-semibold text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}>Top sheet</button>
        {category && <>
          <span className="text-slate-300">/</span>
          <button onClick={() => onNavigate({ type: 'category', catId: category.id })}
            className={`flex items-center gap-1.5 min-w-0 ${nav.type === 'category' ? 'font-semibold text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}>
            <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: sectionColor(category.code) }} />
            <span className="font-mono text-xs">{category.code}</span><span className="truncate">{category.name}</span>
          </button>
        </>}
        {account && <>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-900 truncate"><span className="font-mono text-xs mr-1.5">{account.code}</span>{account.name}</span>
        </>}
      </nav>

      {nav.type === 'root' && <TopSheet {...props} />}
      {nav.type === 'category' && category && <CategoryView {...props} category={category} />}
      {nav.type === 'account' && category && account && <AccountSheet {...props} category={category} account={account} />}
    </div>
  );
};

/* ───────────────────────── TOP SHEET ───────────────────────── */

const TopSheet: React.FC<BudgetTableProps> = ({ categories, summary, onNavigate, onAddCategory, onImport, onOpenSettings }) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visible = useMemo(() => !q ? categories : categories.filter(c =>
    c.name.toLowerCase().includes(q) || c.code.includes(q) ||
    c.accounts.some(a => a.name.toLowerCase().includes(q) || a.code.includes(q) || a.lines.some(l => l.description.toLowerCase().includes(q)))
  ), [categories, q]);
  const markupTotal = summary.markups.reduce((t, m) => t + m.amount, 0);

  return (
    <div className="space-y-5">
      {/* Indicatori */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-xl overflow-hidden border border-slate-200">
        <Kpi label="Costi diretti" value={money(summary.net - summary.fringes)} />
        <Kpi label="Oneri sociali" value={money(summary.fringes)} hint={summary.net ? `${pct(summary.fringes, summary.net - summary.fringes).toFixed(1)}% sui diretti` : undefined} />
        <Kpi label="Maggiorazioni" value={money(markupTotal)} hint={summary.markups.map(m => m.name).join(' · ') || 'nessuna'} onClick={onOpenSettings} />
        <Kpi label={summary.available !== null ? `Totale su ${money(summary.available)}` : 'Totale generale'} value={money(summary.grandTotal)} strong
          hint={summary.variance === null ? 'imposta il budget disponibile' : summary.variance < 0 ? `sforamento ${money(-summary.variance)}` : `margine ${money(summary.variance)}`}
          tone={summary.variance === null ? undefined : summary.variance < 0 ? 'bad' : 'good'} onClick={summary.available === null ? onOpenSettings : undefined} />
      </div>

      {/* Strip: proporzione delle sezioni */}
      <div>
        <div className="flex h-3 rounded-md overflow-hidden bg-slate-200/70">
          {summary.sections.map(s => s.total > 0 && <div key={s.key} style={{ width: `${pct(s.total, summary.net)}%`, background: s.color }} />)}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
          {summary.sections.map(s => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm" style={{ background: s.color }} />{s.label}
              <span className="font-mono tabular-nums text-slate-700">{money(s.total)}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" /></svg>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cerca codice, conto o voce…" aria-label="Cerca"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-500/30" />
        </div>
        <button onClick={onImport} className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium hover:bg-slate-50 shrink-0" title="Importa da Excel o CSV">Importa</button>
        <button onClick={onAddCategory} className="tutorial-budget-add-category h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-700 shrink-0">+ Categoria</button>
      </div>

      {/* Tabella top sheet */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="hidden md:grid grid-cols-[72px_1fr_90px_160px_130px] gap-3 px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-400 border-b border-slate-200">
          <span>Codice</span><span>Categoria</span><span className="text-right">Conti</span><span>Peso</span><span className="text-right">Totale</span>
        </div>
        {SECTIONS.map(sec => {
          const rows = visible.filter(c => sectionOf(c.code) === sec.key);
          const secTotal = summary.sections.find(s => s.key === sec.key)!.total;
          if (!rows.length) return null;
          return (
            <section key={sec.key}>
              <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 border-b border-slate-200">
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded text-white" style={{ background: sec.color }}>{sec.short}</span>
                <span className="text-sm font-semibold text-slate-700">{sec.label}</span>
                <span className="ml-auto font-mono tabular-nums text-sm font-semibold text-slate-700">{money(secTotal)}</span>
              </div>
              {rows.map(cat => (
                <button key={cat.id} onClick={() => onNavigate({ type: 'category', catId: cat.id })}
                  className="group relative w-full grid grid-cols-[56px_1fr_auto] md:grid-cols-[72px_1fr_90px_160px_130px] gap-3 items-center px-4 py-2.5 text-left border-b border-slate-100 last:border-b-0 hover:bg-indigo-50/40 focus:outline-none focus-visible:bg-indigo-50">
                  <span className="absolute left-0 top-0 bottom-0 w-1" style={{ background: sec.color, opacity: cat.total > 0 ? 1 : 0.3 }} />
                  <span className="font-mono text-xs text-slate-500">{cat.code}</span>
                  <span className={`text-sm truncate ${cat.total > 0 ? 'font-medium text-slate-900' : 'text-slate-400'}`}>{cat.name}</span>
                  <span className="hidden md:block text-right text-xs text-slate-400">{cat.accounts.length}</span>
                  <span className="hidden md:flex items-center gap-2">
                    <span className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${pct(cat.total, summary.net)}%`, background: sec.color }} /></span>
                    <span className="w-10 text-right font-mono tabular-nums text-[11px] text-slate-400">{pct(cat.total, summary.net).toFixed(1)}%</span>
                  </span>
                  <span className="flex items-center justify-end gap-1">
                    <span className={`font-mono tabular-nums text-sm ${cat.total > 0 ? 'text-slate-900' : 'text-slate-300'}`}>{money(cat.total)}</span>
                    <span className="md:hidden"><Chevron /></span>
                  </span>
                </button>
              ))}
            </section>
          );
        })}
        {!visible.length && <p className="px-4 py-10 text-center text-sm text-slate-400">Nessun risultato per “{query}”.</p>}

        {/* Chiusura stile top sheet */}
        <div className="border-t-2 border-slate-900 bg-white">
          <SumRow label="Totale costi (oneri inclusi)" value={summary.net} />
          {summary.markups.map(m => <SumRow key={m.id} label={`${m.name} · ${(m.rate * 100).toLocaleString('it-IT')}%`} value={m.amount} muted />)}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
            <span className="text-sm font-semibold">Totale generale</span>
            <span className="font-mono tabular-nums text-lg font-semibold">{formatEUR(summary.grandTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const Kpi: React.FC<{ label: string; value: string; hint?: string; strong?: boolean; tone?: 'good' | 'bad'; onClick?: () => void }> = ({ label, value, hint, strong, tone, onClick }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`bg-white p-3 md:p-4 text-left ${onClick ? 'hover:bg-slate-50' : ''}`}>
      <div className="text-[11px] font-medium text-slate-500 truncate">{label}</div>
      <div className={`mt-1 font-mono tabular-nums ${strong ? 'text-xl md:text-2xl font-semibold' : 'text-lg md:text-xl'} text-slate-900`}>{value}</div>
      {hint && <div className={`mt-0.5 text-[11px] truncate ${tone === 'bad' ? 'text-red-600 font-medium' : tone === 'good' ? 'text-emerald-600 font-medium' : 'text-slate-400'}`}>{hint}</div>}
    </Tag>
  );
};

const SumRow: React.FC<{ label: string; value: number; muted?: boolean }> = ({ label, value, muted }) => (
  <div className={`flex items-center justify-between px-4 py-2 border-b border-slate-100 ${muted ? 'text-slate-500' : 'text-slate-900 font-medium'}`}>
    <span className="text-sm">{label}</span>
    <span className="font-mono tabular-nums text-sm">{formatEUR(value)}</span>
  </div>
);

/* ───────────────────────── CATEGORIA ───────────────────────── */

const CategoryView: React.FC<BudgetTableProps & { category: Category }> = ({ category, summary, onNavigate, onAddAccount, onUpdateCategory, onUpdateAccount, onDeleteAccount, onDeleteCategory }) => {
  const color = sectionColor(category.code);
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 relative overflow-hidden">
        <span className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: color }} />
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-slate-400">Categoria {category.code} · {SECTIONS.find(s => s.key === sectionOf(category.code))!.label}</div>
            <input value={category.name} onChange={e => onUpdateCategory(category.id, { name: e.target.value.toUpperCase() })} aria-label="Nome categoria"
              className="w-full bg-transparent text-xl font-bold tracking-tight outline-none rounded focus:bg-slate-50 -ml-1 px-1" />
          </div>
          <div className="text-right">
            <div className="text-[11px] font-medium text-slate-400">{pct(category.total, summary.net).toFixed(1)}% del budget</div>
            <div className="font-mono tabular-nums text-2xl font-semibold">{formatEUR(category.total)}</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-[64px_1fr_auto_32px] md:grid-cols-[80px_1fr_70px_150px_32px] gap-3 px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-400 border-b border-slate-200">
          <span>Conto</span><span>Descrizione</span><span className="hidden md:block text-right">Voci</span><span className="text-right">Totale</span><span />
        </div>
        {category.accounts.map(acc => (
          <div key={acc.id} className="group grid grid-cols-[64px_1fr_auto_32px] md:grid-cols-[80px_1fr_70px_150px_32px] gap-3 items-center px-4 py-1.5 border-b border-slate-100 hover:bg-slate-50/60">
            <input value={acc.code} onChange={e => onUpdateAccount(category.id, acc.id, { code: e.target.value.replace(/\D/g, '') })} aria-label="Codice conto"
              className="w-full bg-transparent font-mono text-xs text-slate-500 outline-none rounded px-1 py-1 focus:bg-white focus:ring-1 focus:ring-indigo-400" />
            <input value={acc.name} onChange={e => onUpdateAccount(category.id, acc.id, { name: e.target.value })} aria-label="Nome conto"
              className="w-full bg-transparent text-sm font-medium outline-none rounded px-1 py-1 focus:bg-white focus:ring-1 focus:ring-indigo-400" />
            <span className="hidden md:block text-right text-xs text-slate-400">{acc.lines.length}</span>
            <button onClick={() => onNavigate({ type: 'account', catId: category.id, accId: acc.id })}
              className="flex items-center justify-end gap-1 py-1 font-mono tabular-nums text-sm text-slate-900 hover:text-indigo-600" title="Apri il dettaglio">
              {formatEUR(acc.total)}<Chevron />
            </button>
            <button onClick={() => confirm(`Eliminare il conto "${acc.name}" e tutte le sue voci?`) && onDeleteAccount(category.id, acc.id)}
              className="p-1 rounded text-slate-300 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100" aria-label={`Elimina conto ${acc.name}`}><Trash /></button>
          </div>
        ))}
        <button onClick={() => { const id = onAddAccount(category.id); onNavigate({ type: 'account', catId: category.id, accId: id }); }}
          className="w-full px-4 py-3 text-left text-sm text-indigo-600 font-medium hover:bg-indigo-50/50">+ Nuovo conto</button>
      </div>

      <Notes value={category.notes} onChange={notes => onUpdateCategory(category.id, { notes })} label="Note di categoria" />

      <button onClick={() => confirm(`Eliminare la categoria "${category.name}" con tutti i conti?`) && onDeleteCategory(category.id)}
        className="text-sm text-slate-400 hover:text-red-600">Elimina categoria</button>
    </div>
  );
};

const Notes: React.FC<{ value?: string; onChange: (v: string) => void; label: string }> = ({ value, onChange, label }) => (
  <label className="block">
    <span className="text-[11px] font-medium text-slate-500">{label}</span>
    <textarea value={value || ''} onChange={e => onChange(e.target.value)} rows={3} placeholder="Ipotesi, preventivi, accordi…"
      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30" />
  </label>
);

/* ───────────────────────── FOGLIO CONTO ───────────────────────── */

type Field = 'description' | 'amount' | 'multiplierX' | 'rate';

const AccountSheet: React.FC<BudgetTableProps & { category: Category; account: Account }> = ({
  category, account, globals, fringes, onUpdateLine, onAddLine, onDuplicateLine, onDeleteLine, onUpdateAccount, onOpenSettings,
}) => {
  const tableRef = useRef<HTMLDivElement>(null);
  // cella da attivare quando la riga appena creata compare nel DOM
  const pendingFocus = useRef<{ lineId: string; field: Field } | null>(null);
  const [fringeMenu, setFringeMenu] = useState<string | null>(null);
  const color = sectionColor(category.code);
  const set = (lineId: string, field: keyof BudgetLine, v: string | string[]) => onUpdateLine(category.id, account.id, lineId, field, v);

  const focusCell = (lineId: string, field: Field) => {
    const el = Array.from(tableRef.current?.querySelectorAll<HTMLInputElement>(`[data-cell="${lineId}:${field}"]`) || []).find(x => x.offsetParent !== null);
    if (el) { el.focus(); el.select(); return true; }
    return false;
  };
  const focusOrQueue = (lineId: string, field: Field) => { if (!focusCell(lineId, field)) pendingFocus.current = { lineId, field }; };
  useEffect(() => {
    const p = pendingFocus.current;
    if (p && focusCell(p.lineId, p.field)) pendingFocus.current = null;
  }, [account.lines]);

  // Invio = riga sotto (come un foglio di calcolo); sull'ultima riga ne crea una nuova
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>, idx: number, field: Field) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const target = e.shiftKey ? account.lines[idx - 1] : account.lines[idx + 1];
    if (target) focusCell(target.id, field);
    else if (!e.shiftKey) focusOrQueue(onAddLine(category.id, account.id), 'description');
  };

  const direct = account.lines.reduce((t, l) => t + (l.total - (l.fringeTotal || 0)), 0);
  const fr = account.total - direct;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-slate-400">Conto {account.code}</div>
          <input value={account.name} onChange={e => onUpdateAccount(category.id, account.id, { name: e.target.value })} aria-label="Nome conto"
            className="w-full bg-transparent text-xl font-bold tracking-tight outline-none rounded focus:bg-white -ml-1 px-1" />
        </div>
        <div className="text-right">
          <div className="text-[11px] font-medium text-slate-400">Totale conto</div>
          <div className="font-mono tabular-nums text-2xl font-semibold">{formatEUR(account.total)}</div>
        </div>
      </div>

      <div ref={tableRef}>
      <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-x-auto relative">
        <span className="absolute left-0 top-0 bottom-0 w-1 z-20" style={{ background: color }} />
        <table className="w-full min-w-[780px] text-sm border-collapse">
          <colgroup>
            <col className="w-8" /><col /><col className="w-24" /><col className="w-24" /><col className="w-20" /><col className="w-28" /><col className="w-24" /><col className="w-36" /><col className="w-16" />
          </colgroup>
          <thead>
            <tr className="text-[11px] font-medium uppercase tracking-wide text-slate-400 border-b border-slate-200">
              <th className="py-2" /><th className="py-2 px-2 text-left sticky left-0 bg-white z-10">Descrizione</th>
              <th className="py-2 px-2 text-right">Q.tà</th><th className="py-2 px-2 text-left">Unità</th><th className="py-2 px-2 text-right">×</th>
              <th className="py-2 px-2 text-right">Tariffa €</th><th className="py-2 px-2 text-left">Oneri</th><th className="py-2 px-2 text-right">Totale</th><th />
            </tr>
          </thead>
          <tbody>
            {account.lines.map((line, idx) => {
              const applied = fringes.filter(f => line.fringeIds.includes(f.id));
              return (
                <tr key={line.id} className="group border-b border-slate-100 align-top hover:bg-slate-50/50">
                  <td className="pt-2.5 text-center font-mono text-[11px] text-slate-300">{idx + 1}</td>
                  <td className="px-1 py-1 sticky left-0 bg-white group-hover:bg-slate-50 z-10 min-w-[180px]">
                    <input data-cell={`${line.id}:description`} value={line.description} placeholder="Descrizione voce" onKeyDown={e => onKey(e, idx, 'description')}
                      onChange={e => set(line.id, 'description', e.target.value)} className={cellCls + ' text-left'} aria-label="Descrizione" />
                  </td>
                  <NumCell line={line} field="amount" idx={idx} globals={globals} onKey={onKey} set={set} />
                  <td className="px-1 py-1">
                    <select value={line.unit || ''} onChange={e => set(line.id, 'unit', e.target.value)} aria-label="Unità"
                      className="w-full h-8 rounded-md bg-transparent px-1.5 text-sm text-slate-600 outline-none hover:bg-slate-100 focus:ring-1 focus:ring-indigo-400">
                      {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                    </select>
                  </td>
                  <NumCell line={line} field="multiplierX" idx={idx} globals={globals} onKey={onKey} set={set} />
                  <NumCell line={line} field="rate" idx={idx} globals={globals} onKey={onKey} set={set} />
                  <td className="px-1 py-1 relative">
                    <button onClick={() => setFringeMenu(fringeMenu === line.id ? null : line.id)}
                      className={`h-8 w-full rounded-md px-2 text-left text-xs truncate ${applied.length ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-400 hover:bg-slate-100'}`}>
                      {applied.length ? applied.map(f => `${(f.rate * 100).toLocaleString('it-IT')}%`).join(' + ') : 'nessuno'}
                    </button>
                    {fringeMenu === line.id && (
                      <FringeMenu fringes={fringes} selected={line.fringeIds} onClose={() => setFringeMenu(null)} onManage={onOpenSettings}
                        onToggle={id => set(line.id, 'fringeIds', line.fringeIds.includes(id) ? line.fringeIds.filter(x => x !== id) : [...line.fringeIds, id])} />
                    )}
                  </td>
                  <td className="px-2 py-1 text-right">
                    <div className="h-8 leading-8 font-mono tabular-nums font-medium text-slate-900">{formatEUR(line.total)}</div>
                    {!!line.fringeTotal && <div className="-mt-1 text-[11px] font-mono tabular-nums text-indigo-500">oneri {formatEUR(line.fringeTotal)}</div>}
                  </td>
                  <td className="py-1 pr-1">
                    <div className="flex justify-end md:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                      <button onClick={() => onDuplicateLine(category.id, account.id, line.id)} className="p-1.5 rounded text-slate-400 hover:text-slate-700" title="Duplica" aria-label="Duplica riga">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 8h11v11H8zM5 16V5h11" /></svg>
                      </button>
                      <button onClick={() => onDeleteLine(category.id, account.id, line.id)} className="p-1.5 rounded text-slate-400 hover:text-red-600" title="Elimina" aria-label="Elimina riga"><Trash /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={9} className="p-0">
                <button onClick={() => focusOrQueue(onAddLine(category.id, account.id), 'description')}
                  className="w-full px-4 py-2.5 text-left text-sm text-indigo-600 font-medium hover:bg-indigo-50/50">+ Nuova voce <span className="text-slate-400 font-normal">(o Invio sull’ultima riga)</span></button>
              </td>
            </tr>
            <tr className="border-t border-slate-200 text-slate-500"><td colSpan={7} className="px-4 py-1.5 text-right text-xs">Costi diretti</td><td className="px-2 text-right font-mono tabular-nums text-xs">{formatEUR(direct)}</td><td /></tr>
            <tr className="text-slate-500"><td colSpan={7} className="px-4 py-1.5 text-right text-xs">Oneri</td><td className="px-2 text-right font-mono tabular-nums text-xs">{formatEUR(fr)}</td><td /></tr>
            <tr className="border-t border-slate-200 font-semibold"><td colSpan={7} className="px-4 py-2.5 text-right text-sm">Totale conto {account.code}</td><td className="px-2 text-right font-mono tabular-nums">{formatEUR(account.total)}</td><td /></tr>
          </tfoot>
        </table>
      </div>

      {/* sotto md: una scheda per voce al posto della tabella da 780px */}
      <div className="md:hidden space-y-2">
        {account.lines.map((line, idx) => {
          const applied = fringes.filter(f => line.fringeIds.includes(f.id));
          return (
            <div key={line.id} className="bg-white rounded-xl border border-slate-200 p-3 relative">
              <div className="flex items-start gap-2">
                <span className="pt-2 w-6 shrink-0 flex items-center gap-1 font-mono text-[11px] text-slate-400"><span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} aria-hidden="true" />{idx + 1}</span>
                <input data-cell={`${line.id}:description`} value={line.description} placeholder="Descrizione voce" onKeyDown={e => onKey(e, idx, 'description')}
                  onChange={e => set(line.id, 'description', e.target.value)} className={cellCls + ' text-left flex-1 min-w-0 font-medium'} aria-label="Descrizione" />
                <div className="text-right shrink-0">
                  <div className="h-8 leading-8 font-mono tabular-nums font-semibold">{formatEUR(line.total)}</div>
                  {!!line.fringeTotal && <div className="-mt-1 text-[11px] font-mono tabular-nums text-indigo-500">oneri {formatEUR(line.fringeTotal)}</div>}
                </div>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {([['amount', 'Q.tà'], ['multiplierX', '×'], ['rate', 'Tariffa €']] as [Field, string][]).map(([f, label]) => (
                  <label key={f} className="text-[11px] text-slate-400">{label}
                    <NumInput line={line} field={f} idx={idx} globals={globals} onKey={onKey} set={set} boxed />
                  </label>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-400">Unità
                  <select value={line.unit || ''} onChange={e => set(line.id, 'unit', e.target.value)}
                    className="mt-0.5 w-full h-9 rounded-md border border-slate-200 bg-white px-1.5 text-sm text-slate-700">
                    {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                  </select>
                </label>
                <div className="text-[11px] text-slate-400 relative">Oneri
                  <button onClick={() => setFringeMenu(fringeMenu === line.id ? null : line.id)}
                    className={`mt-0.5 h-9 w-full rounded-md border px-2 text-left text-sm truncate ${applied.length ? 'border-indigo-200 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-200 text-slate-400'}`}>
                    {applied.length ? applied.map(f => `${(f.rate * 100).toLocaleString('it-IT')}%`).join(' + ') : 'nessuno'}
                  </button>
                  {fringeMenu === line.id && (
                    <FringeMenu fringes={fringes} selected={line.fringeIds} onClose={() => setFringeMenu(null)} onManage={onOpenSettings}
                      onToggle={id => set(line.id, 'fringeIds', line.fringeIds.includes(id) ? line.fringeIds.filter(x => x !== id) : [...line.fringeIds, id])} />
                  )}
                </div>
              </div>
              <div className="mt-2 flex justify-end gap-1">
                <button onClick={() => onDuplicateLine(category.id, account.id, line.id)} className="h-9 px-3 rounded-lg text-xs text-slate-600 border border-slate-200">Duplica</button>
                <button onClick={() => onDeleteLine(category.id, account.id, line.id)} className="h-9 px-3 rounded-lg text-xs text-red-600 border border-red-100">Elimina</button>
              </div>
            </div>
          );
        })}
        <button onClick={() => focusOrQueue(onAddLine(category.id, account.id), 'description')}
          className="w-full h-11 rounded-xl border border-dashed border-indigo-300 text-sm text-indigo-600 font-medium">+ Nuova voce</button>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-2 text-sm">
          <div className="flex justify-between text-xs text-slate-500 py-1"><span>Costi diretti</span><span className="font-mono tabular-nums">{formatEUR(direct)}</span></div>
          <div className="flex justify-between text-xs text-slate-500 py-1"><span>Oneri</span><span className="font-mono tabular-nums">{formatEUR(fr)}</span></div>
          <div className="flex justify-between font-semibold py-1.5 border-t border-slate-200 mt-1"><span>Totale conto {account.code}</span><span className="font-mono tabular-nums">{formatEUR(account.total)}</span></div>
        </div>
      </div>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>Nei campi numerici puoi scrivere formule: <code className="font-mono text-slate-700">3x150</code>, <code className="font-mono text-slate-700">1.200,50</code>, <code className="font-mono text-slate-700">SETTIMANE*5</code>. Globali:</span>
        {globals.map(g => (
          <span key={g.id} className="font-mono rounded bg-slate-100 px-1.5 py-0.5 text-slate-700" title={g.description}>{g.name} = {g.value.toLocaleString('it-IT')}</span>
        ))}
        <button onClick={onOpenSettings} className="text-indigo-600 font-medium">Modifica</button>
      </div>

      <Notes value={account.notes} onChange={notes => onUpdateAccount(category.id, account.id, { notes })} label="Note del conto" />
    </div>
  );
};

const cellCls = 'w-full h-8 rounded-md bg-transparent px-2 text-sm outline-none hover:bg-slate-100 focus:bg-white focus:ring-1 focus:ring-indigo-400';

type NumProps = {
  line: BudgetLine; field: Field; idx: number; globals: GlobalVar[];
  onKey: (e: React.KeyboardEvent<HTMLInputElement>, idx: number, f: Field) => void;
  set: (lineId: string, field: keyof BudgetLine, v: string) => void;
  boxed?: boolean;
};

const FIELD_LABEL: Record<Field, string> = { description: 'Descrizione', amount: 'Quantità', multiplierX: 'Moltiplicatore', rate: 'Tariffa in euro' };

const NumCell: React.FC<NumProps> = props => <td className="px-1 py-1"><NumInput {...props} /></td>;

const NumInput: React.FC<NumProps> = ({ line, field, idx, globals, onKey, set, boxed }) => {
  const raw = String(line[field] ?? '');
  const formula = isFormula(raw);
  const result = tryEvaluate(raw, globals);
  const invalid = result === null;
  const val = result ?? 0;
  return (
    <>
      <input data-cell={`${line.id}:${field}`} value={raw} inputMode={formula ? 'text' : 'decimal'} onKeyDown={e => onKey(e, idx, field)}
        onChange={e => set(line.id, field, e.target.value)} aria-label={FIELD_LABEL[field]} aria-invalid={invalid}
        className={`${cellCls} ${boxed ? 'mt-0.5 h-9 border border-slate-200' : ''} text-right font-mono tabular-nums ${field === 'rate' ? 'text-slate-900 font-medium' : 'text-slate-700'} ${invalid ? 'ring-1 ring-red-300 bg-red-50' : ''}`} />
      {(formula || invalid) && <div role={invalid ? 'alert' : undefined} className={`-mt-0.5 pr-2 text-right font-mono text-[11px] ${invalid ? 'text-red-500' : 'text-slate-400'}`}>{invalid ? 'non valida: vale 0' : `= ${val.toLocaleString('it-IT', { maximumFractionDigits: 2 })}`}</div>}
    </>
  );
};

const FringeMenu: React.FC<{ fringes: Fringe[]; selected: string[]; onToggle: (id: string) => void; onClose: () => void; onManage: () => void }> = ({ fringes, selected, onToggle, onClose, onManage }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', h);
    window.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); window.removeEventListener('keydown', k); };
  }, [onClose]);
  return (
    <div ref={ref} className="absolute right-0 top-full mt-1 z-30 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
      {fringes.length === 0 && <p className="px-2 py-2 text-xs text-slate-400">Nessun onere definito.</p>}
      {fringes.map(f => (
        <label key={f.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 cursor-pointer">
          <input type="checkbox" checked={selected.includes(f.id)} onChange={() => onToggle(f.id)} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
          <span className="flex-1 truncate">{f.name}</span>
          <span className="font-mono text-xs text-slate-500">{(f.rate * 100).toLocaleString('it-IT')}%</span>
        </label>
      ))}
      <button onClick={onManage} className="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium text-indigo-600 hover:bg-indigo-50">Gestisci oneri…</button>
    </div>
  );
};

export default BudgetTable;
