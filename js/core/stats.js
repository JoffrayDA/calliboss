// Tout ce qui se calcule depuis les séances et les sorties. Rien ici n'est stocké.
import { addDays, mondayOf, today } from "./dates.js";
import { ADVANCE_AFTER, filled, hasLadder, levelOf, topKg, total } from "./model.js";
import { fmtKm } from "./run.js";

// Jours d'entraînement d'une activité (Set de dates).
export function datesOf(state, activity) {
  if (activity === "run") return new Set(state.runs.map((r) => r.date));
  return new Set(state.sessions.filter((s) => s.activity === activity).map((s) => s.date));
}
export function doneInWeek(state, activity, monday) {
  const end = addDays(monday, 7);
  return [...datesOf(state, activity)].filter((d) => d >= monday && d < end).length;
}
export function goalOf(state, activity) {
  return state.settings.goals[activity] || 0;
}
// Avancement de la semaine sur ses propres objectifs : { done, goal, pct } (done plafonné par activité).
export function weekProgress(state, monday = mondayOf(today())) {
  let done = 0, goal = 0;
  state.settings.activities.forEach((a) => {
    const g = goalOf(state, a);
    goal += g;
    done += Math.min(g, doneInWeek(state, a, monday));
  });
  return { done, goal, pct: goal ? Math.round((done / goal) * 100) : 0 };
}
// Semaines d'affilée où tous les objectifs sont atteints (la semaine en cours compte si déjà atteinte).
export function streak(state) {
  const full = (m) => {
    const w = weekProgress(state, m);
    return w.goal > 0 && w.done >= w.goal;
  };
  let monday = mondayOf(today());
  let n = full(monday) ? 1 : 0;
  monday = addDays(monday, -7);
  while (full(monday)) {
    n++;
    monday = addDays(monday, -7);
  }
  return n;
}

// Même ligne : même mouvement (nom), même lieu, et même exercice/palier du programme s'il y en a un.
// Le nom compte toujours : un mouvement remplacé ne reprend pas les chiffres de l'ancien.
const sameName = (a, b) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
export const sameLine = (a, b) => (a.exId ? a.exId === b.exId && a.stepId === b.stepId : true) && sameName(a, b) && !!a.home === !!b.home;

// Dernière perf notée pour une ligne (même exercice, même palier, même lieu), avant la date donnée.
export function lastPerf(state, entry, beforeId) {
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const s = state.sessions[i];
    if (s.id === beforeId) continue;
    const e = s.entries.find((x) => sameLine(x, entry) && filled(x.sets) > 0);
    if (e) return { date: s.date, sets: e.sets, loaded: !!e.loaded };
  }
  return null;
}
export function setsText(sets, loaded) {
  const done = sets.filter((s) => s.n > 0);
  if (!loaded) return sets.map((s) => s.n).join(" · ");
  const kgs = [...new Set(done.map((s) => s.kg || 0))];
  const kg = (v) => String(v).replace(".", ",");
  if (kgs.length === 1) return `${done.map((s) => s.n).join(" · ")} à ${kg(kgs[0])} kg`;
  return done.map((s) => `${s.n}×${kg(s.kg || 0)}`).join(" · ");
}

// Séance précédente du même programme.
export function prevSession(state, s) {
  if (!s.programId) return null;
  const i = state.sessions.indexOf(s);
  for (let j = (i < 0 ? state.sessions.length : i) - 1; j >= 0; j--) if (state.sessions[j].programId === s.programId) return state.sessions[j];
  return null;
}
// Écart de chaque ligne avec la séance précédente du même programme : { d, unit } ou null.
export function deltas(state, s) {
  const prev = prevSession(state, s);
  return s.entries.map((e) => {
    const p = prev && prev.entries.find((x) => sameLine(x, e) && (x.tag || "") === (e.tag || ""));
    if (!p) return null;
    if (e.loaded && topKg(e.sets) !== topKg(p.sets)) return { d: Math.round((topKg(e.sets) - topKg(p.sets)) * 100) / 100, unit: "kg" };
    return { d: total(e.sets) - total(p.sets), unit: e.unit };
  });
}

