// Reprise des données V1 (clé calliboss.v1 ou fichier d'export V1) vers le modèle V2.
// Fonction pure : ne lit ni n'écrit aucun stockage, ne modifie pas son entrée.
import { V1_DEFAULT } from "./v1-default.js";
import { SCHEMA, clone, emptyState, entryFor, sanitizeProgram } from "./model.js";
import { ABS_PROGRAM } from "./library.js";
import { AB, abProgram, abStart } from "./sessions-ab.js";

const V1_PROGRAM_KEYS = ["name", "rounds", "restBetweenRounds", "warmup", "mobility", "cooldown", "exercises"];
export const V1_PROGRAM_ID = "p_v1";
const exId = (id) => `x_${id}`;
const stepId = (id, i) => `k_${id}_${i}`;

function v1Step(st) {
  return { name: st.name, min: st.min, max: st.max, unit: st.unit === "s" ? "s" : "reps", tip: st.tip || "" };
}

// Programme V1 (circuit à paliers, variantes maison) → programme V2 de calisthénie.
export function convertProgram(v1, id = V1_PROGRAM_ID) {
  const p = {};
  V1_PROGRAM_KEYS.forEach((k) => (p[k] = v1 && v1[k] !== undefined ? v1[k] : V1_DEFAULT[k]));
  const checks = [];
  if (p.warmup) checks.push({ id: "warmup", text: p.warmup.parc || "", alt: p.warmup.maison || "", when: "before" });
  if (p.mobility) checks.push({ id: "mobility", text: p.mobility, when: "before" });
  if (p.cooldown) checks.push({ id: "cooldown", text: p.cooldown.parc || "", alt: p.cooldown.maison || "", when: "after" });
  return {
    id,
    activity: "cali",
    name: p.name || "Mon programme",
    layout: "circuit",
    rounds: p.rounds || 3,
    rest: p.restBetweenRounds || "",
    checks,
    exercises: p.exercises.map((ex) => ({
      id: exId(ex.id),
      name: ex.name,
      unit: ex.ladder[0] && ex.ladder[0].unit === "s" ? "s" : "reps",
      loaded: false,
      sets: p.rounds || 3,
      ladder: ex.ladder.map((st, i) => {
        const k = { id: stepId(ex.id, i), ...v1Step(st) };
        if (st.home) k.alt = v1Step(st.home);
        return k;
      }),
    })),
  };
}

const toSets = (arr) => (Array.isArray(arr) ? arr : []).map((v) => ({ n: +v > 0 ? +v : 0 }));

export function isV1(data) {
  return !!data && typeof data === "object" && data.schema === undefined && Array.isArray(data.sessions);
}

