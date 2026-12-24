// Progression automatique des séances en paires : après chaque séance, chaque exercice reçoit
// son niveau et ses objectifs par série pour la prochaine fois. Fonctions pures.
import { filled, hasLadder, levelOf } from "./model.js";

export const PAIN_LIMIT = 3; // douleur notée au-dessus : version plus facile
const STEP_S = 5; // un « +1 » vaut 5 s pour un exercice en secondes

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const plusOne = (unit) => (unit === "s" ? STEP_S : 1);

export function isAuto(program) {
  return !!program && program.layout === "pairs";
}

// Décision pour un exercice à partir de sa ligne de séance.
// step : palier fait ; level / count : son rang et le nombre de paliers ; sets : nombre de séries prévues.
// Renvoie { move: "up" | "down" | "plus" | "stay", level, targets, why }.
export function decide({ step, level, count, sets, entry, prev = null, next = null }) {
  const done = (entry.sets || []).map((s) => s.n || 0);
  const n = Math.max(1, sets || done.length);
  const pain = entry.pain || 0;
  const fill = (v) => Array.from({ length: n }, () => v);

  if (pain > PAIN_LIMIT) {
    if (level > 0 && prev) return { move: "down", level: level - 1, targets: fill(prev.min), why: `douleur ${pain}/10` };
    return { move: "stay", level, targets: fill(step.min), why: `douleur ${pain}/10` };
  }
  const all = Array.from({ length: n }, (_, j) => done[j] || 0);
  if (all.some((v) => v < step.min)) return { move: "stay", level, targets: fill(step.min), why: "sous le minimum" };
  if (all.every((v) => v >= step.max)) {
    if (next && level < count - 1) return { move: "up", level: level + 1, targets: fill(next.min), why: "max partout" };
    return { move: "stay", level, targets: fill(step.max), why: "dernier niveau au max" };
  }
  const hard = (entry.sets || []).filter((s) => s.n > 0);
  if (hard.length && hard.every((s) => s.feel === "hard")) return { move: "stay", level, targets: all.map((v) => clamp(v, step.min, step.max)), why: "tout était dur" };
  const targets = all.map((v) => clamp(v, step.min, step.max));
  const low = targets.indexOf(Math.min(...targets));
  targets[low] = Math.min(step.max, targets[low] + plusOne(step.unit));
  return { move: "plus", level, targets, why: `+${plusOne(step.unit)} série ${low + 1}` };
}

// Décisions pour tout un programme en paires, à partir de la séance validée.
// Seules les lignes principales au palier actuel comptent (pas les paliers en plus, pas la variante maison).
export function decideAll(state, program, session) {
  if (!isAuto(program)) return [];
  const out = [];
  program.exercises.forEach((ex) => {
    if (!hasLadder(ex)) return;
    const lvl = levelOf(state, ex);
    const step = ex.ladder[lvl];
    const entry = session.entries.find((e) => e.exId === ex.id && e.stepId === step.id && !e.tag && !e.home);
    if (!entry || !filled(entry.sets)) return;
    const d = decide({ step, level: lvl, count: ex.ladder.length, sets: ex.sets, entry, prev: ex.ladder[lvl - 1], next: ex.ladder[lvl + 1] });
    out.push({ exId: ex.id, name: ex.name, from: lvl, ...d, stepName: ex.ladder[d.level].name });
  });
  return out;
}

// Objectif d'une série pour une ligne de séance : celui retenu à la dernière séance, sinon le minimum.
export function targetOf(state, entry, j) {
  const pr = entry.exId ? state.progress[entry.exId] : null;
  if (pr && pr.targets && pr.step === entry.stepId && !entry.tag) {
    const t = pr.targets[j];
    if (t > 0) return t;
  }
  return entry.min || 0;
}

// Résumé lisible d'une décision.
export function decisionText(d) {
  if (d.move === "up") return `${d.name} : niveau suivant, ${d.stepName}`;
  if (d.move === "down") return `${d.name} : version plus facile, ${d.stepName} (${d.why})`;
  if (d.move === "plus") return `${d.name} : ${d.why}`;
  return `${d.name} : on garde (${d.why})`;
}
