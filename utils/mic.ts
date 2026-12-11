import type { Category, Markup } from '../types';

/**
 * Piano dei costi del preventivo MiC (DGCA), numerazione della Tabella B (D.I. 70/2021)
 * e regole dell'art. 3 del D.M. tax credit produzione (D.I. 225/2024 e succ. modifiche):
 * - "sopra la linea" (1.1, 1.2, 2.1, 2.2, 3.1): eleggibili fino al 30% del costo complessivo (CP),
 *   al netto dei contributi previdenziali
 * - spese generali (7.1) e producer fee (7.3): non eleggibili, ciascuna max 7,5% del CP
 * - oneri assicurativi, di garanzia e finanziari (8.x): eleggibili fino al 7,5% del CP in tutto
 */
export const MIC_SECTIONS: { code: string; name: string; voci: [string, string][] }[] = [
  { code: '1', name: 'Sviluppo e acquisto diritti', voci: [['1.1', 'Soggetto e sceneggiatura'], ['1.2', 'Diritti di adattamento / diritti derivati'], ['1.3', 'Diritti musicali'], ['1.4', 'Acquisto altri diritti'], ['1.5', 'Altri costi di sviluppo']] },
  { code: '2', name: 'Regia', voci: [['2.1', 'Compenso regista'], ['2.2', 'Altri costi relativi al regista']] },
  { code: '3', name: 'Cast artistico', voci: [['3.1', 'Attori principali'], ['3.2', 'Attori secondari'], ['3.3', 'Restante cast artistico'], ['3.5', 'Altri costi relativi al cast artistico']] },
  { code: '4', name: 'Pre-produzione e produzione', voci: [['4.1', 'Reparto produzione'], ['4.2', 'Reparto regia'], ['4.3', 'Scenografia, teatri e costruzioni'], ['4.4', 'Reparto location'], ['4.5', 'Reparto props'], ['4.6', 'Effetti speciali, stunt, comparse'], ['4.7', 'Costumi, truccatori, parrucchieri'], ['4.8', 'Camera, supporti digitali e pellicola'], ['4.9', 'Elettricisti e reparto fotografia'], ['4.10', 'Macchinisti'], ['4.11', 'Reparto sonoro'], ['4.12', 'Trasporti'], ['4.13', 'Viaggi e altre spese di pre-produzione'], ['4.14', 'Viaggi e altre spese di produzione'], ['4.15', 'Noleggio mezzi tecnici']] },
  { code: '5', name: 'Animazione', voci: [['5.1', 'Scenografia, sviluppo visivo e pre-produzione'], ['5.2', 'Storyboard, lay-out e animatics'], ['5.3', 'Animation, modelling & lighting'], ['5.4', 'Color, composite & VFX'], ['5.5', 'Production pipeline & management'], ['5.6', 'Software, hardware e altre apparecchiature'], ['5.7', 'Attori e doppiaggio'], ['5.8', 'Altri costi di animazione']] },
  { code: '6', name: 'Post-produzione e lavorazioni tecniche', voci: [['6.1', 'Laboratori sviluppo e stampa'], ['6.2', 'Post-produzione visiva'], ['6.3', 'Post-produzione sonora'], ['6.4', 'Montaggio'], ['6.5', 'VFX'], ['6.6', 'Musica'], ['6.7', 'Trasporti e viaggi di post-produzione'], ['6.8', 'Altre spese di post-produzione e lavorazioni'], ['6.9', 'Fruizione per persone con disabilità']] },
  { code: '7', name: 'Spese generali', voci: [['7.1', 'Spese generali'], ['7.2', 'Spese generali – deferrals'], ['7.3', "Producer's fee"], ['7.4', 'Imprevisti'], ['7.5', 'Altri deferrals e contributi in servizi'], ['7.6', "Costi di amministrazione e altri costi diretti dell'opera"], ['7.7', 'Promozione e marketing']] },
  { code: '8', name: 'Assicurazioni, garanzie e finanziamenti', voci: [['8.1', 'Oneri assicurativi e spese legali'], ['8.2', 'Oneri di garanzia'], ['8.3', 'Oneri finanziari']] },
];
export const MIC_VOCI = MIC_SECTIONS.flatMap(s => s.voci);
export const micName = (code: string) => MIC_VOCI.find(v => v[0] === code)?.[1] || 'Da assegnare';

export const ABOVE_THE_LINE = ['1.1', '1.2', '2.1', '2.2', '3.1'];
/** Voci 7.x non computabili nel costo eleggibile (7.6 e 7.7 lo sono se direttamente imputabili all'opera). */
const NOT_ELIGIBLE = ['7.1', '7.2', '7.3', '7.4', '7.5'];