export function migrateV1(v1) {
  v1 = clone(v1);
  const s = emptyState();
  const program = convertProgram(v1.program || null);
  s.programs = [program];
  const v1Exercises = (v1.program || V1_DEFAULT).exercises || V1_DEFAULT.exercises;
  const byV1Id = {};
  v1Exercises.forEach((ex) => (byV1Id[ex.id] = ex));

  const set = v1.settings || {};
  if (set.weeklyGoal) s.settings.goals.cali = set.weeklyGoal;
  if (set.runGoal) s.settings.goals.run = set.runGoal;
  if (typeof set.shareWeight === "boolean") s.settings.shareWeight = set.shareWeight;
  if (set.lastExport) s.settings.lastExport = set.lastExport;
  s.settings.lastProgram.cali = program.id;

  // Paliers et transitions
  v1Exercises.forEach((ex) => {
    const raw = (v1.levels || {})[ex.id];
    const lvl = Math.max(0, Math.min(typeof raw === "number" ? raw : 0, ex.ladder.length - 1));
    s.progress[exId(ex.id)] = { step: stepId(ex.id, lvl), transition: (v1.transitions || {})[ex.id] || null };
  });
  s.progressLog = (v1.levelLog || [])
    .filter((l) => l && l.date)
    .map((l) => {
      const ex = byV1Id[l.exId];
      const st = ex && ex.ladder[l.level];
      return { date: l.date, exId: exId(l.exId), stepId: st ? stepId(l.exId, l.level) : null, name: st ? st.name : l.exId, dir: 1 };
    });
  s.proposals = (v1.proposals || []).filter((id) => byV1Id[id]).map(exId);

  // Une ligne V1 (palier principal, palier en plus) → ligne V2 autonome
  const line = (id, e, tag) => {
    const ex = byV1Id[id];
    const known = ex && e.level >= 0 && e.level < ex.ladder.length;
    const st = known ? (e.home && ex.ladder[e.level].home ? ex.ladder[e.level].home : ex.ladder[e.level]) : null;
    return {
      exId: exId(id),
      stepId: known ? stepId(id, e.level) : null,
      name: e.name || (st ? st.name : id),
      unit: (e.unit || (st ? st.unit : "reps")) === "s" ? "s" : "reps",
      loaded: false,
      home: !!e.home,
      tag,
      sets: toSets(e.sets),
    };
  };
  const order = v1Exercises.map((ex) => ex.id);
  const used = new Set();
  s.sessions = (v1.sessions || []).map((se) => {
    const ids = [...order];
    Object.keys(se.results || {}).forEach((id) => ids.includes(id) || ids.push(id));
    const entries = [];
    ids.forEach((id) => {
      const r = (se.results || {})[id];
      if (!r) return;
      [[r, ""], ...(r.extras || []).map((x) => [x, "extra"])].forEach(([e, tag]) => {
        if (e.sets && e.sets.some((v) => v > 0)) entries.push(line(id, e, tag));
      });
    });
    (se.bonus || []).forEach((b) => entries.push({ exId: null, stepId: null, name: b.name, unit: b.unit === "s" ? "s" : "reps", loaded: false, home: false, tag: "bonus", sets: toSets(b.sets) }));
    let id = `s_${se.date}`;
    while (used.has(id)) id += "b";
    used.add(id);
    const checks = se.checks || (se.complete ? { warmup: true, mobility: true, cooldown: true } : {});
    return { id, date: se.date, activity: "cali", programId: program.id, programName: program.name, place: se.mode === "maison" ? "maison" : "parc", complete: !!se.complete, checks, entries, feel: null, note: "" };
  });
  s.sessions.sort((a, b) => a.date.localeCompare(b.date));

  s.runs = (v1.runs || []).map((r) => ({ date: r.date, km: r.km, sec: r.sec, rpe: r.rpe == null ? null : r.rpe, feel: null, note: "", mobility: r.mobility || [] }));
  s.runDraft = { checks: (v1.runDraft && v1.runDraft.checks) || {} };
  s.weights = (v1.weights || []).map((w) => ({ date: w.date, kg: w.kg }));

  // Séance en cours au moment du passage
  const d = v1.draft;
  if (d && d.date && !s.sessions.some((x) => x.date === d.date)) {
    const place = d.mode === "maison" ? "maison" : "parc";
    const home = place === "maison";
    const dense = (arr) => Array.from({ length: program.rounds }, (_, i) => ({ n: +((arr || [])[i]) > 0 ? +arr[i] : 0 }));
    const entries = [];
    program.exercises.forEach((ex) => {
      const v1id = ex.id.slice(2);
      const lvl = ex.ladder.findIndex((k) => k.id === s.progress[ex.id].step);
      entries.push({ ...entryFor(ex, lvl, home, program.rounds), sets: dense((d.sets || {})[v1id]) });
      ((d.extras || {})[v1id] || []).forEach((x) => {
        if (x.level >= 0 && x.level < ex.ladder.length) entries.push({ ...entryFor(ex, x.level, !!x.home, program.rounds, "extra"), sets: dense(x.sets) });
      });
    });
    (d.bonus || []).forEach((b) => entries.push({ exId: null, stepId: null, name: b.name, unit: b.unit === "s" ? "s" : "reps", loaded: false, home: false, tag: "bonus", sets: dense(b.sets), note: "" }));
    const any = entries.some((e) => e.sets.some((x) => x.n > 0)) || Object.values(d.checks || {}).some(Boolean);
    if (any) s.draft = { id: `s_${d.date}`, date: d.date, activity: "cali", programId: program.id, programName: program.name, layout: "circuit", place, checks: d.checks || {}, entries, note: "", touched: d.touched || 0 };
  }
  return s;
}

