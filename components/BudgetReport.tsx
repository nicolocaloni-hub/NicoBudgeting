import React, { useState } from 'react';
import { Category, Fringe, GlobalVar, Markup, ReportNotes } from '../types';
import { BudgetSummary, formatEUR } from '../utils/calculations';
import { readLocal, saveLocal } from '../utils/storage';

interface BudgetReportProps {
  projectId: string;
  projectTitle: string;
  categories: Category[];
  fringes: Fringe[];
  globals: GlobalVar[];
  markups: Markup[];
  availableBudget: string | null;
  summary: BudgetSummary;
  grandTotal: number;
  onBack: () => void;
}

const BudgetReport: React.FC<BudgetReportProps> = ({ projectId, projectTitle, categories, fringes, globals, markups, availableBudget, summary, grandTotal, onBack }) => {
  const STORAGE_KEY = `ncbp_reportNotes_${projectId}`;
  const [notes, setNotes] = useState<ReportNotes>(() => readLocal(STORAGE_KEY, { leftNote: '', rightNote: '' }));
  const [isSharing, setIsSharing] = useState(false);

  const saveNotes = (updated: Partial<ReportNotes>) => {
    const next = { ...notes, ...updated };
    setNotes(next);
    saveLocal(STORAGE_KEY, next);
  };

  // le librerie PDF pesano: si scaricano solo quando servono
  const handleClassic = async () => {
    try { (await import('../utils/exportClassicPdf')).exportClassicPdf({ title: projectTitle, categories, fringes, globals, summary }); }
    catch (e) { console.error('PDF', e); alert('Non riesco a creare il PDF. Controlla la connessione e riprova.'); }
  };
  const handlePrint = async () => {
    try { (await import('../utils/exportBudgetPdf')).exportBudgetPdf({
      productionTitle: projectTitle,
      version: "1.0",
      exportDate: new Date().toISOString(),
      includeCover: true,
      leftInfo: [{ label: 'Note Produzione', value: notes.leftNote }],
      rightInfo: [{ label: 'Note Finanziarie', value: notes.rightNote }],
      categories,
      fringes,
      summary
    }); }
    catch (e) { console.error('PDF', e); alert('Non riesco a creare il PDF. Controlla la connessione e riprova.'); }
  };

  const handleShare = async () => {
    try {
      setIsSharing(true);
      const { collection, addDoc, serverTimestamp } = await import('firebase/firestore/lite');
      const { db } = await import('../firebase');
      
      // Salva il budget su Firestore
      const docRef = await addDoc(collection(db, 'shared_budgets'), {
        title: projectTitle,
        categories: JSON.stringify(categories),
        fringes: JSON.stringify(fringes),
        // globali/maggiorazioni dentro notes: le regole Firestore ammettono solo questi campi
        notes: JSON.stringify({ ...notes, _settings: { globals, markups, availableBudget } }),
        createdAt: serverTimestamp()
      });

      // Crea il link di condivisione
      const shareUrl = new URL(window.location.href);
      shareUrl.searchParams.set('sharedId', docRef.id);

      if (navigator.share) {
        await navigator.share({
          title: `Budget: ${projectTitle}`,
          text: `Ecco il budget per ${projectTitle}. Totale stimato: ${grandTotal.toLocaleString('it-IT')}€`,
          url: shareUrl.toString(),
        });
      } else {
        // Fallback: copia negli appunti
        await navigator.clipboard.writeText(shareUrl.toString());
        alert("Link copiato negli appunti!");
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return; // ha chiuso il pannello di condivisione
      console.error("Errore condivisione:", err);
      alert("Si è verificato un errore durante la condivisione.");
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="bg-white min-h-full w-full overflow-x-hidden relative">
      {/* Report Header for screen only */}
      <div className="bg-slate-50 border-b border-slate-100 px-3 md:px-8 py-3 flex items-center justify-between sticky top-0 z-40 print:hidden">
        <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
          <button 
            onClick={onBack} 
            aria-label="Torna all'editor"
            className="p-2 shrink-0 hover:bg-white rounded-xl text-slate-400 transition-all border border-transparent hover:border-slate-200"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h2 className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest truncate">Anteprima Report</h2>
        </div>
        
        <div className="flex items-center gap-2 shrink-0 ml-2">
          <button
            onClick={handleClassic}
            title="Top sheet e dettaglio di ogni conto, impaginazione classica"
            className="h-10 px-3 flex items-center gap-2 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-700"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
            <span className="hidden sm:inline">Budget completo</span>
          </button>
          <button
            onClick={handleShare}
            disabled={isSharing}
            title="Condividi Budget"
            aria-label="Condividi Budget"
            className="w-10 h-10 flex items-center justify-center bg-white text-indigo-600 border border-indigo-100 rounded-xl shadow-sm hover:bg-indigo-50 transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100"
          >
            {isSharing ? (
              <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
            )}
          </button>
          <button 
            onClick={handlePrint} 
            title="Esporta / Stampa PDF"
            aria-label="Esporta / Stampa PDF"
            className="w-10 h-10 flex items-center justify-center bg-indigo-600 text-white rounded-xl shadow-xl shadow-indigo-100 hover:bg-indigo-500 transition-all active:scale-95"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
          </button>
        </div>
      </div>

      {/* Contenitore Foglio Report */}
      <div className="px-4 py-8 md:p-12 w-full max-w-[900px] mx-auto space-y-8 md:space-y-12 print:p-0 print:max-w-none print:w-full overflow-x-hidden">
        
        {/* Intestazione Documento */}
        <div className="flex flex-col md:flex-row justify-between items-start border-b-4 border-slate-900 pb-8 gap-6 w-full">
          <div className="space-y-4 w-full md:w-auto flex-1">
             <div className="flex flex-col">
               <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.3em] mb-1">Budget Top Sheet</span>
               <h1 className="text-2xl md:text-5xl font-black text-slate-900 uppercase tracking-tighter leading-tight break-words">
                 {projectTitle}
               </h1>
             </div>
             <div className="flex flex-wrap gap-4 md:gap-8 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
               <span>Versione: 1.0</span>
               <span>Data Export: {new Date().toLocaleDateString('it-IT')}</span>
             </div>
          </div>
          <div className="text-left md:text-right w-full md:w-auto shrink-0">
             <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Estimated Budget</span>
             <span className="text-2xl md:text-4xl font-black text-indigo-600 mono-font break-all whitespace-normal">
                {grandTotal.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })}
             </span>
          </div>
        </div>

        {/* Note Panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 w-full">
          <div className="space-y-2 w-full">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest print:hidden px-1">Note Produzione (SX)</label>
            <textarea 
              value={notes.leftNote} 
              onChange={(e) => saveNotes({ leftNote: e.target.value })}
              placeholder="Note aggiuntive..."
              className="w-full min-h-[100px] p-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-medium text-slate-600 focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-inner print:bg-transparent print:border-none print:p-0 print:shadow-none resize-none"
            />
          </div>
          <div className="space-y-2 w-full">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest print:hidden px-1">Note Finanziarie (DX)</label>
            <textarea 
              value={notes.rightNote} 
              onChange={(e) => saveNotes({ rightNote: e.target.value })}
              placeholder="Dettagli finanziari..."
              className="w-full min-h-[100px] p-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-medium text-slate-600 focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-inner print:bg-transparent print:border-none print:p-0 print:shadow-none resize-none"
            />
          </div>
        </div>

        {/* Top sheet per sezioni */}
        <div className="w-full">
          <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">Top sheet</h3>
          {summary.sections.filter(s => s.categories.length).map(sec => (
            <div key={sec.key} className="mt-4">
              <div className="flex items-center gap-2 py-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: sec.color }} />
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">{sec.label}</span>
                <span className="ml-auto font-mono tabular-nums text-sm font-semibold">{formatEUR(sec.total)}</span>
              </div>
              {sec.categories.map(cat => (
                <div key={cat.id} className="flex justify-between gap-3 py-1.5 border-b border-slate-100 text-sm">
                  <span className="min-w-0 truncate"><span className="font-mono text-xs text-slate-400 mr-3">{cat.code}</span><span className={cat.total > 0 ? 'text-slate-900' : 'text-slate-400'}>{cat.name}</span></span>
                  <span className={`font-mono tabular-nums shrink-0 ${cat.total > 0 ? 'text-slate-900' : 'text-slate-300'}`}>{formatEUR(cat.total)}</span>
                </div>
              ))}
            </div>
          ))}
          <div className="mt-6 border-t-2 border-slate-900 text-sm">
            <div className="flex justify-between py-2 font-medium"><span>Totale costi (oneri inclusi)</span><span className="font-mono tabular-nums">{formatEUR(summary.net)}</span></div>
            {summary.markups.map(m => (
              <div key={m.id} className="flex justify-between py-1.5 text-slate-500"><span>{m.name} · {(m.rate * 100).toLocaleString('it-IT')}%</span><span className="font-mono tabular-nums">{formatEUR(m.amount)}</span></div>
            ))}
            <div className="flex justify-between py-3 px-3 mt-1 bg-slate-900 text-white font-semibold"><span>Totale generale</span><span className="font-mono tabular-nums">{formatEUR(summary.grandTotal)}</span></div>
            {summary.variance !== null && (
              <div className={`flex justify-between py-2 px-3 font-medium ${summary.variance < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                <span>{summary.variance < 0 ? 'Sforamento' : 'Margine'} su budget disponibile {formatEUR(summary.available || 0, 0)}</span>
                <span className="font-mono tabular-nums">{formatEUR(Math.abs(summary.variance))}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Report */}
        <div className="pt-8 md:pt-12 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-6 text-center md:text-left w-full">
          <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.2em] leading-relaxed">
            Generated by <a 
              href="https://www.instagram.com/_smartset_?igsh=MXA1YWN5ZnFlejJsbA==" 
              target="_blank" 
              rel="noopener noreferrer"
              className="no-underline text-inherit cursor-pointer"
            >SmartSet</a> • Cinematographic Production Ecosystem
          </p>
          <div className="flex gap-4">
            <div className="w-12 h-1 bg-slate-100 rounded-full"></div>
            <div className="w-12 h-1 bg-indigo-100 rounded-full"></div>
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body { background: white !important; overflow: visible !important; }
          .print\\:hidden { display: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print\\:border-none { border: none !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:max-w-none { max-width: none !important; }
          .print\\:w-full { width: 100% !important; }
          @page { margin: 1.5cm; }
          * { -webkit-print-color-adjust: exact !important; color-adjust: exact !important; }
        }
      `}} />
    </div>
  );
};

export default BudgetReport;