// Exercices du programme prêts pour le palier suivant : max partout, ADVANCE_AFTER séances de suite,
// au palier actuel, hors variante maison et hors paliers en plus.
export function readyForNext(state, program) {
  return program.exercises
    .filter((ex) => {
      if (!hasLadder(ex)) return false;
      const lvl = levelOf(state, ex);
      if (lvl >= ex.ladder.length - 1) return false;
      const step = ex.ladder[lvl];
      const recent = state.sessions
        .map((s) => s.entries.find((e) => e.exId === ex.id && e.stepId === step.id && !e.home && !e.tag && sameName(e, step)))
        .filter(Boolean)
        .slice(-ADVANCE_AFTER);
      return recent.length === ADVANCE_AFTER && recent.every((e) => e.sets.length > 0 && e.sets.every((x) => x.n >= step.max));
    })
    .map((ex) => ex.id);
}

// Faits marquants : première séance, première fois d'un nouveau mouvement, paliers débloqués,
// records de charge et de distance. Du plus récent au plus ancien.
export function milestones(state) {
  const ev = [];
  const seen = new Set();
  const bestKg = {};
  const firstOf = {};
  state.sessions.forEach((s) => {
    const opening = !firstOf[s.activity];
    if (opening) firstOf[s.activity] = s.id;
    if (!ev.length && opening && s === state.sessions[0]) ev.push({ date: s.date, kind: "start", text: "Première séance" });
    s.entries.forEach((e) => {
      if (e.home) return;
      const key = e.name.trim().toLowerCase();
      // Un mouvement est connu par son nom ou par son identifiant : le renommer n'en fait pas une première fois.
      const idKey = e.stepId || e.exId;
      const known = seen.has(key) || (idKey && seen.has(idKey));
      // Les mouvements de la toute première séance d'une activité sont le point de départ, pas des faits marquants.
      if (!known && !opening) ev.push({ date: s.date, kind: "first", text: `Première fois : ${e.name}` });
      seen.add(key);
      if (idKey) seen.add(idKey);
      if (e.loaded) {
        const kg = topKg(e.sets);
        if (bestKg[key] !== undefined && kg > bestKg[key]) ev.push({ date: s.date, kind: "record", text: `Record : ${e.name} à ${String(kg).replace(".", ",")} kg` });
        bestKg[key] = Math.max(bestKg[key] || 0, kg);
      }
    });
  });
  state.progressLog.filter((l) => l.date && (l.dir === undefined || l.dir > 0)).forEach((l) => ev.push({ date: l.date, kind: "step", text: `Palier débloqué : ${l.name}` }));
  let best = 0;
  state.runs.forEach((r, i) => {
    if (i === 0) ev.push({ date: r.date, kind: "start", text: `Première sortie : ${fmtKm(r.km)} km` });
    else if (r.km > best) ev.push({ date: r.date, kind: "record", text: `Record de distance : ${fmtKm(r.km)} km` });
    best = Math.max(best, r.km);
  });
  return ev.sort((a, b) => b.date.localeCompare(a.date));
}

export function keyFigures(state) {
  return { sessions: state.sessions.length + state.runs.length, streak: streak(state), records: milestones(state).filter((m) => m.kind === "record" || m.kind === "step").length };
}

// Points d'une courbe par exercice, palier principal : total par séance, ou meilleure série (`best`).
export function exercisePoints(state, exId, best = false) {
  return state.sessions
    .map((s) => ({ s, e: s.entries.find((x) => x.exId === exId && !x.tag && filled(x.sets) > 0) }))
    .filter((x) => x.e)
    .map(({ s, e }) => ({ date: s.date, y: e.loaded ? topKg(e.sets) : best ? Math.max(...e.sets.map((x) => x.n || 0)) : total(e.sets), seg: `${e.stepId}${e.home ? "h" : ""}`, label: e.name }));
}

