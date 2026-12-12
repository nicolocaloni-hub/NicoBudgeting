import type { Account, Category } from '../types';

const r2 = (n: number) => Math.round(n * 100) / 100;

export const spentOf = (acc: Account) => r2((acc.costs || []).reduce((t, c) => t + (Number(c.amount) || 0), 0));
/** Stima finale: quella scritta dall'utente, altrimenti il maggiore tra budget e speso. */
export const forecastOf = (acc: Account) => acc.forecast ?? Math.max(acc.total, spentOf(acc));

export interface ActualRow { budget: number; spent: number; forecast: number; variance: number }
const row = (budget: number, spent: number, forecast: number): ActualRow =>
  ({ budget: r2(budget), spent: r2(spent), forecast: r2(forecast), variance: r2(budget - forecast) });

export const accountActual = (acc: Account) => row(acc.total, spentOf(acc), forecastOf(acc));

export const categoryActual = (cat: Category) => cat.accounts.reduce((t, a) => {
  const x = accountActual(a);
  return row(t.budget + x.budget, t.spent + x.spent, t.forecast + x.forecast);
}, row(0, 0, 0));

export const totalActual = (cats: Category[]) => cats.reduce((t, c) => {
  const x = categoryActual(c);
  return row(t.budget + x.budget, t.spent + x.spent, t.forecast + x.forecast);
}, row(0, 0, 0));

/**
 * Le categorie con i totali sostituiti dallo speso: servono al consuntivo MiC.
 * Le righe vengono tolte, quindi i contributi non sono separabili (il tetto del 30% si applica sul lordo).
 */
export const actualCategories = (cats: Category[]): Category[] => cats.map(c => {
  const accounts = c.accounts.map(a => ({ ...a, total: spentOf(a), lines: [] }));
  return { ...c, accounts, total: r2(accounts.reduce((t, a) => t + a.total, 0)) };
});

/** CSV di tutte le spese registrate (separatore ;), per il commercialista. */
export const costsCsv = (cats: Category[]) => {
  const num = (n: number) => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const head = ['Data', 'Conto', 'Descrizione conto', 'Fornitore', 'Descrizione', 'Documento', 'Importo'];
  const rows: string[][] = [];
  cats.forEach(c => c.accounts.forEach(a => (a.costs || []).forEach(x =>
    rows.push([x.date, a.code, a.name, x.supplier, x.description, x.doc || '', num(x.amount)]))));
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  return '﻿' + [head, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
};
