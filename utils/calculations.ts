import type { GlobalVar, Fringe, BudgetLine, Category, Markup } from '../types';

/**
 * Normalizza un numero scritto all'italiana o all'inglese.
 * "1.500,50" -> 1500.5 · "1500,5" -> 1500.5 · "1.500" -> 1500 · "1.5" -> 1.5
 */
const parseNumberToken = (tok: string): number => {
  let t = tok;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = parseFloat(t);
  return isNaN(n) ? 0 : n;
};

/**
 * Valuta un'espressione: numeri, variabili globali, + - * / x ( ) e %.
 * Esempi: "5", "1.200,50", "SETTIMANE*5", "(6+2)*1,5", "10%".
 * Nessun eval: parser ricorsivo. Campo vuoto -> 0, input non valido -> null.
 */
export const tryEvaluate = (input: string | number, globals: GlobalVar[]): number | null => {
  if (typeof input === 'number') return isFinite(input) ? input : null;
  // "3x5" / "3 × 5" -> moltiplicazione
  const src = (input || '').trim().replace(/^=/, '').replace(/(\d|\))\s*[xX×]\s*(?=[\d(A-Za-z_])/g, '$1*').replace(/\s+[xX×]\s+|×/g, '*');
  if (!src) return 0;

  const tokens = src.match(/\d[\d.,]*|[A-Za-zÀ-ÿ_][\wÀ-ÿ]*|[-+*/()%]/g);
  if (!tokens) return null;
  let i = 0;
  const peek = () => tokens[i];
  const next = () => tokens[i++];
  const isMul = (t?: string) => t === '*' || t === '/';

  const primary = (): number => {
    const t = next();
    if (t === undefined) throw new Error('fine');
    if (t === '(') { const v = expr(); if (next() !== ')') throw new Error(')'); return v; }
    if (t === '-') return -primary();
    if (t === '+') return primary();
    if (/^\d/.test(t)) return parseNumberToken(t);
    const g = globals.find(gl => gl.name.toUpperCase() === t.toUpperCase());
    if (g) return g.value;
    throw new Error('sconosciuto: ' + t);
  };
  const postfix = (): number => {
    let v = primary();
    while (peek() === '%') { next(); v = v / 100; }
    return v;
  };
  const term = (): number => {
    let v = postfix();
    while (isMul(peek())) {
      const op = next();
      const r = postfix();
      v = op === '/' ? (r === 0 ? 0 : v / r) : v * r;
    }
    return v;
  };
  const expr = (): number => {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };

  try {
    const v = expr();
    return i === tokens.length && isFinite(v) ? v : null;
  } catch {
    return null;
  }
};

/** Come tryEvaluate, ma un input non valido vale 0. */
export const evaluate = (input: string | number, globals: GlobalVar[]): number => tryEvaluate(input, globals) ?? 0;

/** Vero se il campo è una formula o una variabile, non un numero semplice. */
export const isFormula = (val: string): boolean => /[A-Za-z_()*/+×%]|\d\s*-/.test((val || '').trim());

/** Compatibilità con il codice esistente. */
export const parseValue = evaluate;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Totale riga = Q.tà × X × Tariffa + oneri (con eventuale massimale per onere). */
export const calculateLine = (line: BudgetLine, globals: GlobalVar[], fringes: Fringe[]) => {
  const qty = (line.amount || '').trim() === '' ? 0 : evaluate(line.amount, globals);
  const x = (line.multiplierX || '').trim() === '' ? 1 : evaluate(line.multiplierX, globals);
  const rate = evaluate(line.rate, globals);
  const subtotal = qty * x * rate;
  const fringeTotal = (line.fringeIds || []).reduce((acc, fid) => {
    const f = fringes.find(fr => fr.id === fid);
    if (!f) return acc;
    const base = f.cap && f.cap > 0 ? Math.min(subtotal, f.cap) : subtotal;
    return acc + base * f.rate;
  }, 0);
  return { subtotal, fringeTotal, total: subtotal + fringeTotal };
};

export const calculateLineTotal = (line: BudgetLine, globals: GlobalVar[], fringes: Fringe[]) =>
  calculateLine(line, globals, fringes).total;

/** Ricalcola l'intera gerarchia in modo immutabile. */
export const recalculateBudget = (categories: Category[], globals: GlobalVar[], fringes: Fringe[]): Category[] =>
  categories.map(cat => {
    const accounts = cat.accounts.map(acc => {
      const lines = acc.lines.map(line => {
        const r = calculateLine(line, globals, fringes);
        return { ...line, total: round2(r.total), fringeTotal: round2(r.fringeTotal) };
      });
      return { ...acc, lines, total: round2(lines.reduce((s, l) => s + l.total, 0)) };
    });
    return { ...cat, accounts, total: round2(accounts.reduce((s, a) => s + a.total, 0)) };
  });

/** Sezioni del top sheet, derivate dal codice categoria (piano dei conti standard). */
export type SectionKey = 'atl' | 'prod' | 'post' | 'other';
export const SECTIONS: { key: SectionKey; label: string; short: string; color: string }[] = [
  { key: 'atl', label: 'Sopra la linea', short: 'ATL', color: '#E8A33D' },
  { key: 'prod', label: 'Produzione', short: 'PROD', color: '#2F7DE1' },
  { key: 'post', label: 'Post-produzione', short: 'POST', color: '#8A5CD8' },
  { key: 'other', label: 'Altri costi', short: 'ALTRO', color: '#5B6B7F' },
];
export const sectionOf = (code: string): SectionKey => {
  const c = parseInt(code, 10);
  if (isNaN(c)) return 'other';
  if (c < 1500) return 'atl';
  if (c < 3400) return 'prod';
  if (c < 3900) return 'post';
  return 'other';
};
export const sectionColor = (code: string) => SECTIONS.find(s => s.key === sectionOf(code))!.color;

export interface BudgetSummary {
  sections: { key: SectionKey; label: string; short: string; color: string; total: number; categories: Category[] }[];
  net: number;
  fringes: number;
  markups: { id: string; name: string; rate: number; amount: number }[];
  grandTotal: number;
  available: number | null;
  variance: number | null;
}

/** Top sheet: subtotali per sezione, maggiorazioni sul netto, scostamento dal budget disponibile. */
export const summarize = (
  categories: Category[],
  markups: Markup[],
  availableBudget: string | null,
  globals: GlobalVar[] = []
): BudgetSummary => {
  const sections = SECTIONS.map(s => {
    const cats = categories.filter(c => sectionOf(c.code) === s.key);
    return { ...s, categories: cats, total: round2(cats.reduce((t, c) => t + c.total, 0)) };
  });
  const net = round2(categories.reduce((t, c) => t + c.total, 0));
  const fringes = round2(categories.reduce((t, c) =>
    t + c.accounts.reduce((ta, a) => ta + a.lines.reduce((tl, l) => tl + (l.fringeTotal || 0), 0), 0), 0));
  const mk = markups.map(m => ({ ...m, amount: round2(net * m.rate) }));
  const grandTotal = round2(net + mk.reduce((t, m) => t + m.amount, 0));
  const available = availableBudget && availableBudget.trim() ? evaluate(availableBudget, globals) : null;
  return { sections, net, fringes, markups: mk, grandTotal, available, variance: available === null ? null : round2(available - grandTotal) };
};

export const formatEUR = (n: number, decimals = 2) =>
  new Intl.NumberFormat('it-IT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n) + ' €';
