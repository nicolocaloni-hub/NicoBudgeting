import React, { useMemo, useState } from 'react';
import { Category, Account, Cost } from '../types';
import { evaluate, formatEUR, sectionColor } from '../utils/calculations';
import { accountActual, categoryActual, totalActual, spentOf, costsCsv } from '../utils/actuals';
import { newId } from '../utils/template';

interface Props {
  projectTitle: string;
  categories: Category[];
  onUpdateAccount: (catId: string, accId: string, patch: Partial<Account>) => void;
}

const today = () => new Date().toISOString().slice(0, 10);
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
const inputCls = 'min-w-0 w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/30';

const Variance: React.FC<{ v: number }> = ({ v }) => (
  <span className={`font-mono tabular-nums ${v < -0.004 ? 'text-red-600 font-medium' : v > 0.004 ? 'text-emerald-600' : 'text-slate-400'}`}>
    {v > 0.004 ? '+' : ''}{formatEUR(v, 0)}
  </span>
);

const ActualsView: React.FC<Props> = ({ projectTitle, categories, onUpdateAccount }) => {
  const tot = useMemo(() => totalActual(categories), [categories]);
  const [open, setOpen] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [form, setForm] = useState({ acc: '', date: today(), supplier: '', description: '', doc: '', amount: '' });
  const [error, setError] = useState('');

  const accounts = categories.flatMap(c => c.accounts.map(a => ({ cat: c, acc: a })));

  const addCost = (e: React.FormEvent) => {
    e.preventDefault();
    const target = accounts.find(x => x.acc.id === form.acc);
    const amount = evaluate(form.amount, []);
    if (!target) { setError('Scegli il conto.'); return; }
    if (!amount) { setError('Inserisci un importo.'); return; }
    const cost: Cost = { id: newId('c'), date: form.date || today(), supplier: form.supplier.trim(), description: form.description.trim(), doc: form.doc.trim() || undefined, amount };
    onUpdateAccount(target.cat.id, target.acc.id, { costs: [...(target.acc.costs || []), cost] });
    setForm(f => ({ ...f, supplier: '', description: '', doc: '', amount: '' }));
    setError('');
  };

  const removeCost = (cat: Category, acc: Account, id: string) => {
    if (!confirm('Eliminare questa spesa?')) return;
    onUpdateAccount(cat.id, acc.id, { costs: (acc.costs || []).filter(c => c.id !== id) });
  };

  const exportCsv = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([costsCsv(categories)], { type: 'text/csv;charset=utf-8' }));
    a.download = `${projectTitle.toLowerCase().replace(/\s+/g, '_')}_spese.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="max-w-6xl mx-auto px-3 md:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[240px]">
          <h1 className="text-xl font-bold tracking-tight">Consuntivo</h1>
          <p className="text-sm text-slate-500">Spese effettive conto per conto, confrontate col budget. Importi IVA esclusa.</p>
        </div>
        <button onClick={exportCsv} className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium hover:bg-slate-50">Esporta spese CSV</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-xl overflow-hidden border border-slate-200">
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Budget costi</div><div className="mt-1 font-mono tabular-nums text-xl">{formatEUR(tot.budget, 0)}</div></div>
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Speso</div><div className="mt-1 font-mono tabular-nums text-xl">{formatEUR(tot.spent, 0)}</div><div className="text-[11px] text-slate-400">{pct(tot.spent, tot.budget).toFixed(1)}% del budget</div></div>
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Stima finale</div><div className="mt-1 font-mono tabular-nums text-xl">{formatEUR(tot.forecast, 0)}</div></div>
        <div className={`p-4 ${tot.variance < -0.004 ? 'bg-red-50' : 'bg-emerald-50'}`}><div className="text-[11px] font-medium text-slate-500">Scostamento previsto</div><div className="mt-1 text-xl font-semibold"><Variance v={tot.variance} /></div><div className="text-[11px] text-slate-400">{tot.variance < -0.004 ? 'si chiude sopra budget' : 'si chiude dentro il budget'}</div></div>
      </div>

      <form onSubmit={addCost} className="bg-white rounded-xl border border-slate-200 p-4">
        <h2 className="text-sm font-semibold">Registra una spesa</h2>
        <div className="mt-3 grid grid-cols-2 md:grid-cols-[1.4fr_130px_1fr_1.2fr_110px_120px_auto] gap-2">
          <select value={form.acc} onChange={e => setForm({ ...form, acc: e.target.value })} aria-label="Conto" className={`${inputCls} col-span-2 md:col-span-1`}>
            <option value="">Conto…</option>
            {categories.map(c => (
              <optgroup key={c.id} label={`${c.code} ${c.name}`}>
                {c.accounts.map(a => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
              </optgroup>
            ))}
          </select>
          <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} aria-label="Data" className={inputCls} />
          <input value={form.supplier} onChange={e => setForm({ ...form, supplier: e.target.value })} placeholder="Fornitore" aria-label="Fornitore" className={inputCls} />
          <input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Descrizione" aria-label="Descrizione" className={`${inputCls} col-span-2 md:col-span-1`} />
          <input value={form.doc} onChange={e => setForm({ ...form, doc: e.target.value })} placeholder="N. fattura" aria-label="Numero documento" className={inputCls} />
          <input value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="Importo €" inputMode="decimal" aria-label="Importo" className={`${inputCls} text-right font-mono`} />
          <button type="submit" className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-700 col-span-2 md:col-span-1">Aggiungi</button>
        </div>
        {error && <p className="mt-2 text-sm text-red-600" role="alert">{error}</p>}
      </form>

      <section className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="flex items-center px-4 py-2 border-b border-slate-200 min-w-[720px]">
          <h2 className="text-sm font-semibold flex-1">Cost report</h2>
          <label className="flex items-center gap-2 text-xs text-slate-500"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="rounded border-slate-300" />Mostra conti vuoti</label>
        </div>
        <table className="w-full min-w-[720px] text-sm whitespace-nowrap">
          <thead>
            <tr className="text-[11px] font-medium uppercase tracking-wide text-slate-400 border-b border-slate-200">
              <th className="px-4 py-2 text-left">Conto</th><th className="px-2 py-2 text-right">Budget</th><th className="px-2 py-2 text-left w-48">Speso</th>
              <th className="px-2 py-2 text-right">Stima finale</th><th className="px-4 py-2 text-right">Scostamento</th>
            </tr>
          </thead>
          {categories.map(cat => {
            const ca = categoryActual(cat);
            const rows = cat.accounts.filter(a => showAll || a.total !== 0 || spentOf(a) !== 0);
            if (!rows.length) return null;
            return (
              <tbody key={cat.id}>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold">
                  <td className="px-4 py-2"><span className="inline-block w-2 h-2 rounded-sm mr-2" style={{ background: sectionColor(cat.code) }} /><span className="font-mono text-xs text-slate-500 mr-2">{cat.code}</span>{cat.name}</td>
                  <td className="px-2 text-right font-mono tabular-nums">{formatEUR(ca.budget, 0)}</td>
                  <td className="px-2 font-mono tabular-nums">{formatEUR(ca.spent, 0)}</td>
                  <td className="px-2 text-right font-mono tabular-nums">{formatEUR(ca.forecast, 0)}</td>
                  <td className="px-4 text-right"><Variance v={ca.variance} /></td>
                </tr>
                {rows.map(acc => {
                  const a = accountActual(acc);
                  const over = a.spent > a.budget + 0.004;
                  return (
                    <React.Fragment key={acc.id}>
                      <tr className="border-b border-slate-100 hover:bg-slate-50/60">
                        <td className="px-4 py-1.5">
                          <button onClick={() => setOpen(open === acc.id ? null : acc.id)} className="text-left">
                            <span className="font-mono text-xs text-slate-500 mr-2">{acc.code}</span>{acc.name}
                            <span className="ml-2 text-[11px] text-slate-400">{(acc.costs || []).length} spese {open === acc.id ? '▴' : '▾'}</span>
                          </button>
                        </td>
                        <td className="px-2 text-right font-mono tabular-nums">{formatEUR(a.budget, 0)}</td>
                        <td className="px-2">
                          <div className="flex items-center gap-2">
                            <span className={`w-20 font-mono tabular-nums ${over ? 'text-red-600' : ''}`}>{formatEUR(a.spent, 0)}</span>
                            <span className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><span className={`block h-full ${over ? 'bg-red-500' : 'bg-indigo-500'}`} style={{ width: `${Math.min(100, pct(a.spent, a.budget || a.spent))}%` }} /></span>
                          </div>
                        </td>
                        <td className="px-2 text-right">
                          <input key={`${acc.id}:${acc.forecast ?? ''}`} defaultValue={acc.forecast == null ? '' : acc.forecast.toLocaleString('it-IT')} placeholder={formatEUR(a.forecast, 0)}
                            onBlur={e => { const v = e.target.value.trim(); onUpdateAccount(cat.id, acc.id, { forecast: v === '' ? null : evaluate(v, []) }); }}
                            onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                            aria-label={`Stima finale ${acc.name}`} className="w-28 h-8 rounded-md bg-transparent px-2 text-right font-mono tabular-nums text-sm outline-none hover:bg-slate-100 focus:bg-white focus:ring-1 focus:ring-indigo-400 placeholder:text-slate-400" />
                        </td>
                        <td className="px-4 text-right"><Variance v={a.variance} /></td>
                      </tr>
                      {open === acc.id && (
                        <tr className="border-b border-slate-100 bg-slate-50/50">
                          <td colSpan={5} className="px-6 py-2">
                            {(acc.costs || []).length === 0 && <p className="text-xs text-slate-400 py-1">Nessuna spesa registrata su questo conto.</p>}
                            {[...(acc.costs || [])].sort((x, y) => x.date.localeCompare(y.date)).map(c => (
                              <div key={c.id} className="flex items-center gap-3 py-1 text-xs">
                                <span className="font-mono text-slate-500 w-20">{c.date.split('-').reverse().join('/')}</span>
                                <span className="font-medium w-40 truncate">{c.supplier || '—'}</span>
                                <span className="flex-1 truncate text-slate-600">{c.description}{c.doc ? ` · ${c.doc}` : ''}</span>
                                <span className="font-mono tabular-nums">{formatEUR(c.amount)}</span>
                                <button onClick={() => removeCost(cat, acc, c.id)} className="text-slate-400 hover:text-red-600" aria-label="Elimina spesa">✕</button>
                              </div>
                            ))}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            );
          })}
          <tfoot>
            <tr className="bg-slate-900 text-white font-semibold">
              <td className="px-4 py-3">Totale costi</td>
              <td className="px-2 text-right font-mono tabular-nums">{formatEUR(tot.budget, 0)}</td>
              <td className="px-2 font-mono tabular-nums">{formatEUR(tot.spent, 0)}</td>
              <td className="px-2 text-right font-mono tabular-nums">{formatEUR(tot.forecast, 0)}</td>
              <td className="px-4 text-right font-mono tabular-nums">{tot.variance > 0 ? '+' : ''}{formatEUR(tot.variance, 0)}</td>
            </tr>
          </tfoot>
        </table>
      </section>
      <p className="text-xs text-slate-400">La stima finale vuota vale il maggiore tra budget e speso: scrivila quando sai già che un conto chiuderà diversamente. Budget e stime sono al netto delle maggiorazioni (imprevisti, spese generali).</p>
    </div>
  );
};

export default ActualsView;
