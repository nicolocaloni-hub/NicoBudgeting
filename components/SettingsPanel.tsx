import React, { useState } from 'react';
import { GlobalVar, Fringe, Markup, ScheduleLink } from '../types';
import { BudgetSummary, evaluate, formatEUR } from '../utils/calculations';
import { newId } from '../utils/template';
import { listSchedules } from '../utils/cloud';
import { FRINGE_PRESETS, FRINGE_PRESETS_CHECKED } from '../utils/fringePresets';
import { applySchedule, summarizeSchedule, ScheduleSlice, SCHEDULE_TAG } from '../utils/schedule';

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
  schedule: ScheduleLink | null;
  onSchedule: (s: ScheduleLink | null) => void;
  signedIn: boolean;
  onOpenAccount: () => void;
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

type ScheduleRow = Awaited<ReturnType<typeof listSchedules>>[number];

const SchedulePanel: React.FC<Pick<Props, 'globals' | 'onGlobals' | 'schedule' | 'onSchedule' | 'signedIn' | 'onOpenAccount'>> =
  ({ globals, onGlobals, schedule, onSchedule, signedIn, onOpenAccount }) => {
  const [rows, setRows] = useState<ScheduleRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [perWeek, setPerWeek] = useState(schedule?.daysPerWeek || 5);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg('');
    try { await fn(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const apply = (row: ScheduleRow, daysPerWeek: number) => {
    const sum = summarizeSchedule(row.data as ScheduleSlice);
    if (!sum.days) { setMsg(`«${row.name}» non ha ancora giornate pianificate: aggiungi le fine giornata nella stripboard.`); return; }
    onGlobals(applySchedule(globals, sum, daysPerWeek));
    onSchedule({ projectId: row.project_id, name: row.name, syncedAt: new Date().toISOString(), daysPerWeek });
    setRows(null);
    setMsg(`Aggiornato: ${sum.days} giorni di ripresa, ${sum.cast.length} attori con i loro giorni.`);
  };
  const refresh = () => run(async () => {
    const row = (await listSchedules()).find(r => r.project_id === schedule!.projectId);
    if (!row) { setMsg('Il piano collegato non si trova più nel tuo account.'); return; }
    apply(row, perWeek);
  });

  return (
    <Card title="Piano di lavorazione" desc="Collega un piano di Scheduling Pro: i giorni di ripresa e i giorni di ogni attore diventano variabili (GIORNI, SETTIMANE, CAST_NOME) da usare nelle righe.">
      {!signedIn ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="flex-1 text-slate-500">Serve l'account SmartSet, lo stesso di Scheduling Pro.</span>
          <button onClick={onOpenAccount} className="h-9 px-3 rounded-lg bg-slate-900 text-white font-medium">Accedi</button>
        </div>
      ) : (
        <div className="space-y-3">
          {schedule && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <span className="flex-1 min-w-[200px]">Collegato a <b>{schedule.name}</b> · aggiornato il {new Date(schedule.syncedAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
              <button disabled={busy} onClick={refresh} className="h-8 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium disabled:opacity-60">Aggiorna dal piano</button>
              <button onClick={() => { onSchedule(null); setMsg(`Scollegato. Le variabili restano con l'ultimo valore; quelle «${SCHEDULE_TAG}» si aggiornano solo ricollegando.`); }} className="h-8 px-3 rounded-lg text-xs text-slate-500 hover:bg-slate-100">Scollega</button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2 text-slate-600">Giorni di ripresa a settimana
              <select value={perWeek} onChange={e => setPerWeek(Number(e.target.value))} className="h-8 rounded-md border border-slate-200 bg-white px-2">
                <option value={5}>5</option><option value={6}>6</option>
              </select>
            </label>
            <button disabled={busy} onClick={() => run(async () => setRows(await listSchedules()))} className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium hover:bg-slate-50 disabled:opacity-60">
              {busy ? 'Attendi…' : schedule ? 'Cambia piano' : 'Scegli un piano'}
            </button>
          </div>
          {rows && (
            <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
              {rows.length === 0 && <p className="px-3 py-3 text-sm text-slate-500">Nessun piano salvato online in Scheduling Pro con questo account.</p>}
              {rows.map(r => {
                const sum = summarizeSchedule(r.data as ScheduleSlice);
                return (
                  <button key={r.project_id} onClick={() => apply(r, perWeek)} className="w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50">
                    <span className="flex-1 font-medium">{r.name || 'Senza titolo'}</span>
                    <span className="text-xs text-slate-500">{sum.days} giorni · {sum.cast.length} attori</span>
                  </button>
                );
              })}
            </div>
          )}
          {msg && <p className="text-sm text-slate-600" role="status">{msg}</p>}
        </div>
      )}
    </Card>
  );
};

const SettingsPanel: React.FC<Props> = ({ globals, fringes, markups, availableBudget, summary, onGlobals, onFringes, onMarkups, onAvailableBudget, schedule, onSchedule, signedIn, onOpenAccount }) => {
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

      <SchedulePanel globals={globals} onGlobals={onGlobals} schedule={schedule} onSchedule={onSchedule} signedIn={signedIn} onOpenAccount={onOpenAccount} />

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
        <div className="flex flex-wrap items-center gap-2 pt-2 text-sm">
          <select value="" aria-label="Aggiungi un onere italiano" className="h-9 max-w-full rounded-lg border border-slate-200 bg-white px-2 text-sm"
            onChange={e => {
              const p = FRINGE_PRESETS[Number(e.target.value)];
              if (!p) return;
              if (fringes.some(f => f.name === p.name)) return;
              onFringes([...fringes, { id: newId('f'), name: p.name, rate: p.rate, isAppliedByDefault: false, cap: null }]);
            }}>
            <option value="">+ Aggiungi un onere italiano…</option>
            {FRINGE_PRESETS.map((p, i) => (
              <option key={p.name} value={i} disabled={fringes.some(f => f.name === p.name)}>
                {p.name} · {(p.rate * 100).toLocaleString('it-IT')}%
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-400">Aliquote verificate a {FRINGE_PRESETS_CHECKED}: ricontrollale ogni anno col consulente del lavoro.</span>
        </div>
        <ul className="pt-1 space-y-0.5 text-[11px] text-slate-400">
          {FRINGE_PRESETS.filter(p => fringes.some(f => f.name === p.name)).map(p => (
            <li key={p.name}>{p.name}: {p.note} · <a href={p.source} target="_blank" rel="noreferrer" className="underline hover:text-indigo-600">fonte</a></li>
          ))}
        </ul>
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