// ---------- Onglet Stats ----------
// Un mouvement = un nom (sans accents ni casse), quel que soit le programme ou le palier.
const moveKey = (name) => name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const strength = (state) => state.sessions.filter((s) => s.activity !== "run");

// Semaines (du lundi), de la plus ancienne à la semaine en cours.
export function weekly(state, weeks = 12, ref = today()) {
  const now = mondayOf(ref);
  const out = Array.from({ length: weeks }, (_, i) => ({ monday: addDays(now, (i - weeks + 1) * 7), sessions: 0, reps: 0, secs: 0, km: 0, runs: 0 }));
  const at = (date) => out.find((w) => w.monday === mondayOf(date));
  strength(state).forEach((s) => {
    const w = at(s.date);
    if (!w) return;
    w.sessions++;
    s.entries.forEach((e) => (e.unit === "s" ? (w.secs += total(e.sets)) : (w.reps += total(e.sets))));
  });
  state.runs.forEach((r) => {
    const w = at(r.date);
    if (!w) return;
    w.runs++;
    w.km += r.km || 0;
  });
  return out;
}

export function totals(state, ref = today()) {
  const out = { sessions: 0, reps: 0, secs: 0, kg: 0, runs: state.runs.length, km: 0, monthSessions: 0, prevMonthSessions: 0 };
  const month = ref.slice(0, 7);
  const d = new Date(+ref.slice(0, 4), +ref.slice(5, 7) - 2, 1);
  const prev = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  strength(state).forEach((s) => {
    out.sessions++;
    if (s.date.startsWith(month)) out.monthSessions++;
    if (s.date.startsWith(prev)) out.prevMonthSessions++;
    s.entries.forEach((e) => {
      if (e.unit === "s") out.secs += total(e.sets);
      else out.reps += total(e.sets);
      if (e.loaded) out.kg += e.sets.reduce((a, x) => a + (x.n || 0) * (x.kg || 0), 0);
    });
  });
  state.runs.forEach((r) => (out.km += r.km || 0));
  return out;
}

// Par mouvement : une valeur par séance (total des séries, ou charge max si chargé), meilleure série, dates.
export function movements(state) {
  const map = new Map();
  strength(state).forEach((s) => {
    const seen = new Set();
    s.entries.forEach((e) => {
      if (!filled(e.sets)) return;
      const key = moveKey(e.name) + (e.home ? "|h" : "");
      let m = map.get(key);
      if (!m) map.set(key, (m = { key, name: e.name, unit: e.unit, loaded: !!e.loaded, home: !!e.home, points: [], best: 0, bestDate: "" }));
      const y = e.loaded ? topKg(e.sets) : total(e.sets);
      // Deux lignes du même mouvement dans une séance : on additionne (ou on garde la plus lourde).
      if (seen.has(key)) {
        const last = m.points[m.points.length - 1];
        last.y = e.loaded ? Math.max(last.y, y) : last.y + y;
      } else m.points.push({ date: s.date, y });
      seen.add(key);
      const top = e.loaded ? topKg(e.sets) : Math.max(0, ...e.sets.map((x) => x.n || 0));
      if (top > m.best) {
        m.best = top;
        m.bestDate = s.date;
      }
    });
  });
  return [...map.values()].sort((a, b) => b.points.length - a.points.length);
}

// Progrès d'un mouvement : moyenne des 2 premières séances contre moyenne des 2 dernières.
export function improvement(m) {
  if (m.points.length < 3) return null;
  const avg = (a) => a.reduce((x, p) => x + p.y, 0) / a.length;
  const from = avg(m.points.slice(0, 2));
  const to = avg(m.points.slice(-2));
  if (!(from > 0)) return null;
  return { from: Math.round(from * 10) / 10, to: Math.round(to * 10) / 10, pct: Math.round(((to - from) / from) * 100) };
}
