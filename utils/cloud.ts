import { createClient, type Session } from '@supabase/supabase-js';

/**
 * Account SmartSet facoltativo: stesso progetto Supabase di RunSet e Scheduling Pro.
 * Senza account il budget resta su questo dispositivo. La chiave publishable è pubblica
 * per design: le policy RLS di budget_projects limitano ogni utente alle sue righe.
 */
const SUPABASE_URL = 'https://fkgyrjmgyipazskqnxwd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_5QvKJlW0lDFmcmeqwMIjog_atOpG4Ar';
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: false, persistSession: true, storageKey: 'smartset-auth' },
});

const TABLE = 'budget_projects';

export type CloudKind = 'budget' | 'version';
export interface CloudRow {
  project_id: string;
  /** proprietario della riga; presente se letto con pullAll */
  user_id?: string;
  /** budget di un altro utente condiviso con me */
  owner?: { id: string; role: 'view' | 'edit'; email: string };
  kind: CloudKind;
  name: string;
  total: number;
  data: unknown;
  updated_at: string;
}

const authError = (message: string) => {
  if (/invalid login credentials/i.test(message)) return 'Email o password non corretti.';
  if (/already registered|already been registered/i.test(message)) return 'Esiste già un account con questa email: accedi.';
  if (/password should be at least|weak password/i.test(message)) return 'La password deve avere almeno 8 caratteri, con lettere e numeri.';
  if (/email not confirmed/i.test(message)) return 'Conferma prima l’indirizzo email dal link che ti abbiamo inviato.';
  if (/rate limit/i.test(message)) return 'Troppi tentativi. Riprova tra qualche minuto.';
  if (/fetch|network/i.test(message)) return 'Connessione assente. Riprova quando sei online.';
  return message;
};
const fail = (error: { message: string } | null) => { if (error) throw new Error(authError(error.message)); };

export async function currentSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session && !data.session.user.is_anonymous ? data.session : null;
}

export async function signIn(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  fail(error);
  return data.session!;
}

