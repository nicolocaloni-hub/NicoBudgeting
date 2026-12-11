import React, { useState } from 'react';
import Modal from './Modal';
import { signIn, signUp, sendPasswordReset, updatePassword } from '../utils/cloud';

export interface CloudState {
  email: string | null;
  status: 'guest' | 'syncing' | 'synced' | 'error';
  error?: string;
}

interface Props {
  cloud: CloudState;
  recovery: boolean;
  onSignedIn: (email: string) => void;
  onSignOut: () => void;
  onClose: () => void;
}

const inputCls = 'mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40';
const STATUS: Record<CloudState['status'], string> = {
  guest: 'Non connesso', syncing: 'Salvataggio in corso…', synced: 'Tutto salvato online', error: 'Errore di salvataggio',
};

const AccountModal: React.FC<Props> = ({ cloud, recovery, onSignedIn, onSignOut, onClose }) => {
  const [mode, setMode] = useState<'in' | 'up' | 'reset' | 'newpass'>(recovery ? 'newpass' : 'in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const run = (fn: () => Promise<void>) => async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setInfo('');
    try { await fn(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  if (cloud.email && mode !== 'newpass') {
    return (
      <Modal onClose={onClose}>
        <h3 className="text-lg font-bold">Account SmartSet</h3>
        <p className="mt-1 text-sm text-slate-500">{cloud.email}</p>
        <p className={`mt-4 flex items-center gap-2 text-sm ${cloud.status === 'error' ? 'text-red-600' : 'text-slate-600'}`}>
          <span className={`w-2 h-2 rounded-full ${cloud.status === 'error' ? 'bg-red-500' : cloud.status === 'syncing' ? 'bg-amber-400' : 'bg-emerald-500'}`} />
          {STATUS[cloud.status]}
        </p>
        {cloud.error && <p className="mt-1 text-xs text-red-600">{cloud.error}</p>}
        <p className="mt-4 text-sm text-slate-500">I budget e le versioni salvate sono disponibili su ogni dispositivo con questo account. Lo stesso account vale per Scheduling Pro e RunSet.</p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100">Chiudi</button>
          <button onClick={onSignOut} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-700">Esci</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose}>
      <h3 className="text-lg font-bold">
        {mode === 'in' ? 'Accedi a SmartSet' : mode === 'up' ? 'Crea un account SmartSet' : mode === 'reset' ? 'Recupera la password' : 'Nuova password'}
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        {mode === 'newpass' ? 'Scegli la nuova password per il tuo account.' : 'Facoltativo: con l’account i budget sono salvati online e li ritrovi su ogni dispositivo.'}
      </p>

      <form className="mt-5 space-y-3" onSubmit={
        mode === 'in' ? run(async () => { const s = await signIn(email, password); onSignedIn(s.user.email || email); onClose(); })
        : mode === 'up' ? run(async () => {
            const s = await signUp(email, password);
            if (s) { onSignedIn(s.user.email || email); onClose(); }
            else setInfo('Ti abbiamo mandato un’email: apri il link per confermare l’account, poi accedi.');
          })
        : mode === 'reset' ? run(async () => { await sendPasswordReset(email); setInfo('Se l’indirizzo ha un account, ti arriva un’email con il link per cambiare password.'); })
        : run(async () => { await updatePassword(password); setInfo('Password aggiornata.'); setMode('in'); })
      }>
        {mode !== 'newpass' && (
          <label className="block text-xs font-medium text-slate-500">Email
            <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={inputCls} />
          </label>
        )}
        {mode !== 'reset' && (
          <label className="block text-xs font-medium text-slate-500">Password
            <input type="password" required minLength={8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              value={password} onChange={e => setPassword(e.target.value)} className={inputCls} />
          </label>
        )}
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        {info && <p className="text-sm text-emerald-700" role="status">{info}</p>}
        <button type="submit" disabled={busy} className="w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60">
          {busy ? 'Attendi…' : mode === 'in' ? 'Accedi' : mode === 'up' ? 'Crea account' : mode === 'reset' ? 'Invia link' : 'Salva password'}
        </button>
      </form>

      {mode !== 'newpass' && (
        <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
          <button onClick={() => { setMode(mode === 'up' ? 'in' : 'up'); setError(''); setInfo(''); }} className="text-indigo-600 font-medium">
            {mode === 'up' ? 'Hai già un account? Accedi' : 'Crea un account'}
          </button>
          {mode !== 'reset' && <button onClick={() => { setMode('reset'); setError(''); setInfo(''); }} className="text-slate-500">Password dimenticata?</button>}
        </div>
      )}
    </Modal>
  );
};

export default AccountModal;
