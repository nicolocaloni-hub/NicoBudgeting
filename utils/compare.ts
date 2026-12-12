import type { Category } from '../types';

export type DiffStatus = 'same' | 'changed' | 'added' | 'removed';
export interface DiffRow { key: string; catCode: string; code: string; name: string; before: number; after: number; diff: number; status: DiffStatus }
export interface CategoryDiff extends DiffRow { accounts: DiffRow[] }

const r2 = (n: number) => Math.round(n * 100) / 100;
const status = (b: number | null, a: number | null): DiffStatus =>
  b === null ? 'added' : a === null ? 'removed' : Math.abs(a - b) < 0.005 ? 'same' : 'changed';

/** Confronta due budget conto per conto, abbinando per codice (prima = versione, dopo = budget attuale). */
export const compareBudgets = (before: Category[], after: Category[]): CategoryDiff[] => {
  const codes = [...new Set([...before, ...after].map(c => c.code))].sort((x, y) => (parseInt(x) || 0) - (parseInt(y) || 0));
  return codes.map(code => {
    const b = before.find(c => c.code === code), a = after.find(c => c.code === code);
    const accCodes = [...new Set([...(b?.accounts || []), ...(a?.accounts || [])].map(x => x.code))].sort();
    const accounts = accCodes.map(ac => {
      const ba = b?.accounts.find(x => x.code === ac), aa = a?.accounts.find(x => x.code === ac);
      const bt = ba ? ba.total : null, at = aa ? aa.total : null;
      return { key: `${code}/${ac}`, catCode: code, code: ac, name: (aa || ba)!.name, before: bt ?? 0, after: at ?? 0,
        diff: r2((at ?? 0) - (bt ?? 0)), status: status(bt, at) };
    });
    const bt = b ? b.total : null, at = a ? a.total : null;
    return { key: code, catCode: code, code, name: (a || b)!.name, before: bt ?? 0, after: at ?? 0, diff: r2((at ?? 0) - (bt ?? 0)),
      status: status(bt, at) === 'same' && accounts.some(x => x.status !== 'same') ? 'changed' : status(bt, at), accounts };
  });
};
