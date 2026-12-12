import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Category, Account, Markup, TaxCreditChoice } from '../types';
import { BudgetSummary, formatEUR } from '../utils/calculations';
import { MIC_SECTIONS, MIC_VOCI, ABOVE_THE_LINE, computeMic, defaultCategoryMic, defaultMarkupMic, micName } from '../utils/mic';
import { actualCategories } from '../utils/actuals';
import { TAX_CREDIT_PRESETS, estimateTaxCredit } from '../utils/taxCredit';


interface Props {
  projectTitle: string;
  categories: Category[];
  summary: BudgetSummary;
  markups: Markup[];
  onUpdateCategory: (catId: string, patch: Partial<Category>) => void;
  onUpdateAccount: (catId: string, accId: string, patch: Partial<Account>) => void;
  onMarkups: (m: Markup[]) => void;
  taxCredit: TaxCreditChoice | null;
  onTaxCredit: (v: TaxCreditChoice) => void;
}

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
const num = (n: number) => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const VoceSelect: React.FC<{ value: string; onChange: (v: string) => void; inheritLabel?: string; label: string }> = ({ value, onChange, inheritLabel, label }) => (
  <select value={value} onChange={e => onChange(e.target.value)} aria-label={label}
    className="w-full max-w-[300px] h-8 rounded-md border border-slate-200 bg-white px-2 text-xs outline-none focus:ring-2 focus:ring-indigo-500/30">
    {inheritLabel !== undefined && <option value="">{inheritLabel}</option>}
    {inheritLabel === undefined && <option value="">— da assegnare —</option>}
    {MIC_SECTIONS.map(s => (
      <optgroup key={s.code} label={`${s.code}. ${s.name}`}>
        {s.voci.map(([c, n]) => <option key={c} value={c}>{c} {n}</option>)}
      </optgroup>
    ))}
  </select>
);

