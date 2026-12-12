import type { GlobalVar } from '../types';

/**
 * Lettura del piano di lavorazione di Scheduling Pro (riga di scheduling_projects, campo data).
 * Solo i campi che servono al budget: i tipi completi vivono nel repo nico-scheduling-pro.
 */
export interface ScheduleSlice {
  project: { id: string; name: string; shootDays?: string[] };
  scenes?: { id: string; elementIds?: string[]; shootDay?: string }[];
  elements?: { id: string; name: string; category: string }[];
  stripboards?: { strips: { sceneId: string; order: number; isDayBreak?: boolean; isBanner?: boolean }[]; shootingDays?: string[] }[];
}

export interface ScheduleSummary {
  days: number;
  cast: { name: string; days: number }[];
  extrasDays: number;
}

/** Giorno di ripresa (1, 2, …) di ogni scena: dalle strisce di fine giornata, altrimenti dalla data della scena. */
const sceneDays = (s: ScheduleSlice): Map<string, string> => {
  const out = new Map<string, string>();
  const board = s.stripboards?.[0];
  const strips = [...(board?.strips || [])].sort((a, b) => a.order - b.order);
  if (strips.some(x => x.isDayBreak)) {
    let day = 1, hasScenes = false;
    for (const st of strips) {
      if (st.isDayBreak) { if (hasScenes) { day++; hasScenes = false; } continue; }
      if (st.isBanner || !st.sceneId) continue;
      out.set(st.sceneId, String(day));
      hasScenes = true;
    }
    return out;
  }
  (s.scenes || []).forEach(sc => { if (sc.shootDay) out.set(sc.id, sc.shootDay); });
  return out;
};

export const summarizeSchedule = (s: ScheduleSlice): ScheduleSummary => {
  const byScene = sceneDays(s);
  const planned = new Set(byScene.values()).size;
  const days = planned || s.project.shootDays?.length || s.stripboards?.[0]?.shootingDays?.length || 0;
  const daysOf = (elementId: string) => new Set(
    (s.scenes || []).filter(sc => sc.elementIds?.includes(elementId) && byScene.has(sc.id)).map(sc => byScene.get(sc.id)),
  ).size;
  const elements = s.elements || [];
  const cast = elements.filter(e => e.category === 'Cast').map(e => ({ name: e.name, days: daysOf(e.id) }))
    .filter(c => c.days > 0).sort((a, b) => b.days - a.days);
  const extras = new Set<string>();
  const extraIds = new Set(elements.filter(e => e.category === 'Comparse').map(e => e.id));
  (s.scenes || []).forEach(sc => { if (byScene.has(sc.id) && sc.elementIds?.some(id => extraIds.has(id))) extras.add(byScene.get(sc.id)!); });
  return { days, cast, extrasDays: extras.size };
};

/** Nome di variabile valido nelle formule: CAST_MARIO_ROSSI. */
export const castVarName = (name: string) =>
  'CAST_' + name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');

/**
 * Aggiorna le variabili globali con i numeri del piano. Le variabili create dal piano sono riconoscibili
 * dalla descrizione e vengono sostituite; quelle scritte a mano restano.
 */
export const SCHEDULE_TAG = 'da Scheduling Pro';
export const applySchedule = (globals: GlobalVar[], sum: ScheduleSummary, daysPerWeek: number): GlobalVar[] => {
  const set = new Map(globals.map(g => [g.name, g]));
  const put = (name: string, value: number, description: string) => {
    const old = set.get(name);
    set.set(name, { id: old?.id || `g-${name.toLowerCase()}`, name, value, description: `${description} (${SCHEDULE_TAG})` });
  };
  // le variabili del cast di un aggiornamento precedente che non esistono più vengono tolte
  for (const g of globals) if (g.name.startsWith('CAST_') && g.description.includes(SCHEDULE_TAG)) set.delete(g.name);
  put('GIORNI', sum.days, 'Giorni di ripresa');
  put('SETTIMANE', Math.ceil(sum.days / daysPerWeek), `Settimane di ripresa a ${daysPerWeek} giorni`);
  if (sum.extrasDays) put('GIORNI_COMPARSE', sum.extrasDays, 'Giorni con comparse');
  sum.cast.forEach(c => put(castVarName(c.name), c.days, `Giorni di ${c.name}`));
  return [...set.values()];
};
