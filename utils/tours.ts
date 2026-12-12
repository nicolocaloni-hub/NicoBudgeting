// Guide di Plan Budget Pro, una per schermata. Il target si risolve al momento dell'avvio:
//   'body'                 riquadro al centro
//   selettore CSS          primo elemento visibile, es. 'main h1'
//   'text:Etichetta'       elemento che contiene esattamente quel testo
//   'section:Etichetta'    la <section> che contiene quel testo
//   '…|selettore'          risale all'antenato più vicino che corrisponde
// I passi senza un elemento visibile (es. menu chiuso su telefono) vengono saltati.

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center' | 'auto';
export interface TourStep { target: string; title: string; content: string; placement?: TourPlacement }

export type TourId = 'topsheet' | 'category' | 'account' | 'settings' | 'actuals' | 'mic' | 'report' | 'archive' | 'compare';

export const TOURS: Record<TourId, TourStep[]> = {
  topsheet: [
    { target: 'body', placement: 'center', title: 'Benvenuto in Plan Budget Pro',
      content: 'Ogni schermata ha una guida breve come questa. Puoi riaprirla quando vuoi dal pulsante «Guida» in alto.' },
    { target: 'header', placement: 'bottom', title: 'Titolo e totale',
      content: 'Clicca il titolo per rinominare il progetto. Il totale generale comprende oneri e maggiorazioni; con un budget disponibile vedi anche margine o sforamento.' },
    { target: 'text:Costi diretti|.grid', title: 'I numeri chiave',
      content: 'Costi diretti, oneri sociali, maggiorazioni e totale. Clicca «Maggiorazioni» per cambiarle.' },
    { target: '[aria-label="Cerca"]', title: 'Cerca',
      content: 'Trova un codice, un conto o una voce in tutto il budget.' },
    { target: 'button[title^="Importa"]', title: 'Importa da Excel o CSV',
      content: 'Porta dentro un budget esistente, anche esportato da Movie Magic. Vedi l\'anteprima prima di confermare, e una copia di sicurezza viene salvata da sola.' },
    { target: '.tutorial-budget-add-category', title: 'Nuova categoria',
      content: 'Il codice decide la sezione: sotto 1500 sopra la linea, fino a 3399 produzione, fino a 3899 post-produzione, oltre altri costi.' },
    { target: 'main section', title: 'Le categorie',
      content: 'Clicca una categoria per vederne i conti, poi un conto per scriverne le voci.' },
    { target: 'button[title^="Condividi con"]', title: 'Condividi',
      content: 'Invita altri account SmartSet per email, in sola lettura o con permesso di modifica.' },
    { target: '.tutorial-budget-sidebar', placement: 'right', title: 'Il menu',
      content: 'Globali e oneri, Consuntivo, Preventivo MiC, Report e PDF, Archivio. In fondo: salvataggio online, versioni e nuovo budget. Ogni schermata ha la sua guida.' },
    { target: '[aria-label="Apri menu"]', title: 'Il menu',
      content: 'Da qui apri Globali e oneri, Consuntivo, Preventivo MiC, Report, Archivio e il salvataggio online.' },
  ],
  category: [
    { target: 'nav[aria-label="Percorso"]', title: 'Dove sei',
      content: 'Il percorso: clicca «Top sheet» per tornare indietro.' },
    { target: 'text:+ Nuovo conto|.rounded-xl', title: 'I conti della categoria',
      content: 'Ogni riga è un conto con il suo totale. Cliccalo per scriverne le voci.' },
    { target: 'text:+ Nuovo conto', title: 'Nuovo conto',
      content: 'Aggiunge un conto alla categoria.' },
    { target: 'main textarea', title: 'Note',
      content: 'Appunti sulla categoria: ipotesi, preventivi, accordi.' },
  ],
  account: [
    { target: '[aria-label="Nome conto"]', title: 'Il conto',
      content: 'Nome modificabile. A destra il totale, oneri compresi.' },
    { target: '[data-cell$=":description"]', title: 'Una riga per voce',
      content: 'Descrizione, quantità, unità, moltiplicatore e tariffa: il totale della riga si calcola da solo.' },
    { target: '[aria-label="amount"]', title: 'Formule nei numeri',
      content: 'Scrivi 3x150, 1.200,50 o GIORNI*2: sotto la cella vedi il risultato. Se la formula è sbagliata la cella diventa rossa.' },
    { target: 'text:Oneri', title: 'Oneri sociali',
      content: 'Clicca gli oneri di una riga per scegliere quali contributi applicare. Si gestiscono in «Globali e oneri».' },
    { target: 'text:+ Nuova voce', title: 'Nuova voce',
      content: 'Aggiungi una riga. Sul computer basta Invio sull\'ultima riga, come in un foglio di calcolo; Maiusc+Invio torna su.' },
    { target: 'text:Modifica|.rounded-xl', title: 'Variabili globali',
      content: 'Le variabili che puoi usare nelle formule. «Modifica» le cambia per tutto il budget.' },
    { target: 'main textarea', title: 'Note del conto',
      content: 'Preventivi ricevuti, accordi, ipotesi: restano con il conto.' },
  ],
  settings: [
    { target: 'main h1', title: 'Regole di tutto il budget',
      content: 'Qui imposti quello che vale per ogni riga: variabili, oneri e maggiorazioni.' },
    { target: 'section:Budget disponibile', title: 'Budget disponibile',
      content: 'Il tetto finanziato. Il top sheet mostra margine o sforamento.' },
    { target: 'section:Piano di lavorazione', title: 'Collega Scheduling Pro',
      content: 'Scegli un piano: giorni di ripresa, settimane e giorni di ogni attore diventano variabili (GIORNI, SETTIMANE, CAST_NOME). Serve l\'accesso SmartSet.' },
    { target: 'section:Variabili globali', title: 'Variabili globali',
      content: 'Cambi il valore qui e cambiano tutte le righe che la usano. Se rinomini una variabile, aggiorna le formule.' },
    { target: 'section:Oneri sociali (fringe)', title: 'Oneri sociali',
      content: 'Percentuali sul costo della riga, con massimale. Da «Aggiungi un onere italiano» scegli INPS, gestione separata o IDIS già impostati.' },
    { target: 'section:Maggiorazioni sul totale', title: 'Maggiorazioni',
      content: 'Imprevisti, spese generali, fee di produzione: percentuali sul totale, in fondo al top sheet.' },
  ],
  actuals: [
    { target: 'main h1', title: 'Consuntivo',
      content: 'Registri quanto spendi davvero e lo confronti con il budget, conto per conto.' },
    { target: 'text:Registra una spesa|form', title: 'Registra una spesa',
      content: 'Scegli il conto, la data, il fornitore, il documento e l\'importo, poi «Aggiungi».' },
    { target: 'section:Cost report', title: 'Cost report',
      content: 'Budget, speso, stima finale e scostamento di ogni conto. La stima finale si modifica; clicca un conto per vedere le singole spese.' },
    { target: 'text:Esporta spese CSV', title: 'Esporta',
      content: 'Tutte le spese in un file CSV, per il commercialista o per Excel.' },
  ],
  mic: [
    { target: 'main h1', title: 'Preventivo MiC',
      content: 'Il budget riletto con le voci del piano dei costi DGCA, pronto per la domanda di tax credit.' },
    { target: '[role="tablist"]', title: 'Preventivo o consuntivo',
      content: 'Preventivo per la domanda; consuntivo per la rendicontazione, calcolato sullo speso registrato.' },
    { target: 'text:Costo eleggibile stimato|.grid', title: 'Sintesi',
      content: 'Costo complessivo, costo eleggibile e se rispetti i massimali.' },
    { target: 'section:Tax credit stimato', title: 'Tax credit',
      content: 'Scegli la tipologia dell\'opera: vedi credito, tranche e costo netto. La scelta resta salvata nel budget.' },
    { target: 'text:Sopra la linea (1.1, 1.2, 2.1, 2.2, 3.1)|section', title: 'Massimali',
      content: 'Sopra la linea, spese generali, producer\'s fee, oneri finanziari: la barra diventa rossa se superi il limite.' },
    { target: 'section:Piano dei costi', title: 'Piano dei costi',
      content: 'Ogni voce DGCA con i conti abbinati. Se un conto è nella voce sbagliata, cambialo dal menu a tendina.' },
    { target: 'text:Esporta PDF', title: 'Esporta',
      content: 'Il piano dei costi in PDF o CSV, da allegare alla domanda.' },
  ],
  report: [
    { target: 'text:Anteprima Report', title: 'Report',
      content: 'L\'anteprima del report sintetico, come verrà stampato.' },
    { target: '[title="Top sheet e dettaglio di ogni conto, impaginazione classica"]', title: 'Budget completo',
      content: 'Il PDF classico, in stile Movie Magic: top sheet e dettaglio di ogni conto con tutte le voci.' },
    { target: '[title="Condividi Budget"]', title: 'Link di sola lettura',
      content: 'Crea un link con una copia del budget di adesso, da mandare a chi non ha un account.' },
    { target: '[title="Esporta / Stampa PDF"]', title: 'Stampa',
      content: 'Stampa o salva in PDF il report sintetico.' },
  ],
  archive: [
    { target: 'main h1', title: 'Archivio',
      content: 'I tuoi budget e le versioni salvate.' },
    { target: 'section:Altri budget', title: 'Altri budget',
      content: 'Progetti vivi: riaprendoli continui a modificarli.' },
    { target: 'section:Condivisi con me', title: 'Condivisi con me',
      content: 'Budget di altri account. Chi li possiede decide se puoi modificarli.' },
    { target: 'section:Versioni salvate', title: 'Versioni',
      content: 'Copie congelate, ad esempio quella mandata alla Film Commission. Le crei con «Salva versione» nel menu.' },
    { target: 'text:Confronta', title: 'Confronta',
      content: 'Metti una versione accanto al budget attuale e vedi cosa è cambiato.' },
    { target: 'text:Apri', title: 'Apri',
      content: 'Apre il budget. Aprire una versione crea una copia modificabile.' },
  ],
  compare: [
    { target: 'main h1', title: 'Confronto versioni',
      content: 'Cosa è cambiato tra la versione scelta e il budget attuale.' },
    { target: 'main section', title: 'Conto per conto',
      content: 'Ogni conto è segnato come uguale, cambiato, aggiunto o tolto, con la differenza in euro.' },
    { target: 'text:← Archivio', title: 'Torna indietro',
      content: 'Torna all\'archivio.' },
  ],
};

