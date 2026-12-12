import React, { useMemo, useState } from 'react';
import { ArchiveEntry, Category } from '../types';
import { formatEUR, sectionColor } from '../utils/calculations';
import { compareBudgets, DiffRow } from '../utils/compare';

interface Props {
  version: ArchiveEntry;
  currentTitle: string;
  current: Category[];
  currentTotal: number;
  onClose: () => void;
}

const Diff: React.FC<{ v: number }> = ({ v }) => (
  <span className={`font-mono tabular-nums ${v > 0.004 ? 'text-red-600' : v < -0.004 ? 'text-emerald-600' : 'text-slate-400'}`}>
    {v > 0.004 ? '+' : ''}{formatEUR(v, 0)}
  </span>
);
const Badge: React.FC<{ s: DiffRow['status'] }> = ({ s }) => s === 'same' ? null : (
  <span className={`ml-2 text-[10px] font-bold uppercase rounded px-1 ${s === 'added' ? 'bg-emerald-100 text-emerald-700' : s === 'removed' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
    {s === 'added' ? 'nuovo' : s === 'removed' ? 'tolto' : 'cambiato'}
  </span>
);

const CompareView: React.FC<Props> = ({ version, currentTitle, current, currentTotal, onClose }) => {
  const diff = useMemo(() => compareBudgets(version.categories, current), [version, current]);
  const [showAll, setShowAll] = useState(false);
  const rows = diff.filter(c => showAll || c.status !== 'same');
  const delta = currentTotal - version.total;

  return (
    <div className="max-w-5xl mx-auto px-3 md:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[240px]">
          <button onClick={onClose} className="text-sm text-slate-500 hover:text-slate-900">← Archivio</button>
          <h1 className="text-xl font-bold tracking-tight mt-1">Confronto versioni</h1>
          <p className="text-sm text-slate-500">«{version.title}» del {version.date} rispetto al budget attuale «{currentTitle}». In rosso gli aumenti, in verde i risparmi.</p>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-500"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="rounded border-slate-300" />Mostra anche le voci uguali</label>
      </div>

      <div className="grid grid-cols-3 gap-px bg-slate-200 rounded-xl overflow-hidden border border-slate-200">
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Versione</div><div className="mt-1 font-mono tabular-nums text-lg">{formatEUR(version.total, 0)}</div></div>
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Budget attuale</div><div className="mt-1 font-mono tabular-nums text-lg">{formatEUR(currentTotal, 0)}</div></div>
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Differenza</div><div className="mt-1 text-lg font-semibold"><Diff v={delta} /></div></div>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm whitespace-nowrap">
          <thead>
            <tr className="text-[11px] font-medium uppercase tracking-wide text-slate-400 border-b border-slate-200">
              <th className="px-4 py-2 text-left">Conto</th><th className="px-2 py-2 text-right">Versione</th><th className="px-2 py-2 text-right">Attuale</th><th className="px-4 py-2 text-right">Differenza</th>
            </tr>
          </thead>
          {rows.length === 0 && <tbody><tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">Nessuna differenza tra le due versioni.</td></tr></tbody>}
          {rows.map(c => (
            <tbody key={c.key}>
              <tr className="bg-slate-50 border-b border-slate-200 font-semibold">
                <td className="px-4 py-2"><span className="inline-block w-2 h-2 rounded-sm mr-2" style={{ background: sectionColor(c.code) }} /><span className="font-mono text-xs text-slate-500 mr-2">{c.code}</span>{c.name}<Badge s={c.status} /></td>
                <td className="px-2 text-right font-mono tabular-nums">{formatEUR(c.before, 0)}</td>
                <td className="px-2 text-right font-mono tabular-nums">{formatEUR(c.after, 0)}</td>
                <td className="px-4 text-right"><Diff v={c.diff} /></td>
              </tr>
              {c.accounts.filter(a => showAll || a.status !== 'same').map(a => (
                <tr key={a.key} className="border-b border-slate-100">
                  <td className={`px-4 py-1.5 pl-8 ${a.status === 'removed' ? 'line-through text-slate-400' : ''}`}><span className="font-mono text-xs text-slate-500 mr-2">{a.code}</span>{a.name}<Badge s={a.status} /></td>
                  <td className="px-2 text-right font-mono tabular-nums text-slate-500">{a.status === 'added' ? '—' : formatEUR(a.before, 0)}</td>
                  <td className="px-2 text-right font-mono tabular-nums">{a.status === 'removed' ? '—' : formatEUR(a.after, 0)}</td>
                  <td className="px-4 text-right"><Diff v={a.diff} /></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </section>
      <p className="text-xs text-slate-400">I totali in alto includono le maggiorazioni; le righe per conto no. I conti sono abbinati per codice.</p>
    </div>
  );
};

export default CompareView;
