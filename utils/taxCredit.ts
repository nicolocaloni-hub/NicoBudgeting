// Stima del tax credit produzione (L. 220/2016). Verificato 12/2026 su fonti MiC:
// D.I. 10 luglio 2024 n. 225 «tax credit produzione» (slide DGCA 31/8/2024); il D.I. 22 aprile 2025 n. 141
// lo modifica ma non tocca aliquote né massimali. Estero: D.M. tax credit internazionale 2024 (n. 329).
// La stima non sostituisce l'istruttoria DGCA.

export interface TaxCreditPreset {
  id: string;
  label: string;
  /** scaglioni [fino a costo eleggibile, aliquota]; l'ultimo vale per tutto il resto */
  bands: [number, number][];
  minEligible?: number;
  /** costo eleggibile massimo considerato */
  maxEligible?: number;
  /** credito massimo per opera */
  maxCredit?: number;
  /** quota riconosciuta all'approvazione della richiesta preventiva; il resto con la definitiva */
  firstShare: number;
  note: string;
}

const FILM_CAP = 9_000_000;

export const TAX_CREDIT_PRESETS: TaxCreditPreset[] = [
  { id: 'film-indip', label: 'Film · produttore indipendente', bands: [[Infinity, 0.40]], maxCredit: FILM_CAP, firstShare: 0.7,
    note: '40% del costo eleggibile.' },
  { id: 'film-indip-estero', label: 'Film · indipendente, ≥30% risorse estere', bands: [[Infinity, 0.40]], maxCredit: 18_000_000, firstShare: 0.7,
    note: '40%; massimo per opera raddoppiato se almeno il 30% della copertura è non italiana.' },
  { id: 'film-indip-alta', label: 'Film · indipendente ad alta capacità produttiva', bands: [[5_000_000, 0.40], [10_000_000, 0.35], [Infinity, 0.30]], maxCredit: FILM_CAP, firstShare: 0.4,
    note: '40% fino a 5 mln, 35% da 5 a 10 mln, 30% oltre; tranche 40/60.' },
  { id: 'film-nonindip', label: 'Film · produttore non indipendente', bands: [[Infinity, 0.30]], maxCredit: FILM_CAP, firstShare: 0.4,
    note: '30%, con il resto del regime precedente; tranche 40/60.' },
  { id: 'tv', label: 'Opera TV o web', bands: [[Infinity, 0.25]], firstShare: 0.7,
    note: '25% per il produttore indipendente.' },
  { id: 'tv-int', label: 'Opera TV o web · internazionale', bands: [[Infinity, 0.35]], firstShare: 0.7,
    note: '35% per coproduzioni internazionali, opere con almeno il 30% di finanziamento estero, preacquisti o licenze.' },
  { id: 'doc', label: 'Documentario', bands: [[Infinity, 0.40]], firstShare: 0.7,
    note: '40%; per le imprese ad alta capacità −3 punti per scaglione (non calcolato qui).' },
  { id: 'anim', label: 'Animazione', bands: [[Infinity, 0.40]], firstShare: 0.7,
    note: '40%; per le imprese ad alta capacità −3 punti per scaglione (non calcolato qui).' },
  { id: 'corto', label: 'Cortometraggio', bands: [[Infinity, 0.40]], maxEligible: 200_000, firstShare: 0.7,
    note: '40% su un costo eleggibile di massimo 200.000 €.' },
  { id: 'estero', label: 'Attrazione investimenti esteri', bands: [[Infinity, 0.40]], minEligible: 250_000, firstShare: 0.7,
    note: '40% della spesa in Italia (30% per i costi sopra la linea di soggetti non europei); costo eleggibile minimo 250.000 €.' },
];

export interface TaxCreditEstimate {
  credit: number; effectiveRate: number; firstShare: number; firstTranche: number; balance: number;
  belowMinimum: boolean; capped: boolean;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Credito a scaglioni sul costo eleggibile. rateOverride (0–1) sostituisce gli scaglioni, non i massimali. */
export const estimateTaxCredit = (eligible: number, preset: TaxCreditPreset, rateOverride?: number): TaxCreditEstimate => {
  const real = Math.max(0, eligible);
  const base = Math.min(real, preset.maxEligible ?? Infinity);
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
  const belowMinimum = !!preset.minEligible && real < preset.minEligible;
  if (belowMinimum) credit = 0;
  const capped = credit > (preset.maxCredit ?? Infinity);
  credit = r2(Math.min(credit, preset.maxCredit ?? Infinity));
  const firstTranche = r2(credit * preset.firstShare);
  return { credit, effectiveRate: real > 0 ? credit / real : 0, firstShare: preset.firstShare, firstTranche, balance: r2(credit - firstTranche), belowMinimum, capped };
};