/** null = l'account va confermato dal link nell'email. */
export async function signUp(email: string, password: string): Promise<Session | null> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password,
    options: { emailRedirectTo: `${window.location.origin}/?sb_confirmed=1` } });
  fail(error);
  return data.session;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/?sb_recovery=1` });
  fail(error);
}

export async function signOut(): Promise<void> {
  fail((await supabase.auth.signOut()).error);
}

const myId = async () => (await supabase.auth.getSession()).data.session?.user.id || '';

/** Miei budget e versioni, più i budget che altri hanno condiviso con me (marcati con owner). */
export async function pullAll(): Promise<CloudRow[]> {
  const [me, rowsRes, sharesRes] = await Promise.all([
    myId(),
    supabase.from(TABLE).select('user_id,project_id,kind,name,total,data,updated_at').order('updated_at', { ascending: false }),
    supabase.from('budget_shares').select('owner_id,project_id,role,owner_email'),
  ]);
  fail(rowsRes.error); fail(sharesRes.error);
  const shares = (sharesRes.data || []) as { owner_id: string; project_id: string; role: 'view' | 'edit'; owner_email: string }[];
  return ((rowsRes.data || []) as CloudRow[]).map(r => {
    if (!r.user_id || r.user_id === me) return r;
    const s = shares.find(x => x.owner_id === r.user_id && x.project_id === r.project_id);
    return { ...r, owner: { id: r.user_id, role: s?.role || 'view', email: s?.owner_email || '' } };
  });
}

export async function fetchRow(projectId: string, ownerId?: string): Promise<CloudRow | null> {
  const { data, error } = await supabase.from(TABLE).select('project_id,kind,name,total,data,updated_at')
    .eq('user_id', ownerId || await myId()).eq('project_id', projectId).maybeSingle();
  fail(error);
  return (data as CloudRow) || null;
}

export type PushResult = { ok: true; at: string } | { ok: false; remote: CloudRow };

/**
 * Salva solo se la riga online è ancora quella vista l'ultima volta (knownAt = updated_at noto).
 * Se un altro dispositivo l'ha cambiata nel frattempo restituisce la versione online, senza sovrascriverla.
 */
export async function pushGuarded(row: Omit<CloudRow, 'updated_at'>, knownAt: string | null, ownerId?: string): Promise<PushResult> {
  const at = new Date().toISOString();
  if (ownerId) {
    // budget condiviso: si aggiorna solo la riga del proprietario, mai crearne una copia
    const { data, error } = await supabase.from(TABLE).update({ name: row.name, total: row.total, data: row.data, updated_at: at })
      .eq('user_id', ownerId).eq('project_id', row.project_id).eq('updated_at', knownAt || '').select('updated_at');
    fail(error);
    if (data && data.length) return { ok: true, at: (data[0] as { updated_at: string }).updated_at };
    const remote = await fetchRow(row.project_id, ownerId);
    if (!remote) throw new Error('Non hai più accesso a questo budget condiviso.');
    return { ok: false, remote };
  }
  if (!knownAt) {
    const { data, error } = await supabase.from(TABLE).insert({ ...row, updated_at: at }).select('updated_at').single();
    if (error?.code === '23505') {
      const remote = await fetchRow(row.project_id);
      if (remote) return { ok: false, remote };
    }
    fail(error);
    return { ok: true, at: (data as { updated_at: string }).updated_at };
  }
  const { data, error } = await supabase.from(TABLE).update({ ...row, updated_at: at })
    .eq('user_id', await myId()).eq('project_id', row.project_id).eq('updated_at', knownAt).select('updated_at');
  fail(error);
  if (data && data.length) return { ok: true, at: (data[0] as { updated_at: string }).updated_at };
  const remote = await fetchRow(row.project_id);
  // eliminato da un altro dispositivo: lo ricrea, i dati di questo dispositivo sono gli unici rimasti
  return remote ? { ok: false, remote } : pushGuarded(row, null);
}

/** Salvataggio senza controllo: solo per versioni congelate e per "sovrascrivi" scelto dall'utente. */
export async function pushRow(row: Omit<CloudRow, 'updated_at'>): Promise<string> {
  const { data, error } = await supabase.from(TABLE)
    .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'user_id,project_id' }).select('updated_at').single();
  fail(error);
  return (data as { updated_at: string }).updated_at;
}

export async function renameRow(projectId: string, name: string): Promise<void> {
  fail((await supabase.from(TABLE).update({ name }).eq('user_id', await myId()).eq('project_id', projectId)).error);
}

export async function deleteRow(projectId: string): Promise<void> {
  const me = await myId();
  fail((await supabase.from(TABLE).delete().eq('user_id', me).eq('project_id', projectId)).error);
  fail((await supabase.from('budget_shares').delete().eq('owner_id', me).eq('project_id', projectId)).error);
}

// --- Condivisione ---
export interface Share { email: string; role: 'view' | 'edit' }

export async function listShares(projectId: string): Promise<Share[]> {
  const { data, error } = await supabase.from('budget_shares').select('email,role').eq('owner_id', await myId()).eq('project_id', projectId).order('created_at');
  fail(error);
  return (data || []) as Share[];
}

export async function addShare(projectId: string, email: string, role: Share['role'], ownerEmail: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error('Indirizzo email non valido.');
  if (clean === ownerEmail.toLowerCase()) throw new Error('È il tuo indirizzo.');
  const { error } = await supabase.from('budget_shares')
    .upsert({ project_id: projectId, email: clean, role, owner_email: ownerEmail }, { onConflict: 'owner_id,project_id,email' });
  if (error?.code === '42501') throw new Error('Salva prima il budget online (un attimo dopo l\'accesso) e riprova.');
  fail(error);
}

export async function removeShare(projectId: string, email: string): Promise<void> {
  fail((await supabase.from('budget_shares').delete().eq('owner_id', await myId()).eq('project_id', projectId).eq('email', email)).error);
}

export async function updatePassword(password: string): Promise<void> {
  fail((await supabase.auth.updateUser({ password })).error);
}

/** Link dalle email (conferma o reset) tornano con ?code=: lo scambia per una sessione. */
export async function completeEmailLink(code: string): Promise<void> {
  // aperto in un altro browser lo scambio fallisce (manca il verifier PKCE): l'utente accede a mano
  await supabase.auth.exchangeCodeForSession(code).catch(() => {});
}


/** Piani di lavorazione dell'utente in Scheduling Pro (stesso account, tabella scheduling_projects). */
export async function listSchedules(): Promise<{ project_id: string; name: string; data: unknown; updated_at: string }[]> {
  const { data, error } = await supabase.from('scheduling_projects').select('project_id,name,data,updated_at')
    .eq('deleted', false).order('updated_at', { ascending: false });
  fail(error);
  return data || [];
}
