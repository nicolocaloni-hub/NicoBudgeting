import type { BudgetLine, Category, Fringe } from '../types';

export const newId = (prefix: string) => prefix + '-' + Math.random().toString(36).slice(2, 11);

export const createEmptyLine = (description: string, fringes: Fringe[] = []): BudgetLine => ({
  id: newId('l'),
  description: description,
  amount: '1', 
  multiplierX: '1',
  rate: '0',
  unit: 'D', // Default a Giorni come richiesto
  fringeIds: fringes.filter(f => f.isAppliedByDefault).map(f => f.id),
  total: 0
});

export const getChartOfAccountsTemplate = (): Category[] => [
  { id: 'cat-1000', code: '1000', name: 'STORIA E DIRITTI', total: 0, accounts: [{ id: 'acc-1001', code: '1001', name: 'Diritti', total: 0, lines: [createEmptyLine('Opzione')] }] },
  { id: 'cat-1100', code: '1100', name: 'PRODUTTORI', total: 0, accounts: [{ id: 'acc-1101', code: '1101', name: 'Produttori', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-1200', code: '1200', name: 'REGIA', total: 0, accounts: [{ id: 'acc-1201', code: '1201', name: 'Regista', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-1300', code: '1300', name: 'CAST', total: 0, accounts: [{ id: 'acc-1301', code: '1301', name: 'Attori Principali', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-1400', code: '1400', name: 'SPESE DI VIAGGIO (SOPRA LA LINEA)', total: 0, accounts: [{ id: 'acc-1401', code: '1401', name: 'Viaggi', total: 0, lines: [createEmptyLine('Volo')] }] },
  { id: 'cat-1500', code: '1500', name: 'COMPARSE', total: 0, accounts: [{ id: 'acc-1501', code: '1501', name: 'Comparse', total: 0, lines: [createEmptyLine('Giornata')] }] },
  { id: 'cat-1600', code: '1600', name: 'PERSONALE DI PRODUZIONE', total: 0, accounts: [{ id: 'acc-1601', code: '1601', name: 'Staff', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-1700', code: '1700', name: 'PELLICOLA E SVILUPPO (PRODUZIONE)', total: 0, accounts: [{ id: 'acc-1701', code: '1701', name: 'Materiali', total: 0, lines: [createEmptyLine('Acquisto')] }] },
  { id: 'cat-1800', code: '1800', name: 'REPARTO CAMERA', total: 0, accounts: [{ id: 'acc-1801', code: '1801', name: 'Personale Camera', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-1900', code: '1900', name: 'COSTUMI', total: 0, accounts: [{ id: 'acc-1901', code: '1901', name: 'Personale Costumi', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-2000', code: '2000', name: 'TRUCCO E PARRUCCO', total: 0, accounts: [{ id: 'acc-2001', code: '2001', name: 'Personale Trucco', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-2100', code: '2100', name: 'SCENOGRAFIA', total: 0, accounts: [{ id: 'acc-2101', code: '2101', name: 'Personale Scenografia', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-2200', code: '2200', name: 'PROPS', total: 0, accounts: [{ id: 'acc-2201', code: '2201', name: 'Acquisti e Noleggi', total: 0, lines: [createEmptyLine('Noleggio')] }] },
  { id: 'cat-2300', code: '2300', name: 'REPARTO ARTISTICO', total: 0, accounts: [{ id: 'acc-2301', code: '2301', name: 'Personale Artistico', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-2400', code: '2400', name: 'COSTRUZIONI', total: 0, accounts: [{ id: 'acc-2401', code: '2401', name: 'Materiali Costruzione', total: 0, lines: [createEmptyLine('Acquisto')] }] },
  { id: 'cat-2500', code: '2500', name: 'VIDEO ASSIST', total: 0, accounts: [{ id: 'acc-2501', code: '2501', name: 'Noleggio Video', total: 0, lines: [createEmptyLine('Noleggio')] }] },
  { id: 'cat-2600', code: '2600', name: 'SUONO (PRESA DIRETTA)', total: 0, accounts: [{ id: 'acc-2601', code: '2601', name: 'Personale Suono', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-2700', code: '2700', name: 'ELETTRICISTI', total: 0, accounts: [{ id: 'acc-2701', code: '2701', name: 'Personale Elettricisti', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-2800', code: '2800', name: 'MACCHINISTI', total: 0, accounts: [{ id: 'acc-2801', code: '2801', name: 'Personale Macchinisti', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-2900', code: '2900', name: 'MEZZI E SERVIZI', total: 0, accounts: [{ id: 'acc-2901', code: '2901', name: 'Noleggio Mezzi', total: 0, lines: [createEmptyLine('Noleggio')] }] },
  { id: 'cat-3000', code: '3000', name: 'EFFETTI SPECIALI', total: 0, accounts: [{ id: 'acc-3001', code: '3001', name: 'SFX', total: 0, lines: [createEmptyLine('Servizio')] }] },
  { id: 'cat-3100', code: '3100', name: 'LOCATION', total: 0, accounts: [{ id: 'acc-3101', code: '3101', name: 'Affitto Location', total: 0, lines: [createEmptyLine('Canone')] }] },
  { id: 'cat-3200', code: '3200', name: 'TRASPORTI', total: 0, accounts: [{ id: 'acc-3201', code: '3201', name: 'Autisti e Mezzi', total: 0, lines: [createEmptyLine('Noleggio')] }] },
  { id: 'cat-3300', code: '3300', name: 'SECONDA UNITÀ', total: 0, accounts: [{ id: 'acc-3301', code: '3301', name: 'Personale 2a Unità', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-3400', code: '3400', name: 'MONTAGGIO', total: 0, accounts: [{ id: 'acc-3401', code: '3401', name: 'Montatori', total: 0, lines: [createEmptyLine('Compenso')] }] },
  { id: 'cat-3500', code: '3500', name: 'MUSICA', total: 0, accounts: [{ id: 'acc-3501', code: '3501', name: 'Diritti Musicali', total: 0, lines: [createEmptyLine('Licenza')] }] },
  { id: 'cat-3600', code: '3600', name: 'POST-PRODUZIONE AUDIO', total: 0, accounts: [{ id: 'acc-3601', code: '3601', name: 'Mix e Dubbing', total: 0, lines: [createEmptyLine('Turno')] }] },
  { id: 'cat-3700', code: '3700', name: 'POST-PRODUZIONE VIDEO', total: 0, accounts: [{ id: 'acc-3701', code: '3701', name: 'Color Correction', total: 0, lines: [createEmptyLine('Turno')] }] },
  { id: 'cat-3800', code: '3800', name: 'TITOLI', total: 0, accounts: [{ id: 'acc-3801', code: '3801', name: 'Grafica', total: 0, lines: [createEmptyLine('Forfait')] }] },
  { id: 'cat-3900', code: '3900', name: 'ASSICURAZIONI', total: 0, accounts: [{ id: 'acc-3901', code: '3901', name: 'Polizza', total: 0, lines: [createEmptyLine('Premio')] }] },
  { id: 'cat-4000', code: '4000', name: 'PUBBLICITÀ', total: 0, accounts: [{ id: 'acc-4001', code: '4001', name: 'Materiale Promo', total: 0, lines: [createEmptyLine('Stampa')] }] },
  { id: 'cat-4100', code: '4100', name: 'PRODUCT PLACEMENT', total: 0, accounts: [{ id: 'acc-4101', code: '4101', name: 'Agenzia', total: 0, lines: [createEmptyLine('Fee')] }] },
  { id: 'cat-4200', code: '4200', name: 'SPESE GENERALI', total: 0, accounts: [{ id: 'acc-4201', code: '4201', name: 'Ufficio', total: 0, lines: [createEmptyLine('Affitto')] }] },
];


/** Allinea i nomi di categoria rinominati nelle versioni precedenti. */
const RENAMES: Record<string, [string, string]> = {
  '1500': ['COMPARSE E FIGURAZIONI', 'COMPARSE'],
  '2100': ['ARREDAMENTO', 'SCENOGRAFIA'],
  '2300': ['REPARTO SCENOGRAFIA', 'REPARTO ARTISTICO'],
  '3800': ['TITOLI E OTTICHE', 'TITOLI'],
};
export const migrateCategories = (cats: Category[]): Category[] =>
  cats.map(cat => {
    const r = RENAMES[cat.code];
    return r && cat.name.toUpperCase() === r[0] ? { ...cat, name: r[1] } : cat;
  });
