/** Chiavi di Plan Budget Pro e Cashflow Daily in localStorage. La sessione dell'account resta fuori dal backup. */
const PREFIXES = ['nicobudget_', 'nccf_', 'ncbp_'];
const SKIP = ['nicobudget_sync_v1']; // stato di sincronizzazione: vale solo per questo dispositivo
const isOurs = (k: string) => PREFIXES.some(p => k.startsWith(p)) && !SKIP.includes(k);

/** Scrive in localStorage; false se lo spazio è finito o il browser lo vieta. */
export const saveLocal = (key: string, value: unknown): boolean => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
};

/** Legge un JSON; se manca o è danneggiato restituisce il valore di riserva. */
export const readLocal = <T,>(key: string, fallback: T): T => {
  try { return (JSON.parse(localStorage.getItem(key) || 'null') as T | null) ?? fallback; } catch { return fallback; }
};

export const exportBackup = (): string => {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (isOurs(k)) data[k] = localStorage.getItem(k)!;
  }
  return JSON.stringify({ app: 'plan-budget-pro', version: 1, exportedAt: new Date().toISOString(), data }, null, 1);
};

/**
 * Ripristina un backup. Il budget aperto e i dati con la stessa chiave vengono sostituiti; l'archivio viene unito.
 * Se qualcosa va storto rimette tutto com'era.
 */
export const importBackup = (text: string): number => {
  let raw: { app?: string; data?: Record<string, unknown> };
  try { raw = JSON.parse(text); } catch { throw new Error('Il file non è leggibile.'); }
  const entries = Object.entries(raw?.data || {}).filter((e): e is [string, string] => isOurs(e[0]) && typeof e[1] === 'string');
  if (raw?.app !== 'plan-budget-pro' || !entries.length) throw new Error('Questo file non è un backup di Plan Budget Pro.');
  for (const [k, v] of entries) { try { JSON.parse(v); } catch { throw new Error(`Backup danneggiato (${k}).`); } }

  const before = new Map(entries.map(([k]) => [k, localStorage.getItem(k)]));
  try {
    for (const [k, v] of entries) localStorage.setItem(k, k === 'nicobudget_archive_v1' ? mergeArchive(v, before.get(k) ?? null) : v);
  } catch {
    // prima libera lo spazio, poi rimette i valori di partenza: insieme ci stavano già
    for (const k of before.keys()) localStorage.removeItem(k);
    for (const [k, v] of before) if (v !== null) localStorage.setItem(k, v);
    throw new Error('Spazio del browser esaurito: il backup non è stato ripristinato.');
  }
  return entries.length;
};

const mergeArchive = (incoming: string, current: string | null): string => {
  const add = JSON.parse(incoming) as { id: string }[];
  let mine: { id: string }[] = [];
  try { mine = JSON.parse(current || '[]'); } catch { /* archivio illeggibile: resta quello del backup */ }
  const ids = new Set(add.map(e => e.id));
  return JSON.stringify([...add, ...mine.filter(e => !ids.has(e.id))]);
};

export const downloadText = (text: string, fileName: string, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // Safari legge il file dopo il click
};
