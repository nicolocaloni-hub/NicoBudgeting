import type { Category, BudgetLine, UnitType } from '../types';
import { evaluate } from './calculations.ts';
import { newId } from './template.ts';

/**
 * Import di un budget da tabella (Excel o CSV): riconosce le colonne dalle intestazioni,
 * in italiano o in inglese (anche gli export di Movie Magic: Acct#, Description, Amount, Units, X, Rate, Total).
 */
type Cell = string | number | boolean | Date | null | undefined;

const COLS: Record<string, RegExp> = {
  acct: /^(conto|cod(ice)?( conto)?|acc(oun)?t\.?\s*#?|acct\s*(no|n\.?|#)?|n\.?\s*conto)$/i,
  category: /^(categoria|category|cat\.?)$/i,
  accountName: /^(nome conto|descrizione conto|account (name|title)|account description)$/i,
  description: /^(descrizione|description|voce|desc\.?)$/i,
  amount: /^(q\.?\s*t[àa]\.?|quantit[àa]|qty|amount|amt|n\.?|numero)$/i,
  unit: /^(unit[àa]|units?|u\.?m\.?)$/i,
  x: /^(x|molt(iplicatore)?|mult(iplier)?)$/i,
  rate: /^(tariffa|rate|prezzo|costo unitario|importo unitario|unit (price|cost))$/i,
  total: /^(totale|total|importo|subtotal(e)?)$/i,
};

const text = (c: Cell) => (c === null || c === undefined ? '' : c instanceof Date ? c.toISOString().slice(0, 10) : String(c)).trim();
const num = (c: Cell) => (typeof c === 'number' ? c : evaluate(text(c).replace(/[€\s]/g, ''), []));

const unitOf = (s: string): UnitType | '' => {
  const u = s.toLowerCase();
  if (/^(d|day|days|giorn|gg|g$)/.test(u)) return 'D';
  if (/^(w|wk|week|sett)/.test(u)) return 'W';
  if (/^(h|hr|hour|or[ae])/.test(u)) return 'H';
  if (/^(flat|allow|forf|a corpo|corpo)/.test(u)) return 'FLAT';
  return '';
};

/** CSV con separatore ; o , e virgolette. */
export const parseCsv = (src: string): string[][] => {
  const textSrc = src.replace(/^\uFEFF/, '');
  const first = textSrc.split(/\r?\n/, 1)[0] || '';
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < textSrc.length; i++) {
    const ch = textSrc[i];
    if (quoted) {
      if (ch === '"' && textSrc[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && textSrc[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
};

export interface ImportedLine { acct: string; category: string; accountName: string; line: Omit<BudgetLine, 'id' | 'total' | 'fringeIds'> }
export interface ImportResult { lines: ImportedLine[]; warnings: string[]; columns: string[] }

export const parseRows = (rows: Cell[][]): ImportResult => {
  const warnings: string[] = [];
  // intestazione: la prima riga (entro le prime 15) che contiene una colonna descrizione e una tariffa o un totale
  const headerIdx = rows.slice(0, 15).findIndex(r => r.some(c => COLS.description.test(text(c))) && r.some(c => COLS.rate.test(text(c)) || COLS.total.test(text(c))));
  if (headerIdx < 0) return { lines: [], warnings: ['Non trovo la riga di intestazione: servono almeno le colonne «Descrizione» e «Tariffa» o «Totale».'], columns: [] };
  const header = rows[headerIdx].map(text);
  const idx: Record<string, number> = {};
  Object.entries(COLS).forEach(([k, re]) => { const i = header.findIndex(h => re.test(h)); if (i >= 0) idx[k] = i; });
  const get = (r: Cell[], k: string) => (idx[k] === undefined ? undefined : r[idx[k]]);

  let lastAcct = '', lastCategory = '', lastAccountName = '';
  const lines: ImportedLine[] = [];
  rows.slice(headerIdx + 1).forEach((r, n) => {
    const acctRaw = text(get(r, 'acct'));
    const description = text(get(r, 'description'));
    // con sia tariffa che totale vince la tariffa; il totale serve solo senza tariffa
    const hasNumbers = (idx.rate !== undefined && text(get(r, 'rate')) !== '') || (idx.total !== undefined && text(get(r, 'total')) !== '');
    if (acctRaw && /^\d+$/.test(acctRaw) && !hasNumbers) { lastAcct = acctRaw; if (description) lastAccountName = description; return; } // riga-titolo di un conto
    if (/^(totale|total|subtotale|fringe|oneri)/i.test(description)) return;                                                      // righe di totale
    if (!description && !hasNumbers) return;
    const acct = /^\d+$/.test(acctRaw) ? acctRaw : lastAcct;
    lastAcct = acct;
    const category = text(get(r, 'category')) || lastCategory; lastCategory = category;
    const accountName = text(get(r, 'accountName')) || lastAccountName; lastAccountName = accountName;
    const rateCell = get(r, 'rate'), amountCell = get(r, 'amount');
    let rate = typeof rateCell === 'number' ? String(rateCell) : text(rateCell);
    let amount = typeof amountCell === 'number' ? String(amountCell) : text(amountCell);
    if (!rate && idx.total !== undefined) { rate = String(num(get(r, 'total'))); amount = amount || '1'; }
    const xRaw = text(get(r, 'x'));
    if (!acct) warnings.push(`Riga ${headerIdx + n + 2}: senza codice conto, finisce in «Importati».`);
    lines.push({ acct, category, accountName, line: {
      description: description || '—', amount: amount || '1', unit: unitOf(text(get(r, 'unit'))) as UnitType, multiplierX: xRaw || '1', rate: rate || '0',
    } });
  });
  return { lines, warnings: [...new Set(warnings)].slice(0, 5), columns: Object.keys(idx) };
};

/**
 * Unisce le righe importate nel budget. I conti con lo stesso codice vengono svuotati e riempiti
 * (mode 'replace') o allungati ('append'); conti e categorie nuovi vengono creati.
 */
export const mergeImport = (cats: Category[], lines: ImportedLine[], mode: 'replace' | 'append'): Category[] => {
  const out: Category[] = cats.map(c => ({ ...c, accounts: c.accounts.map(a => ({ ...a, lines: [...a.lines] })) }));
  const touched = new Set<string>();
  for (const { acct, category, accountName, line } of lines) {
    const accCode = acct || '9901';
    const catCode = acct ? String(Math.floor(parseInt(acct, 10) / 100) * 100) : '9900';
    let cat = out.find(c => c.code === catCode);
    if (!cat) {
      cat = { id: newId('cat'), code: catCode, name: (category || (acct ? `CATEGORIA ${catCode}` : 'IMPORTATI')).toUpperCase(), accounts: [], total: 0 };
      out.push(cat);
    }
    let acc = cat.accounts.find(a => a.code === accCode);
    if (!acc) { acc = { id: newId('acc'), code: accCode, name: accountName || line.description, lines: [], total: 0 }; cat.accounts.push(acc); }
    if (mode === 'replace' && !touched.has(acc.id)) acc.lines = [];
    touched.add(acc.id);
    acc.lines.push({ ...line, id: newId('l'), fringeIds: [], total: 0 });
  }
  out.forEach(c => c.accounts.sort((a, b) => (parseInt(a.code) || 0) - (parseInt(b.code) || 0)));
  return out.sort((a, b) => (parseInt(a.code) || 0) - (parseInt(b.code) || 0));
};
