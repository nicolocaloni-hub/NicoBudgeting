// Stima del tax credit produzione (L. 220/2016). Aliquote verificate 12/2026:
// D.I. 10 luglio 2024 n. 225 «tax credit produzione nazionale», modificato dal D.I. 22 aprile 2025 n. 141;
// D.M. tax credit internazionale 2024 (n. 329). La stima non sostituisce l'istruttoria DGCA.

export interface TaxCreditPreset {
  id: string;
  label: string;
  /** scaglioni [fino a costo eleggibile, aliquota]; l'ultimo vale per tutto il resto */
  bands: [number, number][];
  minEligible?: number;
  note: string;
}

export const TAX_CREDIT_PRESETS: TaxCreditPreset[] = [
  { id: 'film-indip', label: 'Film · produttore indipendente', bands: [[Infinity, 0.40]],
    note: '40% del costo eleggibile.' },
  { id: 'film-indip-alta', label: 'Film · indipendente ad alta capacità produttiva', bands: [[5_000_000, 0.40], [10_000_000, 0.35], [Infinity, 0.30]],
    note: '40% fino a 5 mln, 35% da 5 a 10 mln, 30% oltre.' },
  { id: 'film-nonindip', label: 'Film · produttore non indipendente', bands: [[Infinity, 0.30]],
    note: '30%: da verificare sul decreto per il tuo caso.' },
  { id: 'tv', label: 'Opera TV o web', bands: [[Infinity, 0.25]],
    note: '25%; le coproduzioni internazionali possono arrivare al 35% (usa «Personalizzata»).' },
  { id: 'estero', label: 'Attrazione investimenti esteri', bands: [[Infinity, 0.40]], minEligible: 250_000,
    note: '40% della spesa in Italia (30% per i costi sopra la linea di soggetti non europei); costo eleggibile minimo 250.000 €.' },
];

export interface TaxCreditEstimate { credit: number; effectiveRate: number; firstTranche: number; balance: number; belowMinimum: boolean }

/** Credito a scaglioni sul costo eleggibile. rateOverride (0–1) sostituisce gli scaglioni. */
export const estimateTaxCredit = (eligible: number, preset: TaxCreditPreset, rateOverride?: number): TaxCreditEstimate => {
  const base = Math.max(0, eligible);
  let credit = 0;
  if (rateOverride !== undefined) credit = base * rateOverride;
  else {
    let from = 0;
    for (const [to, rate] of preset.bands) {
      if (base <= from) break;
      credit += (Math.min(base, to) - from) * rate;
      from = to;
    }
  }
  const belowMinimum = !!preset.minEligible && base < preset.minEligible;
  if (belowMinimum) credit = 0;
  credit = Math.round(credit * 100) / 100;
  // ripartizione 70% all'approvazione della richiesta preventiva, 30% a opera conclusa
  const firstTranche = Math.round(credit * 0.7 * 100) / 100;
  return { credit, effectiveRate: base > 0 ? credit / base : 0, firstTranche, balance: Math.round((credit - firstTranche) * 100) / 100, belowMinimum };
};