const SEEN_KEY = 'pbp_tours_seen_v1';
export const seenTours = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { return []; } };
export const markTourSeen = (id: string) => {
  try { const s = seenTours(); if (!s.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([...s, id])); } catch { /* storage non disponibile */ }
};

const isVisible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth;
};
const xpathLiteral = (s: string) => (s.includes("'") ? `"${s}"` : `'${s}'`);

/** Primo elemento visibile per il target, 'body' per i riquadri centrali, null se manca. */
export const resolveTourTarget = (spec: string): HTMLElement | 'body' | null => {
  if (spec === 'body') return 'body';
  const [sel, up] = spec.split('|');
  let els: Element[];
  const m = /^(text|section):(.*)$/.exec(sel);
  if (m) {
    const xp = document.evaluate(`//*[text()[normalize-space(.)=${xpathLiteral(m[2])}]]`, document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    els = Array.from({ length: xp.snapshotLength }, (_, i) => xp.snapshotItem(i) as Element);
    if (m[1] === 'section') els = els.map(e => e.closest('section')).filter((e): e is HTMLElement => !!e);
  } else els = Array.from(document.querySelectorAll(sel));
  if (up) els = els.map(e => e.closest(up)).filter((e): e is HTMLElement => !!e);
  return (els.find(isVisible) as HTMLElement | undefined) || null;
};
