import React, { useState } from 'react';
import { ArchiveEntry } from '../../types';
import { CashflowSettings, CashflowMovement } from '../../types/cashflow';
import { addDays, cashflowTotals, periodError, todayISO } from '../../utils/cashflow';
import { tryEvaluate } from '../../utils/calculations';
import { readLocal, saveLocal } from '../../utils/storage';
import { useTutorial } from '../../contexts/TutorialContext';

const ARCHIVE_KEY = 'nicobudget_archive_v1';
const SETTINGS_KEY_PREFIX = 'nccf_settings_';
const MOVEMENTS_KEY_PREFIX = 'nccf_movements_';

const getInitialSettings = (productionId: string): CashflowSettings => {
  const today = todayISO();
  return {
    productionId,
    startDate: today,
    endDate: addDays(today, 30),
    initialCash: 10000,
    threshold: 2000
  };
};

const CashflowHome: React.FC<{ onSelect: (id: string) => void, onBack: () => void }> = ({ onSelect, onBack }) => {
  const { startTutorial } = useTutorial();
  const [productions, setProductions] = useState<ArchiveEntry[]>(() => readLocal(ARCHIVE_KEY, []));
  const [editingSettings, setEditingSettings] = useState<CashflowSettings | null>(null);
  const [productionToDelete, setProductionToDelete] = useState<string | null>(null);
  
  // Stati per la creazione di un nuovo cashflow
  const [isCreationModalOpen, setIsCreationModalOpen] = useState(false);
  const [newFlowData, setNewFlowData] = useState(() => {
    const now = new Date();
    const dateStr = todayISO(now);
    return {
      title: `NUOVO CASHFLOW ${now.toLocaleDateString('it-IT')}`,
      date: dateStr,
      endDate: addDays(dateStr, 30),
      initialCash: ''
    };
  });

  React.useEffect(() => {
    if (localStorage.getItem('tutorialFlow') === 'active') {
      localStorage.removeItem('tutorialFlow');
      startTutorial('cashflow');
    }
  }, [startTutorial]);

  const handleOpenSettings = (prod: ArchiveEntry) => {
    setEditingSettings(readLocal<CashflowSettings | null>(`${SETTINGS_KEY_PREFIX}${prod.id}`, null) || getInitialSettings(prod.id));
  };

  const handleCreateNewFlow = () => {
    // stesso lettore del budget: "10.000" vale diecimila, non dieci
    const cash = tryEvaluate(newFlowData.initialCash.replace(/[€\s]/g, ''), []);
    if (cash === null) {
      alert("Inserire un importo valido per la cassa iniziale.");
      return;
    }

    const wrong = periodError(newFlowData.date, newFlowData.endDate);
    if (wrong) { alert(wrong); return; }

    const newId = 'prj-' + Math.random().toString(36).substr(2, 9);
    
    // 1. Crea l'entry in archivio
    const newEntry: ArchiveEntry = {
      id: newId,
      title: newFlowData.title.trim() || `CASHFLOW ${newFlowData.date}`,
      date: new Date().toLocaleDateString('it-IT'),
      total: 0,
      categories: [],
      fringes: []
    };


    // 2. Crea le impostazioni Cashflow
    const newSettings: CashflowSettings = {
      productionId: newId,
      startDate: newFlowData.date,
      endDate: newFlowData.endDate,
      initialCash: cash,
      threshold: cash * 0.1 // 10% di default
    };
    if (!saveLocal(`${SETTINGS_KEY_PREFIX}${newId}`, newSettings) || !saveLocal(ARCHIVE_KEY, [newEntry, ...productions])) {
      localStorage.removeItem(`${SETTINGS_KEY_PREFIX}${newId}`);
      alert('Spazio del browser esaurito: il cashflow non è stato creato.');
      return;
    }

    onSelect(newId);
  };

  const handleDeleteProduction = (id: string) => {
    setProductionToDelete(id);
  };

  const confirmDeleteProduction = () => {
    if (productionToDelete) {
      const nextProductions = productions.filter(p => p.id !== productionToDelete);
      setProductions(nextProductions);
      localStorage.setItem(ARCHIVE_KEY, JSON.stringify(nextProductions));
      localStorage.removeItem(`${SETTINGS_KEY_PREFIX}${productionToDelete}`);
      localStorage.removeItem(`${MOVEMENTS_KEY_PREFIX}${productionToDelete}`);
      localStorage.removeItem(`ncbp_reportNotes_${productionToDelete}`);
      setProductionToDelete(null);
    }
  };

  const saveSettings = () => {
    if (!editingSettings) return;
    const wrong = periodError(editingSettings.startDate, editingSettings.endDate);
    if (wrong) { alert(wrong); return; }
    if (!saveLocal(`${SETTINGS_KEY_PREFIX}${editingSettings.productionId}`, editingSettings)) { alert('Spazio del browser esaurito: i parametri non sono stati salvati.'); return; }
    onSelect(editingSettings.productionId);
  };

  const isCreateDisabled = !newFlowData.initialCash || newFlowData.endDate < newFlowData.date;

  return (
    <div className={`min-h-screen bg-slate-50 p-6 md:p-12 font-sans ${(editingSettings || isCreationModalOpen) ? 'overflow-hidden' : ''}`}>
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="flex items-center justify-between">
          <button onClick={onBack} aria-label="Torna alla suite" className="p-2 hover:bg-white rounded-xl text-slate-400 border border-transparent hover:border-slate-200 transition-all">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tighter uppercase leading-none text-center">Cashflow Daily</h1>
            <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-widest mt-1 text-center">Gestione Movimenti e Proiezioni</p>
          </div>
          <button 
            onClick={() => startTutorial('cashflow')} 
            className="p-1.5 hover:bg-white rounded-xl text-indigo-400 hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-all"
            title="Avvia Tutorial"
            aria-label="Avvia Tutorial"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </button>
        </header>

        <div className="tutorial-cashflow-list grid grid-cols-1 md:grid-cols-2 gap-4 pb-24">
          {productions.length === 0 && (
            <div className="col-span-2 py-20 text-center bg-white rounded-3xl border-2 border-dashed border-slate-200">
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">Tocca il tasto + per iniziare.</p>
            </div>
          )}
          {productions.map(prod => {
            const initialC = readLocal<CashflowSettings | null>(`${SETTINGS_KEY_PREFIX}${prod.id}`, null)?.initialCash || 0;
            const stats = cashflowTotals(initialC, readLocal<CashflowMovement[]>(`${MOVEMENTS_KEY_PREFIX}${prod.id}`, []));
            
            return (
              <div 
                key={prod.id} 
                className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:border-indigo-200 transition-all group relative flex flex-col min-h-[160px] focus-within:ring-2 focus-within:ring-indigo-500"
              >
                <div className="flex justify-between items-start mb-4">
                  <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">{prod.date}</span>
                  <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </div>
                </div>
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-1 truncate pr-8">
                  {/* il pulsante copre tutta la scheda: si apre anche da tastiera */}
                  <button onClick={() => handleOpenSettings(prod)} className="uppercase outline-none after:absolute after:inset-0 after:rounded-[2rem]">{prod.title}</button>
                </h3>
                <div className="mt-auto flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Cassa Disponibile</span>
                    <p className="text-indigo-600 font-bold mono-font text-sm">{stats.balance.toLocaleString('it-IT')}€</p>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); handleDeleteProduction(prod.id); }} aria-label={`Elimina ${prod.title}`} className="relative z-10 p-3 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button 
        onClick={() => setIsCreationModalOpen(true)}
        aria-label="Crea nuovo Cashflow Daily"
        className="tutorial-cashflow-new fixed bottom-4 right-4 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-2xl flex items-center justify-center hover:bg-indigo-500 transition-all active:scale-90 z-50 focus:outline-none"
      >
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" />
        </svg>
      </button>

      {isCreationModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="p-8 space-y-6">
              <div className="text-center">
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">Nuovo Cashflow Daily</h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-1">Inizia il monitoraggio quotidiano</p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Titolo Progetto</label>
                  <input 
                    type="text" 
                    value={newFlowData.title} 
                    onChange={e => setNewFlowData({...newFlowData, title: e.target.value.toUpperCase()})}
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-xs font-black outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Giorno di Inizio</label>
                    <input 
                      type="date" 
                      value={newFlowData.date} 
                      onChange={e => {
                        const newStart = e.target.value;
                        setNewFlowData(prev => ({
                          ...prev, 
                          date: newStart,
                          endDate: newStart > prev.endDate ? newStart : prev.endDate
                        }));
                      }}
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Giorno di Fine</label>
                    <input 
                      type="date" 
                      min={newFlowData.date}
                      value={newFlowData.endDate} 
                      onChange={e => setNewFlowData({...newFlowData, endDate: e.target.value})}
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Cassa Iniziale (€)</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      placeholder="0,00"
                      value={newFlowData.initialCash} 
                      onChange={e => setNewFlowData({...newFlowData, initialCash: e.target.value})}
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-4 pr-8 py-3 text-sm font-black text-indigo-600 outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-black text-slate-300">€</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  onClick={() => setIsCreationModalOpen(false)} 
                  className="flex-1 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 rounded-2xl transition-all h-[50px]"
                >
                  Annulla
                </button>
                <button 
                  disabled={isCreateDisabled}
                  onClick={handleCreateNewFlow}
                  className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100 hover:bg-indigo-500 transition-all active:scale-95 h-[50px] disabled:opacity-50 disabled:active:scale-100"
                >
                  CREA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="p-8 space-y-6">
              <div className="text-center">
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">Parametri Cashflow</h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-1">Configura il monitoraggio finanziario</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Data Inizio</label>
                  <input type="date" value={editingSettings.startDate} onChange={e => setEditingSettings({...editingSettings, startDate: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Data Fine</label>
                  <input type="date" value={editingSettings.endDate} onChange={e => setEditingSettings({...editingSettings, endDate: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Cassa Iniziale (€)</label>
                <input type="number" value={editingSettings.initialCash} onChange={e => setEditingSettings({...editingSettings, initialCash: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-black text-indigo-600 outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]" />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Soglia Allarme (€)</label>
                <input type="number" value={editingSettings.threshold} onChange={e => setEditingSettings({...editingSettings, threshold: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-black text-red-500 outline-none focus:ring-2 focus:ring-indigo-500 h-[50px]" />
              </div>

              <div className="pt-4 flex gap-3">
                <button onClick={() => setEditingSettings(null)} className="flex-1 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 rounded-2xl transition-all h-[50px]">Annulla</button>
                <button onClick={saveSettings} className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100 hover:bg-indigo-500 transition-all h-[50px]">Apri Dashboard</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {productionToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col p-6 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mb-4 mx-auto">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-2 text-center">Eliminare questa produzione?</h3>
            <p className="text-sm text-slate-500 text-center mb-8">Si cancellano anche i movimenti e il budget collegato nell’archivio di Plan Budget Pro. Non si può annullare.</p>
            
            <div className="flex gap-3 w-full">
              <button 
                onClick={() => setProductionToDelete(null)}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-bold transition-all active:scale-[0.98]"
              >
                Annulla
              </button>
              <button 
                onClick={confirmDeleteProduction}
                className="flex-1 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl text-sm font-bold shadow-sm shadow-red-200 transition-all active:scale-[0.98]"
              >
                Elimina
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CashflowHome;