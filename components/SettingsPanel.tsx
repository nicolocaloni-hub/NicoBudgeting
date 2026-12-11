import React, { useState } from 'react';
import { GlobalVar, Fringe, Markup } from '../types';
import { BudgetSummary, evaluate, formatEUR } from '../utils/calculations';
import { newId } from '../utils/template';

interface Props {
  globals: GlobalVar[];
  fringes: Fringe[];
  markups: Markup[];
  availableBudget: string | null;
  summary: BudgetSummary;
  onGlobals: (g: GlobalVar[]) => void;
  onFringes: (f: Fringe[]) => void;
  onMarkups: (m: Markup[]) => void;
  onAvailableBudget: (v: string | null) => void;
}

const inputCls = 'w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30';

/** Campo numerico che accetta "1.200,50" o formule; salva il numero all'uscita dal campo. */
const NumberField: React.FC<{ value: number; onCommit: (n: number) => void; suffix?: string; label: string; placeholder?: string }> = ({ value, onCommit, suffix, label, placeholder }) => {
  // bozza solo durante la modifica, altrimenti mostra il valore salvato
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value ? value.toLocaleString('it-IT') : '';
  return (
    <div className="relative">
      <input value={draft ?? shown} onFocus={() => setDraft(shown)} onChange={e => setDraft(e.target.value)}
        onBlur={() => { if (draft !== null) onCommit(evaluate(draft, [])); setDraft(null); }} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        inputMode="decimal" aria-label={label} placeholder={placeholder} className={`${inputCls} text-right font-mono tabular-nums ${suffix ? 'pr-8' : ''}`} />
      {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{suffix}</span>}
    </div>
  );
};

const Del: React.FC<{ onClick: () => void; label: string }> = ({ onClick, label }) => (
  <button onClick={onClick} aria-label={label} className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50">
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" /></svg>
  </button>
);

const Card: React.FC<{ title: string; desc: string; children: React.ReactNode; onAdd?: () => void; addLabel?: string }> = ({ title, desc, children, onAdd, addLabel }) => (
  <section className="bg-white rounded-xl border border-slate-200">
    <header className="px-4 md:px-5 pt-4 pb-3 border-b border-slate-100">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-sm text-slate-500 mt-0.5">{desc}</p>
    </header>
    <div className="p-4 md:p-5 space-y-2">{children}</div>
    {onAdd && <button onClick={onAdd} className="w-full px-5 py-3 border-t border-slate-100 text-left text-sm font-medium text-indigo-600 hover:bg-indigo-50/50">{addLabel}</button>}
  </section>
);

