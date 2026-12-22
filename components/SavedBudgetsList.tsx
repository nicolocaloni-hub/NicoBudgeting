import React, { useRef, useState } from 'react';
import { ArchiveEntry } from '../types';
import { formatEUR } from '../utils/calculations';

interface SavedBudgetsListProps {
  archive: ArchiveEntry[];
  signedIn: boolean;
  onLoad: (entry: ArchiveEntry) => void;
  onRename: (id: string, newTitle: string) => void;
  onDelete: (id: string) => void;
  onOpenAccount: () => void;
  onCompare: (entry: ArchiveEntry) => void;
  onBack: () => void;
  onBackup: () => void;
  onRestore: (file: File) => void;
}

const SavedBudgetsList: React.FC<SavedBudgetsListProps> = ({ archive, signedIn, onLoad, onRename, onDelete, onOpenAccount, onCompare, onBackup, onRestore }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempTitle, setTempTitle] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const budgets = archive.filter(a => a.kind === 'budget' && !a.ownerId);
  const shared = archive.filter(a => a.kind === 'budget' && a.ownerId);
  const versions = archive.filter(a => a.kind !== 'budget');

  const confirmRename = (id: string) => {
    if (tempTitle.trim()) onRename(id, tempTitle.trim());
    setEditingId(null);
  };

  const row = (entry: ArchiveEntry) => (
    <div className="group flex items-center gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60">
      <div className="flex-1 min-w-0">
        {editingId === entry.id ? (
          <input autoFocus value={tempTitle} onChange={e => setTempTitle(e.target.value)} aria-label="Nuovo nome"
            onKeyDown={e => { if (e.key === 'Enter') confirmRename(entry.id); if (e.key === 'Escape') setEditingId(null); }} onBlur={() => confirmRename(entry.id)}
            className="w-full rounded-md border border-indigo-300 px-2 py-1 text-sm font-semibold outline-none" />
        ) : (
          <div className="text-sm font-semibold truncate">{entry.title}</div>
        )}
        <div className="text-xs text-slate-400">{entry.ownerId ? `${entry.ownerEmail || 'Condiviso'} · ${entry.role === 'edit' ? 'può modificare' : 'sola lettura'} · ` : ''}{entry.date}</div>
      </div>
      <span className="font-mono tabular-nums text-sm text-slate-700 shrink-0">{formatEUR(entry.total, 0)}</span>
      <div className="flex items-center gap-1 shrink-0">
        <button onClick={() => onCompare(entry)} className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50" title="Confronta col budget attuale">Confronta</button>
        <button onClick={() => onLoad(entry)} className="px-3 py-1.5 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-700">Apri</button>
        {!entry.ownerId && <>
        <button onClick={() => { setEditingId(entry.id); setTempTitle(entry.title); }} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" aria-label={`Rinomina ${entry.title}`} title="Rinomina">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15.232 5.232l3.536 3.536M4 20h4L18.5 9.5a2.5 2.5 0 00-3.536-3.536L4.5 16.5 4 20z" /></svg>
        </button>
        <button onClick={() => onDelete(entry.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" aria-label={`Elimina ${entry.title}`} title="Elimina">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
        </button>
        </>}
      </div>
    </div>
  );

  const section = (title: string, desc: string, items: ArchiveEntry[], empty: string) => (
    <section>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-sm text-slate-500">{desc}</p>
      <div className="mt-3 bg-white rounded-xl border border-slate-200 overflow-hidden">
        {items.length ? items.map(e => <React.Fragment key={e.id}>{row(e)}</React.Fragment>) : <p className="px-4 py-6 text-sm text-slate-400 text-center">{empty}</p>}
      </div>
    </section>
  );

  return (
    <div className="max-w-3xl mx-auto px-3 md:px-6 py-6 space-y-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Archivio</h1>
        <p className="text-sm text-slate-500">{signedIn ? 'Salvato nel tuo account SmartSet: lo ritrovi su ogni dispositivo.' : 'Salvato solo in questo browser.'}</p>
      </div>

      {!signedIn && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-wrap items-center gap-3">
          <span className="flex-1 min-w-[200px]">Se svuoti la cache o cambi dispositivo perdi questi budget. Con un account SmartSet gratuito restano salvati online.</span>
          <button onClick={onOpenAccount} className="px-3 py-1.5 rounded-lg bg-amber-900 text-white font-medium">Salva online</button>
        </div>
      )}

      {(signedIn || budgets.length > 0) && section("Altri budget", "Progetti vivi: riaprendoli continui a modificarli.", budgets, "Nessun altro budget. Con «Nuovo budget» quello attuale resta qui.")}
      {signedIn && shared.length > 0 && section("Condivisi con me", "Budget di altri account SmartSet. Chi lo possiede decide se puoi modificarlo.", shared, "")}
      {section("Versioni salvate", "Copie congelate (es. versione inviata alla Film Commission). Aprirne una crea una copia modificabile.", versions, "Nessuna versione. Usa «Salva versione» nel menu.")}

      <section>
        <h2 className="text-base font-semibold">Backup su file</h2>
        <p className="text-sm text-slate-500">Un file con budget, versioni e cashflow di questo browser. Utile per cambiare dispositivo o tenerne una copia tua.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={onBackup} className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-700">Scarica backup</button>
          <button onClick={() => fileRef.current?.click()} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50">Ripristina da file</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="File di backup"
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onRestore(f); }} />
        </div>
      </section>
    </div>
  );
};

export default SavedBudgetsList;
