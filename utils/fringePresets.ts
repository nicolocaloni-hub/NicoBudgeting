/**
 * Oneri sociali italiani pronti da aggiungere. Aliquote a carico della produzione (datore/committente).
 * Verificate a dicembre 2026: le aliquote cambiano, ricontrollarle ogni anno col consulente del lavoro.
 */
export interface FringePreset { name: string; rate: number; note: string; source: string }

export const FRINGE_PRESETS_CHECKED = '12/2026';

export const FRINGE_PRESETS: FringePreset[] = [
  { name: 'INPS spettacolo FPLS (datore)', rate: 0.2381, note: 'IVS 33% di cui 23,81% a carico del datore o committente',
    source: 'https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.50286.denuncia-e-versamento-dei-contributi-ex-enpals-fondo-pensioni-lavoratori-dello-spettacolo-e-fondo-pensioni-sportivi-professionisti-.html' },
  { name: 'Contributi minori spettacolo (malattia, maternità…)', rate: 0.0328, note: 'Da verificare: valore di fonte non aggiornata al 2026',
    source: 'https://ntplusdiritto.ilsole24ore.com/art/enpals-insorgenza-obbligo-contributivo-confronti-lavoratori-autonomi-AERn5D8C' },
  { name: 'Contributo 1% IDIS (datore)', rate: 0.01, note: "1% dell'imponibile contributivo, dal 2024",
    source: 'https://www.fiscoetasse.com/files/18159/circolare-56-del-08-04-2024.pdf' },
  { name: 'Gestione separata co.co.co. (quota committente)', rate: 0.2248, note: '2/3 di 33,72% (senza DIS-COLL), circolare INPS 8/2026',
    source: 'https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.02.gestione-separata-le-aliquote-contributive-per-il-2026.html' },
  { name: 'Gestione separata co.co.co. con DIS-COLL (quota committente)', rate: 0.2335, note: '2/3 di 35,03%, circolare INPS 8/2026',
    source: 'https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.02.gestione-separata-le-aliquote-contributive-per-il-2026.html' },
  { name: 'INAIL (tasso della tua polizza)', rate: 0, note: 'Il tasso dipende dalla voce di tariffa: scrivilo tu', source: 'https://www.inail.it' },
];
