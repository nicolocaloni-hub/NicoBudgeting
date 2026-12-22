import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { GlobalVar, Fringe, Category, BudgetLine, ArchiveEntry, Markup, ScheduleLink, SharedInfo, TaxCreditChoice } from '../types';
import Sidebar, { BudgetView } from './Sidebar';
import BudgetTable, { NavState } from './BudgetTable';
import SavedBudgetsList from './SavedBudgetsList';
import SettingsPanel from './SettingsPanel';
import ActualsView from './ActualsView';
import { mergeImport, type ImportedLine } from '../utils/importBudget';
import Modal from './Modal';
import AccountModal, { CloudState } from './AccountModal';
import * as cloudApi from '../utils/cloud';
import { decideSync, hashText, type SyncMeta } from '../utils/cloudSync';
import { recalculateBudget, summarize, formatEUR } from '../utils/calculations';
import { createEmptyLine, getChartOfAccountsTemplate, migrateCategories, newId } from '../utils/template';
import { useSettings } from '../contexts/SettingsContext';
import { useTutorial } from '../contexts/TutorialContext';
import { UndoHistory } from '../utils/history';
import { downloadText, exportBackup, importBackup, readLocal, saveLocal } from '../utils/storage';

// viste pesanti o poco usate: scaricate alla prima apertura
const BudgetReport = lazy(() => import('./BudgetReport'));
const MicView = lazy(() => import('./MicView'));
const CompareView = lazy(() => import('./CompareView'));
const ImportModal = lazy(() => import('./ImportModal'));
const ShareModal = lazy(() => import('./ShareModal'));

const ARCHIVE_KEY = 'nicobudget_archive_v1';
const CURRENT_PROJECT_KEY = 'nicobudget_current_v1';
const CUSTOM_TEMPLATE_KEY = 'nicobudget_custom_template_v1';
const SYNC_META_KEY = 'nicobudget_sync_v1';

const DEFAULT_GLOBALS: GlobalVar[] = [
  { id: 'g1', name: 'SETTIMANE', value: 6, description: 'Settimane di riprese' },
  { id: 'g2', name: 'GIORNI', value: 30, description: 'Giorni di riprese' },
  { id: 'g3', name: 'PREP', value: 4, description: 'Settimane di preparazione' },
];
const DEFAULT_FRINGES: Fringe[] = [
  // aliquota FPLS a carico della produzione (utils/fringePresets.ts)
  { id: 'f1', name: 'INPS spettacolo FPLS (datore)', rate: 0.2381, isAppliedByDefault: true, cap: null },
];
const DEFAULT_MARKUPS: Markup[] = [
  { id: 'm1', name: 'Imprevisti', rate: 0.05 },
  { id: 'm2', name: 'Spese generali', rate: 0.075 },
];

type Snapshot = {
  projectId: string; projectTitle: string; fringes: Fringe[]; categories: Category[];
  availableBudget: string | null; globals: GlobalVar[]; markups: Markup[]; schedule?: ScheduleLink | null; taxCredit?: TaxCreditChoice | null;
  /** budget di un altro utente aperto da "Condivisi con me" */
  share?: SharedInfo | null;
};

/** Ciò che si può annullare: i dati del budget, non la schermata aperta. */
type Editable = Pick<Snapshot, 'projectTitle' | 'fringes' | 'globals' | 'markups' | 'categories' | 'availableBudget'> & { schedule: ScheduleLink | null; taxCredit: TaxCreditChoice | null };

const loadCurrent = (): Snapshot | null => {
  try {
    const data = JSON.parse(localStorage.getItem(CURRENT_PROJECT_KEY) || 'null');
    if (!data) return null;
    return {
      projectId: data.projectId || newId('prj'),
      projectTitle: data.projectTitle || 'PROGETTO SENZA TITOLO',
      fringes: data.fringes || DEFAULT_FRINGES,
      categories: migrateCategories(data.categories || getChartOfAccountsTemplate()),
      availableBudget: data.availableBudget || null,
      // budget salvati prima dei globali editabili usavano SETTIMANE_RIPRESE = 8
      globals: data.globals || [{ id: 'g0', name: 'SETTIMANE_RIPRESE', value: 8, description: 'Settimane totali' }, ...DEFAULT_GLOBALS],
      markups: data.markups || [],
      schedule: data.schedule || null,
      taxCredit: data.taxCredit || null,
      share: data.share || null,
    };
  } catch {
    return null;
  }
};

const mapAccount = (cats: Category[], catId: string, accId: string, fn: (a: Category['accounts'][number]) => Category['accounts'][number]) =>
  cats.map(c => c.id !== catId ? c : { ...c, accounts: c.accounts.map(a => a.id !== accId ? a : fn(a)) });

type AuthReturn = 'recovery' | 'confirmed' | null;

const entryToRow = (e: ArchiveEntry, kind: 'budget' | 'version') => ({
  project_id: e.id, kind, name: e.title, total: e.total,
  data: { date: e.date, categories: e.categories, fringes: e.fringes, globals: e.globals, markups: e.markups, availableBudget: e.availableBudget, schedule: e.schedule || null, taxCredit: e.taxCredit || null },
});
/** Le versioni sono sempre mie, anche se copiate da un budget condiviso. */
const mine = (e: ArchiveEntry): ArchiveEntry => ({ ...e, ownerId: undefined, role: undefined, ownerEmail: undefined });
const rowToEntry = (r: cloudApi.CloudRow): ArchiveEntry => {
  const d = (r.data || {}) as Partial<ArchiveEntry>;
  return { categories: [], fringes: [], ...d, id: r.project_id, kind: r.kind, title: r.name, total: Number(r.total) || 0,
    date: d.date || new Date(r.updated_at).toLocaleString('it-IT'), updatedAt: r.updated_at,
    ownerId: r.owner?.id, role: r.owner?.role, ownerEmail: r.owner?.email };
};
/** Impronta del contenuto: cambia solo se cambiano dati o titolo, non la data. */
const entryHash = (e: ArchiveEntry) =>
  hashText(JSON.stringify([e.title, e.categories, e.fringes, e.globals || [], e.markups || [], e.availableBudget || null, e.schedule || null, e.taxCredit || null]));