// Retouches du programme de base, une seule fois par état (settings.baseRev) :
// plus de Superman à la maison (rowing sous une table), des crunchs à la place des relevés de genoux allongé,
// des dips sur chaise puis des dips négatifs à la maison. Un mouvement remplacé change d'identifiant
// (son historique reste à part) et la progression qui le pointait suit.
export const BASE_REV = 2;
const TABLE_ROW = (min, max) => ({ name: "Rowing sous une table", min, max, unit: "reps", tip: "Allongé sous une table solide, tire la poitrine vers le bord" });
const PULL_ALTS = [TABLE_ROW(6, 10), TABLE_ROW(8, 12), TABLE_ROW(10, 15), TABLE_ROW(12, 20)];
export function refreshBaseProgram(p, progress = {}) {
  (p.exercises || []).forEach((ex) => {
    (ex.ladder || []).forEach((k, i) => {
      if (ex.id.endsWith("pull") && k.alt && /superman/i.test(k.alt.name)) k.alt = { ...PULL_ALTS[Math.min(i, PULL_ALTS.length - 1)] };
      if (ex.id.endsWith("abs") && k.name === "Relevés de genoux allongé") {
        const old = k.id;
        Object.assign(k, { id: `${old}_crunch`, name: "Crunchs", min: 15, max: 25, unit: "reps", tip: "Bas du dos collé au sol, monte les épaules, souffle en haut" });
        const pr = progress[ex.id];
        if (pr && pr.step === old) pr.step = k.id;
        if (pr && pr.also) pr.also = pr.also.map((id) => (id === old ? k.id : id));
      }
      if (ex.id.endsWith("dips") && k.name === "Dips sur banc" && !k.alt) k.alt = { name: "Dips sur chaise", min: 8, max: 15, unit: "reps", tip: "Mains sur le bord de la chaise, jambes tendues si trop facile" };
      if (ex.id.endsWith("dips") && k.name.startsWith("Dips négatifs") && k.alt && k.alt.name === "Dips sur chaise") k.alt = { name: "Dips négatifs entre deux chaises", min: 3, max: 6, unit: "reps", tip: "Deux chaises solides calées contre un mur, descends en 5 s" };
    });
  });
  return p;
}
// Rév. 2 : séances A et B en paires, ajoutées une fois (rien d'autre ne change).
export function refreshBase(s) {
  const rev = s.settings.baseRev || 0;
  if (rev >= BASE_REV) return s;
  if (rev < 1) {
    s.programs.forEach((p) => p.exercises.some((ex) => /^x_(pull|abs|dips)$/.test(ex.id)) && refreshBaseProgram(p, s.progress));
    if (!s.programs.some((p) => p.name === ABS_PROGRAM.name)) s.programs.push(sanitizeProgram(ABS_PROGRAM, "cali"));
  }
  if (rev < 2) {
    AB.forEach((tpl) => {
      if (s.programs.some((p) => p.id === tpl.id)) return;
      s.programs.push(abProgram(tpl));
      Object.entries(abStart(tpl)).forEach(([id, pr]) => (s.progress[id] = s.progress[id] || pr));
    });
  }
  s.settings.baseRev = BASE_REV;
  return s;
}

// Remet à niveau un état chargé (V1, V2 incomplet, fichier importé). Renvoie null si illisible.
export function upgrade(data) {
  if (!data || typeof data !== "object") return null;
  if (isV1(data)) return refreshBase(migrateV1(data));
  if (data.schema !== SCHEMA || !Array.isArray(data.sessions)) return null;
  const base = emptyState();
  const s = Object.assign(base, data);
  s.settings = Object.assign(emptyState().settings, data.settings);
  s.settings.goals = Object.assign(emptyState().settings.goals, (data.settings || {}).goals);
  s.settings.lastProgram = s.settings.lastProgram || {};
  s.profile = Object.assign({ avatar: "" }, data.profile);
  return refreshBase(s);
}

// Rattrapage unique au moment où la V2 remplace la V1 : quelqu'un qui avait déjà ouvert la V2
// puis continué à noter dans la V1 récupère les séances, sorties et pesées qui manquent.
// Rien n'est écrasé : on n'ajoute que les jours absents. Renvoie le nombre de lignes ajoutées.
export function topUpFromV1(state, v1) {
  if (!isV1(v1)) return 0;
  const m = migrateV1(v1);
  let added = 0;
  m.sessions.forEach((s) => {
    if (state.sessions.some((x) => x.id === s.id || (x.date === s.date && x.activity === s.activity))) return;
    state.sessions.push(s);
    added++;
  });
  m.runs.forEach((r) => {
    if (state.runs.some((x) => x.date === r.date)) return;
    state.runs.push(r);
    added++;
  });
  m.weights.forEach((w) => {
    if (state.weights.some((x) => x.date === w.date)) return;
    state.weights.push(w);
    added++;
  });
  const byDate = (a, b) => a.date.localeCompare(b.date);
  state.sessions.sort(byDate);
  state.runs.sort(byDate);
  state.weights.sort(byDate);
  return added;
}
