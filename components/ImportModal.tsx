import React, { useState } from 'react';
import Modal from './Modal';
import { GlobalVar } from '../types';
import { parseCsv, parseRows, mergeImport, ImportResult, ImportedLine } from '../utils/importBudget';
import { recalculateBudget, formatEUR } from '../utils/calculations';

interface Props {
  globals: GlobalVar[];
  onImport: (lines: ImportedLine[], mode: 'replace' | 'append') => void;
  onClose: () => void;
}

const ImportModal: React.FC<Props> = ({ globals, onImport, onClose }) => {
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<'replace' | 'append'>('replace');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const read = async (file: File) => {
    setBusy(true); setError(''); setResult(null); setFileName(file.name);
    try {
      let rows: unknown[][];
      if (/\.csv$|\.txt$/i.test(file.name)) rows = parseCsv(await file.text());
      else if (/\.xlsx$/i.test(file.name)) rows = await (await import('read-excel-file')).default(file);
      else throw new Error('Formato non supportato: usa un file .xlsx o .csv. Da un vecchio .xls salva prima come .xlsx.');
      setResult(parseRows(rows as Parameters<typeof parseRows>[0]));
    } catch (e) {
      setError((e as Error).message || 'File non leggibile.');
    } finally { setBusy(false); }
  };

  const preview = result && result.lines.length ? recalculateBudget(mergeImport([], result.lines, 'append'), globals, []) : [];
  const accounts = preview.reduce((t, c) => t + c.accounts.length, 0);
  const total = preview.reduce((t, c) => t + c.total, 0);

  return (
    <Modal onClose={onClose}>
      <h3 className="text-lg font-bold">Importa da Excel o CSV</h3>
      <p className="mt-1 text-sm text-slate-500">
        Servono le colonne Conto, Descrizione, Q.tà, Unità, X e Tariffa (oppure Totale), anche in inglese come negli export di Movie Magic.
        Le voci vanno nei conti con lo stesso codice; i conti che mancano vengono creati.
      </p>
      <label className="mt-4 flex items-center justify-center h-24 rounded-xl border-2 border-dashed border-slate-300 text-sm text-slate-500 cursor-pointer hover:bg-slate-50">
        <input type="file" accept=".xlsx,.csv,.txt" className="sr-only" onChange={e => e.target.files?.[0] && read(e.target.files[0])} />
        {busy ? 'Lettura…' : fileName || 'Scegli un file .xlsx o .csv'}
      </label>
      {error && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}
      {result && (
        <div className="mt-4 space-y-3 text-sm">
          {result.lines.length > 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2">
              <b>{result.lines.length}</b> voci in <b>{accounts}</b> conti, totale senza oneri <b className="font-mono">{formatEUR(total, 0)}</b>.
            </p>
          ) : null}
          {result.warnings.map(w => <p key={w} className="text-xs text-amber-700">{w}</p>)}
          {result.lines.length > 0 && (
            <fieldset className="space-y-1">
              <label className="flex items-start gap-2"><input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} className="mt-1" />
                <span><b>Sostituisci</b> le voci dei conti presenti nel file<span className="block text-xs text-slate-500">Per passare un budget da un altro programma.</span></span></label>
              <label className="flex items-start gap-2"><input type="radio" checked={mode === 'append'} onChange={() => setMode('append')} className="mt-1" />
                <span><b>Aggiungi</b> in coda alle voci esistenti</span></label>
            </fieldset>
          )}
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100">Annulla</button>
        <button disabled={!result?.lines.length} onClick={() => { onImport(result!.lines, mode); onClose(); }}
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40">Importa</button>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">Prima di importare il budget attuale viene salvato come versione in archivio. Gli oneri non vengono importati: assegnali dopo.</p>
    </Modal>
  );
};

export default ImportModal;
