import type { CashflowMovement, CashflowSettings, DailyBalance } from '../types/cashflow';

/** Giorno di oggi (AAAA-MM-GG) nel fuso dell'utente: toISOString() dopo mezzanotte darebbe ieri. */
export const todayISO = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Sposta una data di n giorni. Conti in UTC: con l'ora locale il cambio d'ora ripete o salta un giorno. */
export const addDays = (day: string, n: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const formatDay = (day: string, options?: Intl.DateTimeFormatOptions): string => {
  const d = new Date(`${day}T00:00:00Z`);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('it-IT', { ...options, timeZone: 'UTC' });
};

/** Oltre questo limite la data di fine è quasi certamente un errore di battitura (es. anno 20260). */
export const MAX_DAYS = 366 * 5;

/** Motivo per cui il periodo non è valido, oppure null. */
export const periodError = (start: string, end: string): string | null => {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(start) || !iso.test(end)) return 'Inserisci data di inizio e di fine.';
  if (end < start) return 'La data di fine non può essere precedente alla data di inizio.';
  if (addDays(start, MAX_DAYS) < end) return 'Il periodo non può superare i 5 anni: controlla l’anno.';
  return null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export const cashflowTotals = (initialCash: number, movements: CashflowMovement[]) => {
  const sum = (type: 'in' | 'out') => round2(movements.reduce((t, m) => (m.type === type ? t + m.amount : t), 0));
  const totalIn = sum('in');
  const totalOut = sum('out');
  return { totalIn, totalOut, balance: round2(initialCash + totalIn - totalOut) };
};

/** Saldo progressivo, un elemento per ogni giorno del periodo. */
export const dailyBalances = (settings: CashflowSettings, movements: CashflowMovement[]): DailyBalance[] => {
  if (periodError(settings.startDate, settings.endDate)) return [];
  const byDay = new Map<string, { inflow: number; outflow: number }>();
  for (const m of movements) {
    const day = byDay.get(m.date) || { inflow: 0, outflow: 0 };
    if (m.type === 'in') day.inflow += m.amount; else day.outflow += m.amount;
    byDay.set(m.date, day);
  }
  const out: DailyBalance[] = [];
  let balance = settings.initialCash;
  for (let date = settings.startDate; date <= settings.endDate; date = addDays(date, 1)) {
    const { inflow, outflow } = byDay.get(date) || { inflow: 0, outflow: 0 };
    balance = round2(balance + inflow - outflow);
    out.push({ date, balance, inflow: round2(inflow), outflow: round2(outflow), isThresholdBreached: balance < settings.threshold });
  }
  return out;
};

/** Movimenti fuori dal periodo: contano nei totali ma non compaiono in nessun giorno. */
export const outsidePeriod = (settings: CashflowSettings, movements: CashflowMovement[]) =>
  movements.filter(m => m.date < settings.startDate || m.date > settings.endDate);
