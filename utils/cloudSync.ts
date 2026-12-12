// Regole pure di sincronizzazione (nessuna rete): testate in cloudSync.test.ts
/** FNV-1a sul testo JSON: serve solo a capire se il budget è cambiato su questo dispositivo. */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `${(h >>> 0).toString(16)}:${text.length}`;
}

export interface SyncMeta { at: string; hash: string }
export type SyncDecision = 'none' | 'push' | 'apply' | 'adopt' | 'conflict';

/**
 * Cosa fare col budget aperto, confrontando questo dispositivo con la riga online.
 * meta = ultimo stato sincronizzato qui (updated_at online e impronta del contenuto).
 */
export function decideSync(localHash: string, meta: SyncMeta | undefined, remote: { at: string; hash: string } | undefined): SyncDecision {
  if (!remote) return 'push';   // mai salvato o eliminato altrove: lo (ri)crea
  if (!meta) return remote.hash === localHash ? 'adopt' : 'conflict';
  const changedHere = meta.hash !== localHash;
  const changedThere = remote.at !== meta.at;
  if (!changedHere) return changedThere ? 'apply' : 'none';
  return changedThere ? 'conflict' : 'push';
}