const BudgetApp: React.FC<{ onBack: () => void, sharedBudgetId?: string | null, authReturn?: AuthReturn }> = ({ onBack, sharedBudgetId, authReturn = null }) => {
  const { t } = useSettings();
  const { startTutorial } = useTutorial();
  const [initial] = useState(loadCurrent);

  const [archive, setArchive] = useState<ArchiveEntry[]>(() => readLocal(ARCHIVE_KEY, []));
  const [storageFull, setStorageFull] = useState(false);
  const [projectId, setProjectId] = useState(() => initial?.projectId || newId('prj'));
  const [projectTitle, setProjectTitleRaw] = useState(() => initial?.projectTitle || t.newProject);
  const [fringes, setFringesRaw] = useState<Fringe[]>(() => initial?.fringes || DEFAULT_FRINGES);
  const [globals, setGlobalsRaw] = useState<GlobalVar[]>(() => initial?.globals || DEFAULT_GLOBALS);
  const [markups, setMarkupsRaw] = useState<Markup[]>(() => initial?.markups || DEFAULT_MARKUPS);
  const [categories, setCategoriesRaw] = useState<Category[]>(() => initial?.categories || getChartOfAccountsTemplate());
  const [availableBudget, setAvailableBudgetRaw] = useState<string | null>(() => initial?.availableBudget || null);
  const [schedule, setScheduleRaw] = useState<ScheduleLink | null>(() => initial?.schedule || null);
  const [taxCredit, setTaxCreditRaw] = useState<TaxCreditChoice | null>(() => initial?.taxCredit || null);

  const [view, setView] = useState<BudgetView>('topsheet');
  const [nav, setNav] = useState<NavState>({ type: 'root' });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isAddFolderModalOpen, setIsAddFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderCode, setNewFolderCode] = useState('');
  const [isLoadingShared, setIsLoadingShared] = useState(!!sharedBudgetId);
  const [cloud, setCloud] = useState<CloudState>({ email: null, status: 'guest' });
  const [isAccountOpen, setIsAccountOpen] = useState(authReturn !== null);
  const [share, setShare] = useState<SharedInfo | null>(() => initial?.share || null);
  // budget condiviso in sola lettura: le modifiche vengono ignorate (i campi restano fermi)
  const readOnly = share?.role === 'view';
  const readOnlyRef = useRef(readOnly);
  useEffect(() => { readOnlyRef.current = readOnly; }, [readOnly]);
  const [setProjectTitle, setFringes, setGlobals, setMarkups, setCategories, setAvailableBudget, setSchedule, setTaxCredit] = useMemo(() => {
    const guard = <T,>(fn: (v: T) => void) => (v: T) => { if (!readOnlyRef.current) fn(v); };
    return [guard(setProjectTitleRaw), guard(setFringesRaw), guard(setGlobalsRaw), guard(setMarkupsRaw), guard(setCategoriesRaw), guard(setAvailableBudgetRaw), guard(setScheduleRaw), guard(setTaxCreditRaw)] as const;
  }, []);
  const restoring = useRef(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [conflict, setConflict] = useState<cloudApi.CloudRow | null>(null);
  const [compareWith, setCompareWith] = useState<ArchiveEntry | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  // ultimo stato sincronizzato per budget su questo dispositivo (sopravvive ai ricaricamenti)
  const syncMeta = useRef<Record<string, SyncMeta>>(readLocal(SYNC_META_KEY, {}));
  const setMeta = (id: string, m: SyncMeta) => { syncMeta.current[id] = m; saveLocal(SYNC_META_KEY, syncMeta.current); };

  // Totali sempre derivati: cambiare un onere, un globale o eliminare un conto aggiorna tutto.
  const computed = useMemo(() => recalculateBudget(categories, globals, fringes), [categories, globals, fringes]);
  const summary = useMemo(() => summarize(computed, markups, availableBudget, globals), [computed, markups, availableBudget, globals]);

  const currentEntry = useMemo((): ArchiveEntry => ({
    id: projectId, kind: 'budget', title: projectTitle, date: new Date().toLocaleString('it-IT'), total: summary.grandTotal,
    categories: computed, fringes, availableBudget, globals, markups, schedule, taxCredit,
    ownerId: share?.ownerId, role: share?.role, ownerEmail: share?.ownerEmail,
  }), [projectId, projectTitle, summary.grandTotal, computed, fringes, availableBudget, globals, markups, schedule, taxCredit, share]);
  // l'ultima versione dello stato per le funzioni asincrone di sincronizzazione
  const latest = useRef({ currentEntry, archive });
  useEffect(() => { latest.current = { currentEntry, archive }; }, [currentEntry, archive]);

  const cloudCall = useCallback(async (fn: () => Promise<unknown>) => {
    setCloud(c => ({ ...c, status: 'syncing', error: undefined }));
    try { await fn(); setCloud(c => ({ ...c, status: 'synced' })); }
    catch (e) { setCloud(c => ({ ...c, status: 'error', error: (e as Error).message })); }
  }, []);

  useEffect(() => {
    if (!sharedBudgetId) return;
    (async () => {
      try {
        const { doc, getDoc } = await import('firebase/firestore/lite');
        const { db } = await import('../firebase');
        const snap = await getDoc(doc(db, 'shared_budgets', sharedBudgetId));
        if (snap.exists()) {
          const data = snap.data();
          const id = newId('prj');
          // aprire un link non deve cancellare il budget che era aperto qui
          persistArchive(stashCurrent(latest.current.archive));
          setShare(null);
          setProjectId(id);
          setProjectTitleRaw(data.title + ' (Condiviso)');
          setCategoriesRaw(migrateCategories(JSON.parse(data.categories)));
          setFringesRaw(JSON.parse(data.fringes));
          if (data.notes) {
            localStorage.setItem(`ncbp_reportNotes_${id}`, data.notes);
            // globali e maggiorazioni viaggiano dentro notes: le regole Firestore non ammettono altri campi
            const extra = JSON.parse(data.notes)?._settings;
            if (extra?.globals) setGlobalsRaw(extra.globals);
            if (extra?.markups) setMarkupsRaw(extra.markups);
            if (extra?.availableBudget !== undefined) setAvailableBudgetRaw(extra.availableBudget);
          }
        } else {
          alert('Budget condiviso non trovato.');
        }
      } catch (err) {
        console.error('Errore nel caricamento del budget condiviso:', err);
        alert('Errore nel caricamento del budget condiviso.');
      } finally {
        setIsLoadingShared(false);
        const url = new URL(window.location.href);
        url.searchParams.delete('sharedId');
        window.history.replaceState({}, '', url.toString());
      }
    })();
  }, [sharedBudgetId]);

  useEffect(() => {
    if (localStorage.getItem('tutorialFlow') === 'active') {
      localStorage.removeItem('tutorialFlow');
      startTutorial('budget');
    }
  }, [startTutorial]);

  useEffect(() => {
    if (isLoadingShared) return;
    const save = () => {
      if (restoring.current) return;
      const data: Snapshot = { projectId, projectTitle, fringes, categories: computed, availableBudget, globals, markups, schedule, taxCredit, share };
      setStorageFull(!saveLocal(CURRENT_PROJECT_KEY, data));
    };
    const timer = setTimeout(save, 600);
    // chiudendo la scheda entro i 600 ms le ultime cifre andrebbero perse
    window.addEventListener('pagehide', save);
    return () => { clearTimeout(timer); window.removeEventListener('pagehide', save); };
  }, [projectId, projectTitle, fringes, computed, availableBudget, globals, markups, schedule, taxCredit, share, isLoadingShared]);

  // --- Annulla / ripeti ---
  const editable = useMemo((): Editable => ({ projectTitle, fringes, globals, markups, categories, availableBudget, schedule, taxCredit }),
    [projectTitle, fringes, globals, markups, categories, availableBudget, schedule, taxCredit]);
  const [history] = useState(() => new UndoHistory<Editable>());
  const historyOf = useRef<string | null>(null);   // budget a cui si riferisce la cronologia; null = da ripartire
  const [undoState, setUndoState] = useState({ undo: false, redo: false });
  const syncHistory = useCallback(() => {
    if (historyOf.current !== projectId) { historyOf.current = projectId; history.reset(editable); }
    else history.record(editable);
    setUndoState({ undo: history.canUndo, redo: history.canRedo });
  }, [editable, projectId, history]);
  useEffect(() => {
    if (isLoadingShared) return;
    // una pausa nella digitazione chiude il passo: si annulla la cifra, non il singolo tasto
    const timer = setTimeout(syncHistory, 500);
    return () => clearTimeout(timer);
  }, [syncHistory, isLoadingShared]);

  const stepHistory = useCallback((dir: 'undo' | 'redo') => {
    if (readOnlyRef.current) return;
    syncHistory();
    const s = history[dir]();
    if (!s) return;
    setProjectTitleRaw(s.projectTitle); setFringesRaw(s.fringes); setGlobalsRaw(s.globals); setMarkupsRaw(s.markups);
    setCategoriesRaw(s.categories); setAvailableBudgetRaw(s.availableBudget); setScheduleRaw(s.schedule); setTaxCreditRaw(s.taxCredit);
    setUndoState({ undo: history.canUndo, redo: history.canRedo });
  }, [history, syncHistory]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      // dentro un campo resta l'annulla del browser, che lavora sul testo
      if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return;
      const k = e.key.toLowerCase();
      const dir = k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : k === 'y' ? 'redo' : null;
      if (dir) { e.preventDefault(); stepHistory(dir); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stepHistory]);

  // --- Account SmartSet: salvataggio online ---
  const persistArchive = (next: ArchiveEntry[]): boolean => {
    setArchive(next);
    const ok = saveLocal(ARCHIVE_KEY, next);
    if (!ok) setStorageFull(true);
    return ok;
  };

  /** Mostra la versione online del budget aperto, senza cambiare schermata. */
  const applyRemote = (row: cloudApi.CloudRow) => {
    const e = rowToEntry(row);
    historyOf.current = null;   // annullare non deve riportare indietro modifiche fatte altrove
    setProjectTitleRaw(e.title); setCategoriesRaw(migrateCategories(e.categories)); setFringesRaw(e.fringes);
    setGlobalsRaw(e.globals || DEFAULT_GLOBALS); setMarkupsRaw(e.markups || []); setAvailableBudgetRaw(e.availableBudget || null); setScheduleRaw(e.schedule || null); setTaxCreditRaw(e.taxCredit || null);
    setMeta(row.project_id, { at: row.updated_at, hash: entryHash(e) });
  };

  /** Salva online il budget aperto solo se è cambiato qui, e mai sopra modifiche fatte altrove. */
  const saveCurrent = async (cur: ArchiveEntry): Promise<boolean> => {
    if (cur.role === 'view') return true;
    const hash = entryHash(cur);
    const meta = syncMeta.current[cur.id];
    if (meta && meta.hash === hash) return true;
    const res = await cloudApi.pushGuarded(entryToRow(cur, 'budget'), meta?.at ?? null, cur.ownerId);
    if (res.ok) setMeta(cur.id, { at: res.at, hash });
    else setConflict(res.remote);
    return res.ok;
  };

  /** Allinea il budget aperto con la sua riga online (all'accesso e quando si torna sulla pagina). */
  const reconcileCurrent = async (rows: cloudApi.CloudRow[]) => {
    const cur = latest.current.currentEntry;
    const row = rows.find(r => r.project_id === cur.id && (r.owner?.id || '') === (cur.ownerId || ''));
    const hash = entryHash(cur);
    const remote = row && { at: row.updated_at, hash: entryHash(rowToEntry(row)) };
    switch (decideSync(hash, syncMeta.current[cur.id], remote)) {
      case 'apply': applyRemote(row!); break;
      case 'adopt': setMeta(cur.id, remote!); break;
      case 'conflict': setConflict(row!); break;
      case 'push': await saveCurrent(cur); break;
    }
  };

  const mergeArchive = (rows: cloudApi.CloudRow[], keepLocal: ArchiveEntry[], currentId: string) =>
    persistArchive([...rows.map(rowToEntry), ...keepLocal].filter(a => a.id !== currentId));

  const syncAfterLogin = useCallback(async (email: string) => {
    setCloud({ email, status: 'syncing' });
    await cloudCall(async () => {
      const rows = await cloudApi.pullAll();
      const online = new Set(rows.map(r => r.project_id));
      const { currentEntry: cur, archive: local } = latest.current;
      // le versioni fatte da ospite su questo dispositivo finiscono nell'account
      const localOnly = local.filter(a => !online.has(a.id) && !a.ownerId);   // i condivisi revocati non diventano miei
      for (const a of localOnly) await cloudApi.pushRow(entryToRow(a, a.kind || 'version'));
      const onlineBudgets = rows.filter(r => r.kind === 'budget' && r.project_id !== cur.id);
      if (cur.total === 0 && !online.has(cur.id) && onlineBudgets.length) {
        // budget vuoto su questo dispositivo: apri l'ultimo online
        const e = rowToEntry(onlineBudgets[0]);
        mergeArchive(rows, localOnly, e.id);
        openEntry(e);
        return;
      }
      mergeArchive(rows, localOnly, cur.id);
      await reconcileCurrent(rows);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudCall]);

  // tornando sulla pagina (altra scheda, telefono sbloccato) prende le modifiche fatte altrove
  useEffect(() => {
    if (!cloud.email || conflict) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      cloudCall(async () => {
        const rows = await cloudApi.pullAll();
        const online = new Set(rows.map(r => r.project_id));
        mergeArchive(rows, latest.current.archive.filter(a => !online.has(a.id) && !a.ownerId), latest.current.currentEntry.id);
        await reconcileCurrent(rows);
      });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.email, conflict, cloudCall]);

  // sessione già attiva e ritorno dai link email
  useEffect(() => {
    (async () => {
      const code = new URLSearchParams(window.location.search).get('code');
      if (authReturn) {
        if (code) await cloudApi.completeEmailLink(code);
        window.history.replaceState(null, '', `${window.location.origin}/#/budget`);
      }
      const session = await cloudApi.currentSession().catch(() => null);
      if (session) syncAfterLogin(session.user.email || '');
    })();
  }, [authReturn, syncAfterLogin]);

  // salvataggio online automatico del budget aperto
  useEffect(() => {
    if (!cloud.email || isLoadingShared || conflict) return;
    const timer = setTimeout(() => cloudCall(() => saveCurrent(currentEntry)), 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentEntry, cloud.email, conflict]);

  const resolveConflict = async (keep: 'mine' | 'online') => {
    if (!conflict) return;
    const cur = currentEntry;
    await cloudCall(async () => {
      if (keep === 'online') {
        // le modifiche di questo dispositivo non si perdono: diventano una versione in archivio
        const copy: ArchiveEntry = { ...mine(cur), id: 'sav-' + Date.now(), kind: 'version',
          title: `${cur.title} (modifiche da questo dispositivo, ${new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })})` };
        await cloudApi.pushRow(entryToRow(copy, 'version'));
        persistArchive([copy, ...archive]);
        applyRemote(conflict);
      } else {
        const res = await cloudApi.pushGuarded(entryToRow(cur, 'budget'), conflict.updated_at, cur.ownerId);
        if (res.ok) setMeta(cur.id, { at: res.at, hash: entryHash(cur) });
        else { setConflict(res.remote); return; }   // cambiato ancora nel frattempo: si richiede la scelta
      }
    });
    setConflict(null);
  };

  /** Il budget che si lascia resta nell'elenco: aprirne un altro non fa mai perdere cifre. */
  const stashCurrent = (list: ArchiveEntry[]) =>
    latest.current.currentEntry.total > 0 ? [{ ...latest.current.currentEntry }, ...list.filter(a => a.id !== latest.current.currentEntry.id)] : list;

  const handleSignOut = async () => {
    if (!confirm('Uscire? I budget restano salvati nel tuo account e vengono tolti da questo dispositivo.')) return;
    try {
      if (conflict) throw new Error('prima scegli quale versione tenere del budget aperto');
      if (!(await saveCurrent(currentEntry))) throw new Error('il budget è stato modificato su un altro dispositivo');
      await cloudApi.signOut();
    } catch (e) { alert('Non riesco a salvare le ultime modifiche online, quindi non ti ho disconnesso: ' + (e as Error).message); return; }
    localStorage.removeItem(ARCHIVE_KEY);
    localStorage.removeItem(CURRENT_PROJECT_KEY);
    setArchive([]);
    setCloud({ email: null, status: 'guest' });
    setIsAccountOpen(false);
    startFresh();
  };

  // --- Modifiche struttura ---
  const updateLine = useCallback((catId: string, accId: string, lineId: string, field: keyof BudgetLine, value: string | number | string[]) => {
    setCategories(prev => mapAccount(prev, catId, accId, a => ({ ...a, lines: a.lines.map(l => l.id === lineId ? { ...l, [field]: value } : l) })));
  }, [setCategories]);

  const addLine = useCallback((catId: string, accId: string, afterId?: string) => {
    const line = createEmptyLine('', fringes);
    setCategories(prev => mapAccount(prev, catId, accId, a => {
      const idx = afterId ? a.lines.findIndex(l => l.id === afterId) : -1;
      const lines = [...a.lines];
      lines.splice(idx >= 0 ? idx + 1 : lines.length, 0, line);
      return { ...a, lines };
    }));
    return line.id;
  }, [fringes, setCategories]);

  const duplicateLine = useCallback((catId: string, accId: string, lineId: string) => {
    setCategories(prev => mapAccount(prev, catId, accId, a => {
      const idx = a.lines.findIndex(l => l.id === lineId);
      if (idx < 0) return a;
      const lines = [...a.lines];
      lines.splice(idx + 1, 0, { ...a.lines[idx], id: newId('l') });
      return { ...a, lines };
    }));
  }, [setCategories]);

  const deleteLine = useCallback((catId: string, accId: string, lineId: string) => {
    setCategories(prev => mapAccount(prev, catId, accId, a => ({ ...a, lines: a.lines.filter(l => l.id !== lineId) })));
  }, [setCategories]);

  const addAccount = useCallback((catId: string) => {
    const id = newId('acc');
    setCategories(prev => prev.map(c => {
      if (c.id !== catId) return c;
      const codes = c.accounts.map(a => parseInt(a.code, 10)).filter(n => !isNaN(n));
      const code = String(codes.length ? Math.max(...codes) + 1 : parseInt(c.code, 10) + 1);
      return { ...c, accounts: [...c.accounts, { id, code, name: 'Nuovo conto', total: 0, lines: [createEmptyLine('', fringes)] }] };
    }));
    return id;
  }, [fringes, setCategories]);

  const handleCreateFolder = () => {
    if (!newFolderName.trim()) { alert('Il nome della categoria è obbligatorio.'); return; }
    let code = newFolderCode.trim();
    if (!code) {
      const codes = categories.map(c => parseInt(c.code, 10)).filter(c => !isNaN(c));
      code = String((codes.length ? Math.max(...codes) : 0) + 100);
    }
    if (categories.some(c => c.code === code)) { alert(`Il codice ${code} è già usato.`); return; }
    const cat: Category = { id: newId('cat'), code, name: newFolderName.trim().toUpperCase(), accounts: [], total: 0 };
    // ordinato per codice: la sezione (ATL/Produzione/Post) dipende dal codice
    setCategories(prev => [...prev, cat].sort((a, b) => (parseInt(a.code, 10) || 0) - (parseInt(b.code, 10) || 0)));
    setIsAddFolderModalOpen(false);
    setNewFolderName('');
    setNewFolderCode('');
  };

  // --- Archivio ---
  const handleImport = (lines: ImportedLine[], mode: 'replace' | 'append') => {
    if (readOnly) { alert('Questo budget condiviso è in sola lettura.'); return; }
    // copia di sicurezza: l'import può sostituire voci esistenti
    const backup: ArchiveEntry = { ...mine(currentEntry), id: 'sav-' + Date.now(), kind: 'version', title: `${projectTitle} (prima dell'import)` };
    persistArchive([backup, ...archive]);
    if (cloud.email) cloudCall(() => cloudApi.pushRow(entryToRow(backup, 'version')));
    setCategories(prev => mergeImport(prev, lines, mode));
    setNav({ type: 'root' });
  };

  const handleArchiveBudget = () => {
    const version: ArchiveEntry = { ...mine(currentEntry), id: 'sav-' + Date.now(), kind: 'version' };
    const saved = persistArchive([version, ...archive]);
    if (cloud.email) cloudCall(() => cloudApi.pushRow(entryToRow(version, 'version')));
    alert(saved ? 'Versione salvata nell’archivio.' : 'Spazio del browser esaurito: la versione non è salvata su questo dispositivo. Scarica un backup dall’Archivio.');
  };

  const applySnapshot = (s: Snapshot) => {
    setStorageFull(!saveLocal(CURRENT_PROJECT_KEY, s));
    setProjectId(s.projectId); setProjectTitleRaw(s.projectTitle); setCategoriesRaw(s.categories);
    setFringesRaw(s.fringes); setGlobalsRaw(s.globals); setMarkupsRaw(s.markups); setAvailableBudgetRaw(s.availableBudget); setScheduleRaw(s.schedule || null); setTaxCreditRaw(s.taxCredit || null);
    setShare(s.share || null);
    setNav({ type: 'root' }); setView('topsheet');
  };

  /** Un budget online si riapre e continua; una versione è congelata, quindi si apre come copia nuova. */
  const openEntry = (e: ArchiveEntry) => {
    if (e.kind === 'budget' && e.updatedAt) setMeta(e.id, { at: e.updatedAt, hash: entryHash(e) });
    applyOpen(e);
  };
  const applyOpen = (e: ArchiveEntry) => applySnapshot({
    projectId: e.kind === 'budget' ? e.id : newId('prj'),
    projectTitle: e.kind === 'budget' ? e.title : `${e.title} (da versione)`,
    fringes: e.fringes, categories: migrateCategories(e.categories),
    availableBudget: e.availableBudget || null, globals: e.globals || DEFAULT_GLOBALS, markups: e.markups || [], schedule: e.schedule || null, taxCredit: e.taxCredit || null,
    share: e.kind === 'budget' && e.ownerId ? { ownerId: e.ownerId, role: e.role || 'view', ownerEmail: e.ownerEmail || '' } : null,
  });

  const handleLoadBudget = (e: ArchiveEntry) => {
    persistArchive(stashCurrent(archive).filter(a => !(e.kind === 'budget' && a.id === e.id)));
    openEntry(e);
  };

  const handleRename = (id: string, title: string) => {
    persistArchive(archive.map(a => a.id === id ? { ...a, title } : a));
    if (cloud.email) cloudCall(() => cloudApi.renameRow(id, title));
  };

  const handleDelete = (id: string) => {
    if (archive.find(a => a.id === id)?.ownerId) return;
    if (!confirm('Eliminare definitivamente questo budget? Non si può annullare.')) return;
    persistArchive(archive.filter(a => a.id !== id));
    if (cloud.email) cloudCall(() => cloudApi.deleteRow(id));
  };

  const performReset = () => {
    persistArchive(stashCurrent(archive));
    startFresh();
    setIsResetModalOpen(false);
  };

  const startFresh = () => {
    let base = getChartOfAccountsTemplate();
    try {
      const custom = localStorage.getItem(CUSTOM_TEMPLATE_KEY);
      if (custom) base = JSON.parse(custom);
    } catch (e) { console.error('Template personalizzato non leggibile', e); }
    const cats = base.map(cat => ({
      ...cat, id: newId('cat'), total: 0,
      accounts: cat.accounts.map(acc => ({
        ...acc, id: newId('acc'), total: 0,
        // oneri come nel modello: l'INPS non va su noleggi e acquisti
        lines: acc.lines.map(line => ({ ...createEmptyLine(line.description), unit: line.unit || 'D', fringeIds: line.fringeIds || [] })),
      })),
    }));
    applySnapshot({ projectId: newId('prj'), projectTitle: t.newProject, fringes: DEFAULT_FRINGES, categories: cats,
      availableBudget: null, globals: DEFAULT_GLOBALS, markups: DEFAULT_MARKUPS });
  };

  const handleSaveTemplate = () => {
    if (!confirm("Salvare la struttura attuale (categorie, conti, descrizioni) come modello per i nuovi budget?")) return;
    const tpl = computed.map(cat => ({ ...cat, total: 0, accounts: cat.accounts.map(acc => ({ ...acc, total: 0,
      lines: acc.lines.map(l => ({ ...l, total: 0, amount: '1', rate: '0', multiplierX: '1' })) })) }));
    alert(saveLocal(CUSTOM_TEMPLATE_KEY, tpl) ? 'Modello salvato: verrà usato per ogni nuovo budget.' : 'Spazio del browser esaurito: il modello non è stato salvato.');
  };

  const handleBackup = () => {
    saveLocal(CURRENT_PROJECT_KEY, { projectId, projectTitle, fringes, categories: computed, availableBudget, globals, markups, schedule, taxCredit, share });
    downloadText(exportBackup(), `backup-plan-budget-pro-${new Date().toLocaleDateString('sv-SE')}.json`);
  };
  const handleRestore = async (file: File) => {
    if (!confirm('Ripristinare il backup? Il budget aperto viene sostituito da quello del backup (quello attuale resta in archivio). Le versioni si aggiungono a quelle già presenti.')) return;
    try {
      const text = await file.text();
      const keep: ArchiveEntry[] = currentEntry.total > 0 ? [{ ...mine(currentEntry), id: 'sav-' + Date.now(), kind: 'version', title: `${projectTitle} (prima del ripristino)` }] : [];
      if (!persistArchive([...keep, ...archive])) throw new Error('Spazio del browser esaurito: il backup non è stato ripristinato.');
      importBackup(text);
      restoring.current = true;   // il salvataggio in uscita riscriverebbe i dati vecchi
      window.location.reload();
    } catch (e) { alert((e as Error).message); }
  };

  const goTo = (v: BudgetView) => { setView(v); setCompareWith(null); if (v === 'topsheet') setNav({ type: 'root' }); };

  if (isLoadingShared) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500">Caricamento budget condiviso…</p>
      </div>
    );
  }

  const over = summary.variance !== null && summary.variance < 0;

  return (
    <div className="flex h-screen w-full bg-slate-50 overflow-hidden text-slate-900 font-sans">
      <Sidebar
        view={view}
        summary={summary}
        isOpen={isSidebarOpen}
        onNavigate={goTo}
        onArchiveBudget={handleArchiveBudget}
        onResetBudget={() => setIsResetModalOpen(true)}
        onSaveTemplate={handleSaveTemplate}
        onBackToSuite={onBack}
        cloud={cloud}
        onOpenAccount={() => setIsAccountOpen(true)}
        onClose={() => setIsSidebarOpen(false)}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full">
        <header className="tutorial-budget-header bg-white border-b border-slate-200 px-3 md:px-6 h-16 flex items-center gap-3 shrink-0 print:hidden">
          <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden p-2 -ml-1 rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Apri menu">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
              <span>Plan Budget Pro</span>
              <button onClick={() => startTutorial('budget')} className="hover:text-indigo-600" title="Tutorial" aria-label="Avvia tutorial">?</button>
            </div>
            <input
              value={projectTitle}
              onChange={e => setProjectTitle(e.target.value.toUpperCase())}
              onBlur={e => { if (!e.target.value.trim()) setProjectTitle(t.newProject); }}
              maxLength={60}
              readOnly={readOnly}
              aria-label="Titolo progetto"
              className="block w-full max-w-[420px] bg-transparent text-base md:text-lg font-bold tracking-tight text-slate-900 truncate outline-none rounded focus:bg-slate-50 focus:ring-2 focus:ring-indigo-500/30 -ml-1 px-1"
            />
          </div>
          {!readOnly && (
            <div className="flex shrink-0">
              {([['undo', 'Annulla', 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3'], ['redo', 'Ripeti', 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3']] as const).map(([dir, label, d]) => (
                <button key={dir} onClick={() => stepHistory(dir)} disabled={!undoState[dir]} aria-label={label} title={`${label} (Ctrl+${dir === 'undo' ? 'Z' : 'Y'})`}
                  className={`p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent ${dir === 'redo' ? 'hidden sm:block' : ''}`}>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={d} /></svg>
                </button>
              ))}
            </div>
          )}
          {share && (
            <span className="hidden md:inline-flex shrink-0 items-center rounded-full bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-1 text-xs font-medium max-w-[220px] truncate" title={`Budget di ${share.ownerEmail}`}>
              Condiviso da {share.ownerEmail || 'un altro account'} · {readOnly ? 'sola lettura' : 'puoi modificare'}
            </span>
          )}
          {!share && cloud.email && (
            <button onClick={() => setIsShareOpen(true)} className="hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50" title="Condividi con altri account SmartSet">
              Condividi
            </button>
          )}
          <button onClick={() => goTo('report')} className="text-right shrink-0 rounded-lg px-2 py-1 hover:bg-slate-50" title="Apri report">
            <span className="block text-[11px] font-medium text-slate-400">Totale generale</span>
            <span className="block font-mono tabular-nums text-lg md:text-xl font-semibold text-slate-900 leading-tight">{formatEUR(summary.grandTotal, 0)}</span>
          </button>
          {summary.variance !== null && (
            <div className={`hidden sm:block text-right shrink-0 rounded-lg px-3 py-1 ${over ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
              <span className="block text-[11px] font-medium opacity-70">{over ? 'Sforamento' : 'Margine'}</span>
              <span className="block font-mono tabular-nums text-sm font-semibold">{formatEUR(Math.abs(summary.variance), 0)}</span>
            </div>
          )}
        </header>
        {storageFull && (
          <div className="bg-red-50 border-b border-red-200 px-3 md:px-6 py-2 text-sm text-red-800 flex flex-wrap items-center gap-3 print:hidden" role="alert">
            <span className="flex-1 min-w-[200px]">Lo spazio del browser è esaurito: le ultime modifiche non sono salvate su questo dispositivo{cloud.status === 'synced' ? ', ma sono al sicuro online' : ''}.</span>
            <button onClick={() => downloadText(JSON.stringify({ app: 'plan-budget-pro', version: 1, data: { [CURRENT_PROJECT_KEY]: JSON.stringify({ projectId, projectTitle, fringes, categories: computed, availableBudget, globals, markups, schedule, taxCredit, share }) } }), 'budget-aperto.json')}
              className="px-3 py-1.5 rounded-lg bg-red-800 text-white font-medium">Scarica il budget aperto</button>
          </div>
        )}
        {readOnly && (
          <div className="bg-amber-50 border-b border-amber-200 px-3 md:px-6 py-2 text-xs text-amber-900 print:hidden" role="status">
            Budget di {share?.ownerEmail || 'un altro account'} in sola lettura: le modifiche non vengono applicate. Per lavorarci, «Salva versione» ne crea una copia tua.
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          <Suspense fallback={<p className="p-6 text-sm text-slate-500" role="status">Caricamento…</p>}>
          {view === 'topsheet' && (
            <BudgetTable
              categories={computed}
              summary={summary}
              globals={globals}
              fringes={fringes}
              nav={nav}
              onNavigate={setNav}
              onUpdateLine={updateLine}
              onAddLine={addLine}
              onDuplicateLine={duplicateLine}
              onDeleteLine={deleteLine}
              onAddAccount={addAccount}
              onAddCategory={() => setIsAddFolderModalOpen(true)}
              onImport={() => setIsImportOpen(true)}
              onUpdateCategory={(catId, patch) => setCategories(prev => prev.map(c => c.id === catId ? { ...c, ...patch } : c))}
              onUpdateAccount={(catId, accId, patch) => setCategories(prev => mapAccount(prev, catId, accId, a => ({ ...a, ...patch })))}
              onDeleteAccount={(catId, accId) => setCategories(prev => prev.map(c => c.id === catId ? { ...c, accounts: c.accounts.filter(a => a.id !== accId) } : c))}
              onDeleteCategory={catId => setCategories(prev => prev.filter(c => c.id !== catId))}
              onOpenSettings={() => goTo('settings')}
            />
          )}

          {view === 'settings' && (
            <SettingsPanel
              globals={globals} fringes={fringes} markups={markups} availableBudget={availableBudget} summary={summary}
              onGlobals={setGlobals} onFringes={setFringes} onMarkups={setMarkups} onAvailableBudget={setAvailableBudget}
              schedule={schedule} onSchedule={setSchedule} signedIn={!!cloud.email} onOpenAccount={() => setIsAccountOpen(true)}
            />
          )}

          {view === 'actuals' && (
            <ActualsView projectTitle={projectTitle} categories={computed}
              onUpdateAccount={(catId, accId, patch) => setCategories(prev => mapAccount(prev, catId, accId, a => ({ ...a, ...patch })))} />
          )}

          {view === 'mic' && (
            <MicView
              projectTitle={projectTitle} categories={computed} summary={summary} markups={markups} onMarkups={setMarkups}
              taxCredit={taxCredit} onTaxCredit={setTaxCredit}
              onUpdateCategory={(catId, patch) => setCategories(prev => prev.map(c => c.id === catId ? { ...c, ...patch } : c))}
              onUpdateAccount={(catId, accId, patch) => setCategories(prev => mapAccount(prev, catId, accId, a => ({ ...a, ...patch })))}
            />
          )}

          {view === 'report' && (
            <BudgetReport
              key={projectId}
              projectId={projectId}
              projectTitle={projectTitle}
              categories={computed}
              fringes={fringes}
              globals={globals}
              markups={markups}
              availableBudget={availableBudget}
              summary={summary}
              grandTotal={summary.grandTotal}
              onBack={() => goTo('topsheet')}
            />
          )}

          {view === 'archive' && compareWith && (
            <CompareView version={compareWith} currentTitle={projectTitle} current={computed} currentTotal={summary.grandTotal} onClose={() => setCompareWith(null)} />
          )}

          {view === 'archive' && !compareWith && (
            <SavedBudgetsList
              archive={archive}
              onLoad={handleLoadBudget}
              onRename={handleRename}
              onDelete={handleDelete}
              signedIn={!!cloud.email}
              onOpenAccount={() => setIsAccountOpen(true)}
              onCompare={setCompareWith}
              onBack={() => goTo('topsheet')}
              onBackup={handleBackup}
              onRestore={handleRestore}
            />
          )}
          </Suspense>
        </div>
      </main>

      {isResetModalOpen && (
        <Modal onClose={() => setIsResetModalOpen(false)}>
          <h3 className="text-lg font-bold">Nuovo budget?</h3>
          <p className="mt-2 text-sm text-slate-500">Il budget attuale resta in archivio, tra gli altri budget: puoi riaprirlo e continuare quando vuoi.</p>
          <div className="mt-6 flex gap-2 justify-end">
            <button onClick={() => setIsResetModalOpen(false)} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100">Annulla</button>
            <button onClick={performReset} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-700">Crea nuovo</button>
          </div>
        </Modal>
      )}

      {conflict && (
        <Modal onClose={() => {}}>
          <h3 className="text-lg font-bold">Budget modificato su un altro dispositivo</h3>
          <p className="mt-2 text-sm text-slate-600">
            «{conflict.name}» è stato salvato online alle {new Date(conflict.updated_at).toLocaleString('it-IT', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })} da un altro dispositivo,
            mentre qui avevi modifiche non ancora salvate. Il salvataggio automatico è in pausa finché non scegli.
          </p>
          <div className="mt-5 space-y-2">
            <button onClick={() => resolveConflict('online')} className="w-full text-left rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <span className="block text-sm font-semibold">Usa la versione online</span>
              <span className="block text-xs text-slate-500">Le modifiche di questo dispositivo restano come versione in archivio.</span>
            </button>
            <button onClick={() => resolveConflict('mine')} className="w-full text-left rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <span className="block text-sm font-semibold">Tieni la versione di questo dispositivo</span>
              <span className="block text-xs text-slate-500">Sostituisce quella online. Le modifiche fatte altrove vanno perse.</span>
            </button>
          </div>
        </Modal>
      )}

      <Suspense fallback={null}>
      {isImportOpen && <ImportModal globals={globals} onImport={handleImport} onClose={() => setIsImportOpen(false)} />}

      {isShareOpen && cloud.email && (
        <ShareModal projectId={projectId} projectTitle={projectTitle} ownerEmail={cloud.email} onClose={() => setIsShareOpen(false)} />
      )}
      </Suspense>
      {isAccountOpen && (
        <AccountModal cloud={cloud} recovery={authReturn === 'recovery'} onSignedIn={syncAfterLogin}
          onSignOut={handleSignOut} onClose={() => setIsAccountOpen(false)} />
      )}

      {isAddFolderModalOpen && (
        <Modal onClose={() => setIsAddFolderModalOpen(false)}>
          <h3 className="text-lg font-bold">Nuova categoria</h3>
          <p className="mt-1 text-sm text-slate-500">Il codice decide la sezione: sotto 1500 ATL, fino a 3399 produzione, fino a 3899 post, oltre altri costi.</p>
          <div className="mt-5 grid grid-cols-[110px_1fr] gap-3">
            <label className="text-xs font-medium text-slate-500">Codice
              <input value={newFolderCode} onChange={e => setNewFolderCode(e.target.value.replace(/\D/g, ''))} placeholder="auto"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-indigo-500/40" />
            </label>
            <label className="text-xs font-medium text-slate-500">Nome
              <input autoFocus value={newFolderName} onChange={e => setNewFolderName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
                placeholder="es. VFX" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40" />
            </label>
          </div>
          <div className="mt-6 flex gap-2 justify-end">
            <button onClick={() => setIsAddFolderModalOpen(false)} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100">Annulla</button>
            <button onClick={handleCreateFolder} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500">Crea</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default BudgetApp;