/** Abbinamento predefinito dal piano dei conti di Plan Budget Pro. */
const BY_CATEGORY_CODE: Record<string, string> = {
  '1000': '1.1', '1100': '4.1', '1200': '2.1', '1300': '3.1', '1400': '4.14', '1500': '4.6', '1600': '4.1', '1700': '4.8',
  '1800': '4.8', '1900': '4.7', '2000': '4.7', '2100': '4.3', '2200': '4.5', '2300': '4.3', '2400': '4.3', '2500': '4.15',
  '2600': '4.11', '2700': '4.9', '2800': '4.10', '2900': '4.15', '3000': '4.6', '3100': '4.4', '3200': '4.12', '3300': '4.14',
  '3400': '6.4', '3500': '6.6', '3600': '6.3', '3700': '6.2', '3800': '6.8', '3900': '8.1', '4000': '7.7', '4100': '7.6', '4200': '7.1',
};
export const defaultCategoryMic = (cat: Category) => cat.mic || BY_CATEGORY_CODE[cat.code] || '';
export const defaultMarkupMic = (m: Markup) => m.mic || (
  /imprevist|contingenc/i.test(m.name) ? '7.4' : /generali|overhead/i.test(m.name) ? '7.1' : /producer|fee/i.test(m.name) ? '7.3' : '7.6');

export interface MicRow { code: string; name: string; total: number; direct: number; fringes: number; sources: string[] }
export interface MicCheck { label: string; amount: number; limit: number; ok: boolean; note: string }
export interface MicSummary {
  rows: Record<string, MicRow>;
  unassigned: MicRow;
  cp: number;
  eligible: number;
  checks: MicCheck[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export const computeMic = (categories: Category[], markups: { id: string; name: string; rate: number; amount: number; mic?: string }[]): MicSummary => {
  const rows: Record<string, MicRow> = Object.fromEntries(MIC_VOCI.map(([code, name]) => [code, { code, name, total: 0, direct: 0, fringes: 0, sources: [] }]));
  const unassigned: MicRow = { code: '', name: 'Da assegnare', total: 0, direct: 0, fringes: 0, sources: [] };
  const add = (code: string, total: number, fringes: number, source: string) => {
    const row = rows[code] || unassigned;
    row.total += total; row.fringes += fringes; row.direct += total - fringes;
    if (total) row.sources.push(source);
  };
  categories.forEach(cat => cat.accounts.forEach(acc => {
    const fr = acc.lines.reduce((t, l) => t + (l.fringeTotal || 0), 0);
    add(acc.mic || defaultCategoryMic(cat), acc.total, fr, `${acc.code} ${acc.name}`);
  }));
  markups.forEach(m => add(defaultMarkupMic(m), m.amount, 0, m.name));
  Object.values(rows).forEach(r => { r.total = r2(r.total); r.direct = r2(r.direct); r.fringes = r2(r.fringes); });

  const cp = r2(Object.values(rows).reduce((t, r) => t + r.total, 0) + unassigned.total);
  const sum = (codes: string[], k: 'total' | 'direct' = 'total') => r2(codes.reduce((t, c) => t + rows[c][k], 0));
  const cap = r2(cp * 0.075);

  const atl = sum(ABOVE_THE_LINE, 'direct');
  const atlCap = r2(cp * 0.3);
  const fin = sum(['8.1', '8.2', '8.3']);
  const checks: MicCheck[] = [
    { label: 'Sopra la linea (1.1, 1.2, 2.1, 2.2, 3.1)', amount: atl, limit: atlCap, ok: atl <= atlCap, note: 'max 30% del costo complessivo, al netto dei contributi' },
    { label: 'Spese generali (7.1)', amount: rows['7.1'].total, limit: cap, ok: rows['7.1'].total <= cap, note: 'max 7,5% del costo complessivo, non eleggibili' },
    { label: "Producer's fee (7.3)", amount: rows['7.3'].total, limit: cap, ok: rows['7.3'].total <= cap, note: 'max 7,5% del costo complessivo, non eleggibile' },
    { label: 'Oneri assicurativi, garanzia e finanziari (8.x)', amount: fin, limit: cap, ok: fin <= cap, note: 'eleggibili fino al 7,5% del costo complessivo' },
  ];

  // shortcut: i contributi sulle voci sopra la linea restano eleggibili fuori dal tetto del 30%;
  // è un'interpretazione da verificare col revisore prima di depositare.
  const atlEligible = Math.min(atl, atlCap) + sum(ABOVE_THE_LINE) - atl;
  const other = Object.values(rows)
    .filter(r => !ABOVE_THE_LINE.includes(r.code) && !NOT_ELIGIBLE.includes(r.code) && !r.code.startsWith('8.'))
    .reduce((t, r) => t + r.total, 0);
  const eligible = r2(atlEligible + Math.min(fin, cap) + other);
  return { rows, unassigned, cp, eligible, checks };
};