const SettingsPanel: React.FC<Props> = ({ globals, fringes, markups, availableBudget, summary, onGlobals, onFringes, onMarkups, onAvailableBudget }) => {
  const upG = (id: string, p: Partial<GlobalVar>) => onGlobals(globals.map(g => g.id === id ? { ...g, ...p } : g));
  const upF = (id: string, p: Partial<Fringe>) => onFringes(fringes.map(f => f.id === id ? { ...f, ...p } : f));
  const upM = (id: string, p: Partial<Markup>) => onMarkups(markups.map(m => m.id === id ? { ...m, ...p } : m));

  return (
    <div className="max-w-3xl mx-auto px-3 md:px-6 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Globali, oneri e maggiorazioni</h1>
        <p className="text-sm text-slate-500">Ogni modifica ricalcola subito tutto il budget.</p>
      </div>

      <Card title="Budget disponibile" desc="Il tetto finanziato (piano finanziario). Il top sheet mostra margine o sforamento.">
        <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-center">
          <input value={availableBudget || ''} onChange={e => onAvailableBudget(e.target.value || null)} placeholder="es. 1.200.000"
            inputMode="decimal" aria-label="Budget disponibile" className={`${inputCls} font-mono tabular-nums`} />
          {summary.variance !== null && (
            <span className={`text-sm font-medium ${summary.variance < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {summary.variance < 0 ? 'Sforamento' : 'Margine'} {formatEUR(Math.abs(summary.variance), 0)}
            </span>
          )}
        </div>
      </Card>

      <Card title="Variabili globali" desc="Usale nelle righe al posto dei numeri (es. SETTIMANE*5). Cambi il valore qui, cambiano tutte le righe che le usano. Se rinomini una variabile, aggiorna le formule che la usano."
        onAdd={() => onGlobals([...globals, { id: newId('g'), name: `VAR${globals.length + 1}`, value: 1, description: '' }])} addLabel="+ Nuova variabile">
        <div className="hidden sm:grid grid-cols-[170px_110px_1fr_36px] gap-2 text-[11px] font-medium uppercase tracking-wide text-slate-400"><span>Nome</span><span className="text-right">Valore</span><span>Descrizione</span><span /></div>
        {globals.map(g => (
          <div key={g.id} className="grid grid-cols-[1fr_100px_36px] sm:grid-cols-[170px_110px_1fr_36px] gap-2">
            <input value={g.name} onChange={e => upG(g.id, { name: e.target.value.toUpperCase().replace(/[^A-Z0-9_À-Ý]/g, '_') })} aria-label="Nome variabile" className={`${inputCls} font-mono`} />
            <NumberField value={g.value} onCommit={value => upG(g.id, { value })} label={`Valore ${g.name}`} />
            <input value={g.description} onChange={e => upG(g.id, { description: e.target.value })} placeholder="Descrizione" aria-label="Descrizione" className={`${inputCls} hidden sm:block`} />
            <Del onClick={() => onGlobals(globals.filter(x => x.id !== g.id))} label={`Elimina ${g.name}`} />
          </div>
        ))}
      </Card>

      <Card title="Oneri sociali (fringe)" desc="Percentuale sul costo della riga. Il massimale limita l'imponibile per riga. «Default» li applica alle nuove voci."
        onAdd={() => onFringes([...fringes, { id: newId('f'), name: 'Nuovo onere', rate: 0.1, isAppliedByDefault: false, cap: null }])} addLabel="+ Nuovo onere">
        <div className="hidden sm:grid grid-cols-[1fr_90px_130px_70px_36px] gap-2 text-[11px] font-medium uppercase tracking-wide text-slate-400"><span>Nome</span><span className="text-right">Aliquota</span><span className="text-right">Massimale</span><span className="text-center">Default</span><span /></div>
        {fringes.map(f => (
          <div key={f.id} className="grid grid-cols-[1fr_90px_36px] sm:grid-cols-[1fr_90px_130px_70px_36px] gap-2 items-center">
            <input value={f.name} onChange={e => upF(f.id, { name: e.target.value })} aria-label="Nome onere" className={inputCls} />
            <NumberField value={Math.round(f.rate * 10000) / 100} onCommit={n => upF(f.id, { rate: n / 100 })} suffix="%" label={`Aliquota ${f.name}`} />
            <div className="hidden sm:block"><NumberField value={f.cap || 0} onCommit={n => upF(f.id, { cap: n || null })} suffix="€" label={`Massimale ${f.name}`} placeholder="nessuno" /></div>
            <label className="hidden sm:flex justify-center"><input type="checkbox" checked={f.isAppliedByDefault} onChange={e => upF(f.id, { isAppliedByDefault: e.target.checked })} aria-label="Applica di default" className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" /></label>
            <Del onClick={() => confirm(`Eliminare "${f.name}"? Verrà tolto da tutte le righe.`) && onFringes(fringes.filter(x => x.id !== f.id))} label={`Elimina ${f.name}`} />
          </div>
        ))}
      </Card>

      <Card title="Maggiorazioni sul totale" desc="Imprevisti, spese generali, fee di produzione: percentuali sul totale costi, mostrate in fondo al top sheet."
        onAdd={() => onMarkups([...markups, { id: newId('m'), name: 'Nuova voce', rate: 0.05 }])} addLabel="+ Nuova maggiorazione">
        {markups.length === 0 && <p className="text-sm text-slate-400">Nessuna maggiorazione.</p>}
        {markups.map(m => {
          const amount = summary.markups.find(x => x.id === m.id)?.amount || 0;
          return (
            <div key={m.id} className="grid grid-cols-[1fr_90px_36px] sm:grid-cols-[1fr_90px_130px_36px] gap-2 items-center">
              <input value={m.name} onChange={e => upM(m.id, { name: e.target.value })} aria-label="Nome maggiorazione" className={inputCls} />
              <NumberField value={Math.round(m.rate * 10000) / 100} onCommit={n => upM(m.id, { rate: n / 100 })} suffix="%" label={`Aliquota ${m.name}`} />
              <span className="hidden sm:block text-right font-mono tabular-nums text-sm text-slate-500">{formatEUR(amount, 0)}</span>
              <Del onClick={() => onMarkups(markups.filter(x => x.id !== m.id))} label={`Elimina ${m.name}`} />
            </div>
          );
        })}
      </Card>
    </div>
  );
};

export default SettingsPanel;