const MicView: React.FC<Props> = ({ projectTitle, categories, summary, markups, onUpdateCategory, onUpdateAccount, onMarkups, taxCredit, onTaxCredit }) => {
  const [mode, setMode] = useState<'preventivo' | 'consuntivo'>('preventivo');
  // a consuntivo: lo speso al posto del budget, maggiorazioni ricalcolate sullo speso, imprevisti esclusi
  const source = useMemo(() => mode === 'preventivo' ? categories : actualCategories(categories), [mode, categories]);
  const markupAmounts = useMemo(() => {
    if (mode === 'preventivo') return summary.markups.map(m => ({ ...m, mic: markups.find(x => x.id === m.id)?.mic }));
    const net = source.reduce((t, c) => t + c.total, 0);
    return markups.filter(m => defaultMarkupMic(m) !== '7.4').map(m => ({ ...m, amount: Math.round(net * m.rate * 100) / 100 }));
  }, [mode, summary.markups, markups, source]);
  const mic = useMemo(() => computeMic(source, markupAmounts), [source, markupAmounts]);
  // scelta salvata nel budget: viaggia con la sincronizzazione e le versioni
  const tc = taxCredit || { preset: 'film-indip', custom: null };
  const setTc = onTaxCredit;
  const tcPreset = TAX_CREDIT_PRESETS.find(x => x.id === tc.preset) || TAX_CREDIT_PRESETS[0];
  const credit = estimateTaxCredit(mic.eligible, tcPreset, tc.custom === null ? undefined : tc.custom / 100);
  const [showAll, setShowAll] = useState(false);
  const [openCat, setOpenCat] = useState<string | null>(null);
  const allOk = mic.checks.every(c => c.ok) && mic.unassigned.total === 0;

  const exportCsv = () => {
    const lines = [['Voce', 'Descrizione', 'Costo complessivo', 'di cui contributi', 'Conti abbinati']];
    MIC_SECTIONS.forEach(s => {
      lines.push([s.code, s.name.toUpperCase(), num(s.voci.reduce((t, [c]) => t + mic.rows[c].total, 0)), '', '']);
      s.voci.forEach(([c, n]) => lines.push([c, n, num(mic.rows[c].total), num(mic.rows[c].fringes), mic.rows[c].sources.join(' | ')]));
    });
    lines.push(['', 'COSTO COMPLESSIVO DI PRODUZIONE', num(mic.cp), '', '']);
    lines.push(['', 'COSTO ELEGGIBILE STIMATO', num(mic.eligible), '', '']);
    lines.push(['', `TAX CREDIT STIMATO (${(credit.effectiveRate * 100).toFixed(1)}%)`, num(credit.credit), '', tc.custom === null ? tcPreset.label : 'aliquota personalizzata']);
    const csv = '﻿' + lines.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${projectTitle.toLowerCase().replace(/\s+/g, '_')}_${mode}_mic.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const exportPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const eur = (n: number) => formatEUR(n);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
    doc.text(`Piano dei costi a ${mode} – ${projectTitle}`, 40, 45);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(110);
    doc.text(`Schema voci DGCA (Tabella B). Generato con Plan Budget Pro il ${new Date().toLocaleDateString('it-IT')}. Da verificare prima del deposito su DGCOL.`, 40, 60);
    const body: (string | { content: string; styles: object })[][] = [];
    MIC_SECTIONS.forEach(s => {
      const tot = s.voci.reduce((t, [c]) => t + mic.rows[c].total, 0);
      if (tot === 0) return;
      body.push([{ content: s.code, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }, { content: s.name.toUpperCase(), styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }, { content: eur(tot), styles: { fontStyle: 'bold', halign: 'right', fillColor: [241, 245, 249] } }]);
      s.voci.filter(([c]) => mic.rows[c].total !== 0).forEach(([c, n]) => body.push([c, n, { content: eur(mic.rows[c].total), styles: { halign: 'right' } }]));
    });
    if (mic.unassigned.total) body.push(['?', 'Da assegnare', { content: eur(mic.unassigned.total), styles: { halign: 'right', textColor: [200, 0, 0] } }]);
    body.push(['', { content: 'COSTO COMPLESSIVO DI PRODUZIONE', styles: { fontStyle: 'bold' } }, { content: eur(mic.cp), styles: { fontStyle: 'bold', halign: 'right' } }]);
    body.push(['', 'Costo eleggibile stimato', { content: eur(mic.eligible), styles: { halign: 'right' } }]);
    body.push(['', `Tax credit stimato (${(credit.effectiveRate * 100).toFixed(1)}%)`, { content: eur(credit.credit), styles: { halign: 'right' } }]);
    autoTable(doc, { startY: 75, head: [['Voce', 'Descrizione', 'Costo']], body, theme: 'plain',
      styles: { fontSize: 8, cellPadding: 3 }, headStyles: { fillColor: [15, 23, 42], textColor: 255 },
      columnStyles: { 0: { cellWidth: 40 }, 2: { cellWidth: 110, halign: 'right' } } });
    const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
    autoTable(doc, { startY: y, head: [['Verifica massimali', 'Importo', 'Limite', 'Esito']], theme: 'plain',
      body: mic.checks.map(c => [c.label, eur(c.amount), eur(c.limit), c.ok ? 'OK' : 'OLTRE IL LIMITE']),
      styles: { fontSize: 8, cellPadding: 3 }, headStyles: { fillColor: [15, 23, 42], textColor: 255 } });
    doc.save(`${projectTitle.toLowerCase().replace(/\s+/g, '_')}_${mode}_mic.pdf`);
  };

  return (
    <div className="max-w-5xl mx-auto px-3 md:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[240px]">
          <h1 className="text-xl font-bold tracking-tight">{mode === 'preventivo' ? 'Preventivo' : 'Consuntivo'} MiC</h1>
          <p className="text-sm text-slate-500">Il budget riletto con le voci del piano dei costi DGCA e i massimali del tax credit produzione.</p>
        </div>
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm" role="tablist">
          {(['preventivo', 'consuntivo'] as const).map(m => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
              className={`px-3 h-8 rounded-md capitalize ${mode === m ? 'bg-slate-900 text-white font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>{m}</button>
          ))}
        </div>
        <button onClick={exportCsv} className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium hover:bg-slate-50">Esporta CSV</button>
        <button onClick={exportPdf} className="h-9 px-3 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-700">Esporta PDF</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-slate-200 rounded-xl overflow-hidden border border-slate-200">
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Costo complessivo di produzione</div><div className="mt-1 font-mono tabular-nums text-xl font-semibold">{formatEUR(mic.cp, 0)}</div></div>
        <div className="bg-white p-4"><div className="text-[11px] font-medium text-slate-500">Costo eleggibile stimato</div><div className="mt-1 font-mono tabular-nums text-xl font-semibold">{formatEUR(mic.eligible, 0)}</div><div className="text-[11px] text-slate-400">{pct(mic.eligible, mic.cp).toFixed(1)}% del complessivo</div></div>
        <div className={`p-4 ${allOk ? 'bg-emerald-50' : 'bg-red-50'}`}>
          <div className="text-[11px] font-medium text-slate-500">Stato</div>
          <div className={`mt-1 text-base font-semibold ${allOk ? 'text-emerald-700' : 'text-red-700'}`}>{allOk ? 'Nei massimali' : 'Da correggere'}</div>
          {mic.unassigned.total > 0 && <div className="text-[11px] text-red-600">{formatEUR(mic.unassigned.total, 0)} senza voce MiC</div>}
        </div>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-4" aria-labelledby="tc-title">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <h2 id="tc-title" className="text-sm font-semibold">Tax credit stimato</h2>
            <p className="text-xs text-slate-500">{tc.custom === null ? tcPreset.note : 'Aliquota personalizzata sul costo eleggibile.'}{tcPreset.maxCredit ? ` Massimo per opera: ${formatEUR(tcPreset.maxCredit, 0)}.` : ''}</p>
          </div>
          <label className="text-xs text-slate-500">Tipologia
            <select value={tc.custom === null ? tc.preset : 'custom'} onChange={e => setTc(e.target.value === 'custom' ? { ...tc, custom: Math.round(credit.effectiveRate * 100) || 40 } : { preset: e.target.value, custom: null })}
              className="mt-1 block h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900">
              {TAX_CREDIT_PRESETS.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
              <option value="custom">Personalizzata…</option>
            </select>
          </label>
          {tc.custom !== null && (
            <label className="text-xs text-slate-500">Aliquota %
              <input type="number" min={0} max={60} step={0.5} value={tc.custom} onChange={e => setTc({ ...tc, custom: Math.min(60, Math.max(0, Number(e.target.value) || 0)) })}
                className="mt-1 block h-9 w-24 rounded-lg border border-slate-200 px-2 text-sm text-slate-900 font-mono" />
            </label>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          <div><div className="text-[11px] text-slate-500">Credito</div><div className="font-mono tabular-nums text-lg font-semibold text-emerald-700">{formatEUR(credit.credit, 0)}</div><div className="text-[11px] text-slate-400">{(credit.effectiveRate * 100).toFixed(1)}% dell'eleggibile</div></div>
          <div><div className="text-[11px] text-slate-500">{Math.round(credit.firstShare * 100)}% all'approvazione</div><div className="font-mono tabular-nums text-lg">{formatEUR(credit.firstTranche, 0)}</div></div>
          <div><div className="text-[11px] text-slate-500">{100 - Math.round(credit.firstShare * 100)}% a opera conclusa</div><div className="font-mono tabular-nums text-lg">{formatEUR(credit.balance, 0)}</div></div>
          <div><div className="text-[11px] text-slate-500">Costo netto del credito</div><div className="font-mono tabular-nums text-lg">{formatEUR(mic.cp - credit.credit, 0)}</div></div>
        </div>
        {credit.belowMinimum && <p className="mt-2 text-xs text-red-600">Costo eleggibile sotto il minimo di {formatEUR(tcPreset.minEligible || 0, 0)}: niente credito.</p>}
        {credit.capped && <p className="mt-2 text-xs text-amber-700">Credito ridotto al massimo per opera.</p>}
        <p className="mt-3 text-[11px] text-slate-400">Stima su D.I. 225/2024 (il D.I. 141/2025 non ha cambiato aliquote né massimali) e D.M. tax credit internazionale 2024. Non sostituisce l'istruttoria DGCA né il parere del commercialista.</p>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {mic.checks.map(c => (
          <div key={c.label} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`w-2 h-2 rounded-full ${c.ok ? 'bg-emerald-500' : 'bg-red-500'}`} />
              <span className="font-medium flex-1 min-w-[200px]">{c.label}</span>
              <span className="font-mono tabular-nums">{formatEUR(c.amount, 0)}</span>
              <span className="text-slate-400 text-xs">su max {formatEUR(c.limit, 0)}</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className={`h-full ${c.ok ? 'bg-emerald-500' : 'bg-red-500'}`} style={{ width: `${Math.min(100, pct(c.amount, c.limit))}%` }} />
            </div>
            <div className="mt-1 text-[11px] text-slate-400">{c.note}</div>
          </div>
        ))}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center px-4 py-2 border-b border-slate-200">
          <h2 className="text-sm font-semibold flex-1">Piano dei costi</h2>
          <label className="flex items-center gap-2 text-xs text-slate-500"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="rounded border-slate-300" />Mostra voci vuote</label>
        </div>
        {MIC_SECTIONS.map(s => {
          const tot = s.voci.reduce((t, [c]) => t + mic.rows[c].total, 0);
          const voci = s.voci.filter(([c]) => showAll || mic.rows[c].total !== 0);
          if (!showAll && tot === 0) return null;
          return (
            <div key={s.code}>
              <div className="flex px-4 py-2 bg-slate-50 border-b border-slate-200 text-sm font-semibold">
                <span className="w-12 font-mono text-slate-500">{s.code}</span><span className="flex-1">{s.name}</span><span className="font-mono tabular-nums">{formatEUR(tot)}</span>
              </div>
              {voci.map(([c, n]) => (
                <div key={c} className="flex items-start px-4 py-2 border-b border-slate-100 text-sm">
                  <span className="w-12 font-mono text-xs text-slate-500 pt-0.5">{c}</span>
                  <span className="flex-1 min-w-0">
                    {n}{ABOVE_THE_LINE.includes(c) && <span className="ml-2 text-[10px] font-bold text-white bg-amber-500 rounded px-1">SOPRA LA LINEA</span>}
                    {mic.rows[c].sources.length > 0 && <span className="block text-[11px] text-slate-400 truncate">{mic.rows[c].sources.join(' · ')}</span>}
                  </span>
                  <span className={`font-mono tabular-nums ${mic.rows[c].total ? 'text-slate-900' : 'text-slate-300'}`}>{formatEUR(mic.rows[c].total)}</span>
                </div>
              ))}
            </div>
          );
        })}
        {mic.unassigned.total !== 0 && (
          <div className="flex px-4 py-2 bg-red-50 text-sm text-red-700"><span className="w-12">?</span><span className="flex-1">Da assegnare: {mic.unassigned.sources.join(' · ')}</span><span className="font-mono tabular-nums">{formatEUR(mic.unassigned.total)}</span></div>
        )}
        <div className="flex px-4 py-3 bg-slate-900 text-white text-sm font-semibold"><span className="flex-1">Costo complessivo di produzione</span><span className="font-mono tabular-nums">{formatEUR(mic.cp)}</span></div>
      </section>

      <section>
        <h2 className="text-base font-semibold">Abbinamenti</h2>
        <p className="text-sm text-slate-500">Ogni categoria ha una voce predefinita; puoi cambiarla o scegliere una voce diversa per un singolo conto.</p>
        <div className="mt-3 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {categories.map(cat => (
            <div key={cat.id} className="px-4 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => setOpenCat(openCat === cat.id ? null : cat.id)} className="flex-1 min-w-[180px] text-left text-sm">
                  <span className="font-mono text-xs text-slate-500 mr-2">{cat.code}</span><span className="font-medium">{cat.name}</span>
                  <span className="ml-2 text-xs text-slate-400">{cat.accounts.length} conti {openCat === cat.id ? '▴' : '▾'}</span>
                </button>
                <VoceSelect value={defaultCategoryMic(cat)} onChange={v => onUpdateCategory(cat.id, { mic: v || undefined })} label={`Voce MiC per ${cat.name}`} />
              </div>
              {openCat === cat.id && cat.accounts.map(acc => (
                <div key={acc.id} className="flex flex-wrap items-center gap-2 pl-6 py-1.5">
                  <span className="flex-1 min-w-[160px] text-sm text-slate-600"><span className="font-mono text-xs mr-2">{acc.code}</span>{acc.name}</span>
                  <VoceSelect value={acc.mic || ''} onChange={v => onUpdateAccount(cat.id, acc.id, { mic: v || undefined })}
                    inheritLabel={`Come categoria (${defaultCategoryMic(cat) || '?'} ${micName(defaultCategoryMic(cat))})`} label={`Voce MiC per ${acc.name}`} />
                </div>
              ))}
            </div>
          ))}
          {markups.map(m => (
            <div key={m.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
              <span className="flex-1 min-w-[180px] text-sm"><span className="text-xs text-slate-400 mr-2">maggiorazione</span><span className="font-medium">{m.name}</span></span>
              <VoceSelect value={defaultMarkupMic(m)} onChange={v => onMarkups(markups.map(x => x.id === m.id ? { ...x, mic: v || undefined } : x))} label={`Voce MiC per ${m.name}`} />
            </div>
          ))}
        </div>
      </section>

      <p className="text-xs text-slate-400">
        Voci: Tabella B del D.I. 70/2021. Massimali: art. 3 del D.M. tax credit produzione (D.I. 225/2024 e modifiche). Il calcolo dell'eleggibile è una stima:
        verifica con il revisore prima di caricare il piano dei costi su DGCOL. {MIC_VOCI.length} voci disponibili.
      </p>
    </div>
  );
};

export default MicView;
