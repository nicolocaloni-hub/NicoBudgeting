
export type UnitType = 'H' | 'D' | 'W' | 'FLAT';

export interface GlobalVar {
  id: string;
  name: string;
  value: number;
  description: string;
}

export interface Fringe {
  id: string;
  name: string;
  rate: number;
  isAppliedByDefault: boolean;
  /** Massimale imponibile per riga (es. tetto contributivo). null/0 = nessun tetto */
  cap?: number | null;
}

/** Maggiorazione applicata al totale (imprevisti, spese generali...) */
export interface Markup {
  id: string;
  name: string;
  rate: number;
  /** Voce del preventivo MiC (es. "7.4"); assente = dedotta dal nome */
  mic?: string;
}

export interface BudgetLine {
  id: string;
  description: string;
  amount: string;
  multiplierX: string;
  rate: string;
  unit: string; // Sarà mappato a UnitType
  fringeIds: string[];
  total: number;
  /** Quota oneri inclusa in total (derivata) */
  fringeTotal?: number;
}

export interface Account {
  id: string;
  code: string;
  name: string;
  lines: BudgetLine[];
  total: number;
  notes?: string;
  /** Voce MiC del conto; assente = quella della categoria */
  mic?: string;
  /** Spese effettive registrate sul conto (consuntivo) */
  costs?: Cost[];
  /** Stima finale del conto a fine produzione; assente = max(budget, speso) */
  forecast?: number | null;
}

/** Budget di un altro account aperto tramite condivisione */
export interface SharedInfo {
  ownerId: string;
  role: 'view' | 'edit';
  ownerEmail: string;
}

/** Piano di Scheduling Pro collegato al budget */
/** Tipologia tax credit scelta per il budget (preset o aliquota a mano in %) */
export interface TaxCreditChoice {
  preset: string;
  custom: number | null;
}

export interface ScheduleLink {
  projectId: string;
  name: string;
  syncedAt: string;
  daysPerWeek: number;
}

export interface Cost {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  supplier: string;
  description: string;
  /** Numero fattura / documento */
  doc?: string;
  /** Costo per la produzione, IVA esclusa */
  amount: number;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  accounts: Account[];
  total: number;
  notes?: string;
  /** Voce MiC della categoria; assente = dedotta dal codice */
  mic?: string;
}

export interface ArchiveEntry {
  id: string;
  /** budget = progetto vivo salvato online; version = copia congelata. Assente = version (dati vecchi) */
  kind?: 'budget' | 'version';
  /** updated_at della riga online, se viene dall'account */
  updatedAt?: string;
  schedule?: ScheduleLink | null;
  taxCredit?: TaxCreditChoice | null;
  /** budget di un altro utente (Condivisi con me) */
  ownerId?: string;
  role?: 'view' | 'edit';
  ownerEmail?: string;
  title: string;
  date: string;
  total: number;
  categories: Category[];
  fringes: Fringe[];
  availableBudget?: string | null;
  globals?: GlobalVar[];
  markups?: Markup[];
}

export interface ReportNotes {
  leftNote: string;
  rightNote: string;
}
