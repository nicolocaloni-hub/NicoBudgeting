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

export async function pullAll(): Promise<CloudRow[]> {
  const { data, error } = await supabase.from(TABLE).select('project_id,kind,name,total,data,updated_at').order('updated_at', { ascending: false });
  fail(error);
  return (data || []) as CloudRow[];
}

export async function fetchRow(projectId: string): Promise<CloudRow | null> {
  const { data, error } = await supabase.from(TABLE).select('project_id,kind,name,total,data,updated_at').eq('project_id', projectId).maybeSingle();
  fail(error);
  return (data as CloudRow) || null;
}

export type PushResult = { ok: true; at: string } | { ok: false; remote: CloudRow };

/**
 * Salva solo se la riga online è ancora quella vista l'ultima volta (knownAt = updated_at noto).
 * Se un altro dispositivo l'ha cambiata nel frattempo restituisce la versione online, senza sovrascriverla.
 */
export async function pushGuarded(row: Omit<CloudRow, 'updated_at'>, knownAt: string | null): Promise<PushResult> {
  const at = new Date().toISOString();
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
    .eq('project_id', row.project_id).eq('updated_at', knownAt).select('updated_at');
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
  fail((await supabase.from(TABLE).update({ name }).eq('project_id', projectId)).error);
}

export async function deleteRow(projectId: string): Promise<void> {
  fail((await supabase.from(TABLE).delete().eq('project_id', projectId)).error);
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
