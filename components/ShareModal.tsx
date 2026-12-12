import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { listShares, addShare, removeShare, Share } from '../utils/cloud';

interface Props {
  projectId: string;
  projectTitle: string;
  ownerEmail: string;
  onClose: () => void;
}

const ShareModal: React.FC<Props> = ({ projectId, projectTitle, ownerEmail, onClose }) => {
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Share['role']>('view');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { listShares(projectId).then(setShares).catch(e => setError(e.message)); }, [projectId]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); setShares(await listShares(projectId)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal onClose={onClose}>
      <h3 className="text-lg font-bold">Condividi «{projectTitle}»</h3>
      <p className="mt-1 text-sm text-slate-500">
        Chi inviti lo trova in Archivio → «Condivisi con me» dopo aver fatto l'accesso a SmartSet con quell'indirizzo, confermato.
        Non mandiamo email: avvisalo tu.
      </p>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); run(async () => { await addShare(projectId, email, role, ownerEmail); setEmail(''); }); }}>
        <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="email@esempio.it" aria-label="Email da invitare"
          className="flex-1 min-w-[180px] h-9 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40" />
        <select value={role} onChange={e => setRole(e.target.value as Share['role'])} aria-label="Permesso" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm">
          <option value="view">Sola lettura</option>
          <option value="edit">Può modificare</option>
        </select>
        <button type="submit" disabled={busy} className="h-9 px-4 rounded-lg bg-indigo-600 text-white text-sm font-semibold disabled:opacity-60">Invita</button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600" role="alert">{error}</p>}
      <div className="mt-4 rounded-xl border border-slate-200 divide-y divide-slate-100">
        {shares === null && <p className="px-3 py-3 text-sm text-slate-400">Caricamento…</p>}
        {shares?.length === 0 && <p className="px-3 py-3 text-sm text-slate-400">Non è condiviso con nessuno.</p>}
        {shares?.map(s => (
          <div key={s.email} className="flex items-center gap-2 px-3 py-2 text-sm">
            <span className="flex-1 truncate">{s.email}</span>
            <select value={s.role} disabled={busy} aria-label={`Permesso di ${s.email}`} onChange={e => run(() => addShare(projectId, s.email, e.target.value as Share['role'], ownerEmail))}
              className="h-8 rounded-md border border-slate-200 bg-white px-1 text-xs">
              <option value="view">Sola lettura</option>
              <option value="edit">Può modificare</option>
            </select>
            <button disabled={busy} onClick={() => run(() => removeShare(projectId, s.email))} className="h-8 px-2 rounded-md text-xs text-slate-500 hover:text-red-600 hover:bg-red-50">Rimuovi</button>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-slate-400">Chi può modificare lavora sullo stesso budget: se modificate insieme, l'app chiede quale versione tenere. Il consuntivo fa parte del budget ed è visibile a chi ha accesso; le versioni in archivio restano solo tue.</p>
      <div className="mt-5 flex justify-end">
        <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100">Chiudi</button>
      </div>
    </Modal>
  );
};

export default ShareModal;
