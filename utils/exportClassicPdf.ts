import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Category, Fringe, GlobalVar } from '../types';
import { BudgetSummary, evaluate, SECTIONS, sectionOf } from './calculations';

/**
 * Stampa classica del budget, impaginata come i budget cinematografici tradizionali:
 * top sheet con pagine di rimando, poi il dettaglio di ogni conto riga per riga con oneri e totali.
 */
interface Options {
  title: string;
  categories: Category[];
  fringes: Fringe[];
  globals: GlobalVar[];
  summary: BudgetSummary;
  includeEmpty?: boolean;
}

const UNITS: Record<string, string> = { D: 'Giorni', W: 'Sett.', H: 'Ore', FLAT: 'Forfait' };
// useGrouping 'always': it-IT di default non separa le migliaia sotto 10.000
const eur = (n: number) => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' } as Intl.NumberFormatOptions);
const qty = (n: number) => n.toLocaleString('it-IT', { maximumFractionDigits: 2 });
type Cell = string | { content: string; colSpan?: number; styles?: object };
const R = (content: string) => ({ content, styles: { halign: 'right' as const } });
type LastTable = { lastAutoTable: { finalY: number } };

export const exportClassicPdf = ({ title, categories, fringes, globals, summary, includeEmpty = false }: Options) => {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 36;
  const date = new Date().toLocaleDateString('it-IT');
  const cats = categories.filter(c => includeEmpty || c.total !== 0);
  const startPage: Record<string, number> = {};
  const base = { theme: 'plain' as const, margin: { top: 70, bottom: 40, left: M, right: M },
    styles: { font: 'helvetica', fontSize: 8, cellPadding: { top: 2, bottom: 2, left: 3, right: 3 }, textColor: 20 } };

  // --- Dettaglio conti (da pagina 2: la 1 è il top sheet) ---
  doc.addPage();
  let y = 70;
  cats.forEach(cat => {
    startPage[cat.id] = doc.getNumberOfPages();
    const body: Cell[][] = [];
    cat.accounts.filter(a => includeEmpty || a.total !== 0).forEach(acc => {
      body.push([{ content: `${acc.code}   ${acc.name.toUpperCase()}`, colSpan: 7, styles: { fontStyle: 'bold', fillColor: [235, 235, 235] } }]);
      const byFringe: Record<string, number> = {};
      let accSub = 0;
      acc.lines.forEach(l => {
        const q = (l.amount || '').trim() === '' ? 0 : evaluate(l.amount, globals);
        const x = (l.multiplierX || '').trim() === '' ? 1 : evaluate(l.multiplierX, globals);
        const r = evaluate(l.rate, globals);
        const sub = q * x * r;
        accSub += sub;
        (l.fringeIds || []).forEach(fid => {
          const f = fringes.find(fr => fr.id === fid);
          if (f) byFringe[fid] = (byFringe[fid] || 0) + (f.cap && f.cap > 0 ? Math.min(sub, f.cap) : sub) * f.rate;
        });
        body.push([l.description || '—', qty(q), UNITS[l.unit] || '', x === 1 ? '' : qty(x), eur(r), eur(sub), '']);
      });
      Object.entries(byFringe).forEach(([fid, amount]) => {
        const f = fringes.find(fr => fr.id === fid)!;
        body.push([{ content: `      ${f.name} ${(f.rate * 100).toLocaleString('it-IT')}%${f.cap ? ` (massimale ${eur(f.cap)})` : ''}`, colSpan: 5, styles: { fontStyle: 'italic', textColor: 90 } },
          { content: eur(amount), styles: { textColor: 90 } }, '']);
      });
      const fr = acc.total - accSub;
      if (Math.abs(fr) > 0.004) body.push([{ content: 'Totale oneri', colSpan: 5, styles: { halign: 'right' } }, eur(fr), '']);
      body.push([{ content: `Totale conto ${acc.code}`, colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: eur(acc.total), styles: { fontStyle: 'bold' } }]);
    });
    body.push([{ content: `TOTALE ${cat.code} ${cat.name.toUpperCase()}`, colSpan: 6, styles: { halign: 'right', fontStyle: 'bold', fillColor: [20, 20, 20], textColor: 255 } },
      { content: eur(cat.total), styles: { fontStyle: 'bold', fillColor: [20, 20, 20], textColor: 255 } }]);

    autoTable(doc, {
      ...base, startY: y,
      head: [['Descrizione', R('Q.tà'), 'Unità', R('X'), R('Tariffa'), R('Subtotale'), R('Totale')]],
      headStyles: { fontStyle: 'bold', lineWidth: { bottom: 0.8 }, lineColor: 20 },
      columnStyles: { 1: { halign: 'right', cellWidth: 44 }, 2: { cellWidth: 46 }, 3: { halign: 'right', cellWidth: 28 },
        4: { halign: 'right', cellWidth: 70 }, 5: { halign: 'right', cellWidth: 76 }, 6: { halign: 'right', cellWidth: 80 } },
      body,
    });
    y = (doc as unknown as LastTable).lastAutoTable.finalY + 18;
    if (y > H - 120) { doc.addPage(); y = 70; }
  });

  // --- Oneri e variabili globali ---
  if (y > H - 220) { doc.addPage(); y = 70; }
  autoTable(doc, { ...base, startY: y, head: [['Oneri sociali', 'Aliquota', 'Massimale']], headStyles: { fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    body: fringes.map(f => [f.name, `${(f.rate * 100).toLocaleString('it-IT')}%`, f.cap ? eur(f.cap) : '—']) });
  y = (doc as unknown as LastTable).lastAutoTable.finalY + 14;
  autoTable(doc, { ...base, startY: y, head: [['Variabili globali', 'Valore', 'Descrizione']], headStyles: { fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' } },
    body: globals.map(g => [g.name, qty(g.value), g.description]) });

  // --- Top sheet su pagina 1 ---
  doc.setPage(1);
  const top: Cell[][] = [];
  const bold = { fontStyle: 'bold' };
  SECTIONS.forEach(sec => {
    const rows = cats.filter(c => sectionOf(c.code) === sec.key);
    if (!rows.length) return;
    rows.forEach(c => top.push([c.code, c.name.toUpperCase(), String(startPage[c.id]), eur(c.total)]));
    const t = summary.sections.find(s => s.key === sec.key)!.total;
    top.push([{ content: `Totale ${sec.label}`, colSpan: 3, styles: { ...bold, halign: 'right', lineWidth: { top: 0.5 }, lineColor: 20 } },
      { content: eur(t), styles: { ...bold, lineWidth: { top: 0.5 }, lineColor: 20 } }]);
  });
  const atl = summary.sections.find(s => s.key === 'atl')!.total;
  top.push([{ content: 'TOTALE SOPRA LA LINEA', colSpan: 3, styles: { ...bold, halign: 'right' } }, { content: eur(atl), styles: bold }]);
  top.push([{ content: 'TOTALE SOTTO LA LINEA', colSpan: 3, styles: { ...bold, halign: 'right' } }, { content: eur(summary.net - atl), styles: bold }]);
  top.push([{ content: 'TOTALE SOPRA E SOTTO LA LINEA', colSpan: 3, styles: { ...bold, halign: 'right', lineWidth: { top: 0.8 }, lineColor: 20 } },
    { content: eur(summary.net), styles: { ...bold, lineWidth: { top: 0.8 }, lineColor: 20 } }]);
  summary.markups.forEach(m => top.push([{ content: `${m.name} ${(m.rate * 100).toLocaleString('it-IT')}%`, colSpan: 3, styles: { halign: 'right' } }, eur(m.amount)]));
  top.push([{ content: 'TOTALE GENERALE', colSpan: 3, styles: { ...bold, halign: 'right', fontSize: 10, fillColor: [20, 20, 20], textColor: 255 } },
    { content: eur(summary.grandTotal), styles: { ...bold, fontSize: 10, fillColor: [20, 20, 20], textColor: 255 } }]);
  if (summary.variance !== null) {
    top.push([{ content: `Budget disponibile ${eur(summary.available || 0)} · ${summary.variance < 0 ? 'sforamento' : 'margine'}`, colSpan: 3, styles: { halign: 'right' } }, eur(Math.abs(summary.variance))]);
  }
  // shortcut: il top sheet deve stare in una pagina (~45 categorie); con piani dei conti più lunghi va spezzato
  autoTable(doc, {
    ...base, startY: 92, pageBreak: 'avoid', rowPageBreak: 'avoid',
    styles: { ...base.styles, fontSize: cats.length > 40 ? 7 : 8.5 },
    head: [['Conto', 'Categoria', R('Pag.'), R('Totale')]], headStyles: { fontStyle: 'bold', lineWidth: { bottom: 0.8 }, lineColor: 20 },
    columnStyles: { 0: { cellWidth: 50 }, 2: { halign: 'right', cellWidth: 36 }, 3: { halign: 'right', cellWidth: 100 } },
    body: top,
  });

  // --- Testata e piè di pagina su ogni pagina ---
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(20); doc.setLineWidth(0.8);
    doc.line(M, 54, W - M, 54);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(i === 1 ? 14 : 10); doc.setTextColor(20);
    doc.text(title.toUpperCase(), M, 44);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    doc.text(i === 1 ? 'TOP SHEET' : 'DETTAGLIO CONTI', W - M, 30, { align: 'right' });
    doc.text(`Budget del ${date}`, W - M, 44, { align: 'right' });
    if (i === 1) {
      doc.setTextColor(90);
      doc.text(globals.slice(0, 4).map(g => `${g.description || g.name}: ${qty(g.value)}`).join('   ·   '), M, 70);
    }
    doc.setTextColor(120); doc.setFontSize(7);
    doc.text('Plan Budget Pro · SmartSet', M, H - 20);
    doc.text(`Pagina ${i} di ${n}`, W - M, H - 20, { align: 'right' });
  }

  doc.save(`${title.toLowerCase().replace(/\s+/g, '_')}_budget_completo.pdf`);
};
