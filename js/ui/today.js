// Accueil : la semaine en grand, un carrousel pour démarrer (programmes, séance abdos, séance libre),
// puis un tableau de bord qui donne envie de continuer : activité, poids, course, dernières séances.
import { addDays, ago, dayNum, mondayOf, prettyDate, shortDate, today } from "../core/dates.js";
import { activity } from "../core/catalog.js";
import { pictoOf } from "../core/library.js";
import { filled, programsOf, total } from "../core/model.js";
import { datesOf, doneInWeek, goalOf, streak, weekProgress, weekly } from "../core/stats.js";
import { RUN, fmtKm, fmtPace, paceOf, runLimit } from "../core/run.js";
import * as store from "../store.js";
import { getAccount } from "../cloud/account.js";
import { $, esc, fr, nav, plural } from "./dom.js";
import { flame, icon, picto } from "./icons.js";
import { sparkline, stackChart } from "./charts.js";
import { teaser } from "./group.js";
import { nextInRotation } from "../core/sessions-ab.js";

const EXPORT_EVERY = 30; // jours
const FEEL = { easy: "Facile", ok: "Bien", hard: "Dur" };
let slide = null; // carte affichée dans le carrousel (null : la séance A/B du jour, sinon le dernier programme lancé)
let slideFor; // séance A/B proposée quand la carte a été choisie : si elle change, on y revient

// ---------- La semaine ----------
function ring(pct) {
  const r = 30, c = 2 * Math.PI * r;
  const on = Math.max(0, Math.min(1, pct / 100)) * c;
  return `<svg class="ring" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="${r}" class="track"/>${on > 0 ? `<circle cx="36" cy="36" r="${r}" class="arc" stroke-dasharray="${on.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 36 36)"/>` : ""}</svg>`;
}
function weekCard(state) {
  const t = today();
  const monday = mondayOf(t);
  const sets = state.settings.activities.map((a) => ({ a: activity(a), dates: datesOf(state, a) }));
  const w = weekProgress(state, monday);
  const n = streak(state);
  const counts = sets
    .map(({ a }) => `<span class="cnt"><i class="dot ${a.tone === "s" ? "s" : ""}"></i>${esc(a.label)} <b class="num">${doneInWeek(state, a.id, monday)}/${goalOf(state, a.id)}</b></span>`)
    .join("");
  const days = ["L", "M", "M", "J", "V", "S", "D"]
    .map((l, i) => {
      const d = addDays(monday, i);
      const tones = new Set(sets.filter((x) => x.dates.has(d)).map((x) => x.a.tone));
      return `<div class="day ${[...tones].join(" ")} ${d === t ? "now" : ""}"><i></i>${l}</div>`;
    })
    .join("");
  const left = Math.max(0, w.goal - w.done);
  const msg = w.goal && !left ? "Objectif de la semaine atteint." : left === 1 ? "Plus qu'une séance pour l'objectif." : `Encore ${left} séances pour l'objectif.`;
  return `<div class="block hero">
    <div class="row">
      <div class="ringbox">${ring(w.pct)}<div class="ringnum"><b class="num">${w.done}</b><small>/${w.goal}</small></div></div>
      <div class="grow stack" style="gap:6px"><p class="eyebrow">Cette semaine</p><p class="hero-msg">${msg}</p><div class="cnts">${counts}</div></div>
      ${n > 0 ? `<div class="streakbox">${flame()}<b class="num">${n}</b><span>sem.</span></div>` : ""}
    </div>
    <div class="week">${days}</div>
  </div>`;
}

// ---------- Carrousel pour démarrer ----------
function slides(state) {
  const acts = state.settings.activities.filter((a) => a !== "run");
  const out = [];
  acts.forEach((a) => programsOf(state, a).forEach((p) => out.push({ kind: "prog", p, a: activity(a) })));
  if (acts.length) out.push({ kind: "free", a: activity(acts[0]) });
  return out;
}
function lastDate(state, programId) {
  for (let i = state.sessions.length - 1; i >= 0; i--) if (state.sessions[i].programId === programId) return state.sessions[i].date;
  return null;
}
function carousel(state, firstOpen) {
  const list = slides(state);
  if (!list.length) return "";
  const turnId = nextInRotation(state);
  if (turnId !== slideFor) (slide = null), (slideFor = turnId);
  if (slide === null || slide >= list.length) {
    const lastId = turnId || (list[0] && state.settings.lastProgram[list[0].a.id]);
    slide = Math.max(0, list.findIndex((s) => s.kind === "prog" && s.p.id === lastId));
  }
  const s = list[slide];
  const doneToday = datesOf(state, s.a.id).has(today());
  const main = firstOpen && !doneToday;
  let head, rest;
  if (s.kind === "prog") {
    const p = s.p;
    const last = lastDate(state, p.id);
    const shown = p.exercises.slice(0, 6);
    const pairs = p.layout === "pairs" ? (p.groups || []).filter((g) => !g.optional && g.id !== "FIN").length : 0;
    const turn = p.rotation && nextInRotation(state) === p.id;
    head = `<p class="eyebrow">${esc(s.a.label)}${p.layout === "circuit" ? ` · circuit ${p.rounds} tours` : ""}${pairs ? ` · ${pairs} paires` : ""}</p><h2>${esc(p.name)}${turn ? ` <span class="chip">À faire aujourd'hui</span>` : ""}</h2>
        <p class="small muted">${plural(p.exercises.length, "exo")} · ${last ? `dernière fois ${esc(ago(last))}` : "jamais fait"}</p>`;
    rest = `<div class="pics">${shown.map((ex) => picto(pictoOf(ex.ladder && ex.ladder.length ? ex.ladder[0].name : ex.name), "sm")).join("")}${p.exercises.length > shown.length ? `<span class="more">+${p.exercises.length - shown.length}</span>` : ""}</div>
      <button class="btn ${main ? "main" : "quiet"} wide" data-act="start" data-id="${p.id}">Démarrer</button>
      <button class="link" data-act="p-edit" data-id="${p.id}">${icon("pen")} Modifier ce programme</button>`;
  } else {
    head = `<p class="eyebrow">${esc(s.a.label)}</p><h2>Séance libre</h2><p class="small muted">Tu choisis tes exercices au fur et à mesure, et tu la gardes comme programme si elle te plaît.</p>`;
    rest = `<div class="pics">${["push", "pull", "squat", "crunch", "dip", "jump"].map((k) => picto(k, "sm")).join("")}</div>
      <button class="btn ${main ? "main" : "quiet"} wide" data-act="p-free" data-activity="${s.a.id}">Démarrer</button>
      <button class="link" data-act="programs" data-activity="${s.a.id}">${icon("rows")} Tous mes programmes</button>`;
  }
  const dots = list.map((_, i) => `<i class="${i === slide ? "on" : ""}"></i>`).join("");
  return `<div class="block carousel tone-${s.a.tone === "s" ? "s" : "o"}" id="carousel">
    <div class="row" style="align-items:flex-start">
      <button class="iconbtn arrow" data-act="slide" data-d="-1" aria-label="Programme précédent">${icon("back")}</button>
      <div class="grow slide-head">${head}</div>
      <button class="iconbtn arrow" data-act="slide" data-d="1" aria-label="Programme suivant">${icon("next")}</button>
    </div>
    ${rest}
    <div class="dots" aria-label="Carte ${slide + 1} sur ${list.length}">${dots}</div>
    ${doneToday ? `<span class="chip done">${icon("check")}${esc(s.a.label)} faite aujourd'hui</span>` : ""}
  </div>`;
}

// ---------- Course ----------
function runCard(state, main) {
  const lim = runLimit(state.runs, today());
  const doneToday = state.runs.some((r) => r.date === today());
  const sub = lim ? `Limite du bloc : ${fmtKm(lim.km)} km par sortie` : "Note ta dernière sortie pour avoir un repère";
  return `<div class="block tone-s"><div class="row"><div class="act-ico">${icon("run")}</div><div class="grow"><div class="act-title">Course</div><p class="small muted">${sub}</p></div>${doneToday ? `<span class="chip">${icon("check")}Fait</span>` : ""}</div>
    <button class="btn ${main && !doneToday ? "main" : "quiet"} wide" data-act="go" data-to="run">Noter une sortie</button></div>`;
}

// ---------- Tableau de bord ----------
function activityChart(state) {
  const w = weekly(state, 10);
  if (!w.some((x) => x.sessions || x.runs)) return "";
  const now = mondayOf(today());
  const hasRun = state.settings.activities.includes("run") || state.runs.length;
  const cols = w.map((x) => ({
    label: shortDate(x.monday),
    a: x.sessions,
    b: hasRun ? x.runs : 0,
    now: x.monday === now,
    tip: `Semaine du ${shortDate(x.monday)} : ${plural(x.sessions, "séance")}${hasRun ? `, ${plural(x.runs, "sortie")}${x.km ? ` (${fmtKm(x.km)} km)` : ""}` : ""}`,
  }));
  const reps = w.slice(-4).reduce((a, x) => a + x.reps, 0);
  const before = w.slice(-8, -4).reduce((a, x) => a + x.reps, 0);
  const trend = before ? Math.round(((reps - before) / before) * 100) : null;
  return `<div class="block">
    <div class="row between"><h2>Ton activité</h2><button class="link" data-act="tab" data-tab="stats">Toutes les stats</button></div>
    <div class="row between" style="align-items:baseline"><div><div class="num" style="font-size:34px;line-height:1">${String(reps).replace(/\B(?=(\d{3})+(?!\d))/g, " ")}</div><span class="small muted">reps sur 4 semaines</span></div>
      ${trend !== null ? `<span class="trend ${trend >= 0 ? "up" : "down"}">${trend >= 0 ? "+" : "−"}${Math.abs(trend)} %<small>vs les 4 d'avant</small></span>` : ""}</div>
    ${stackChart(cols, { id: "home", label: "Séances et sorties par semaine, 10 semaines" })}
    <div class="row wrap legend"><span><i class="dot"></i>Séances</span>${hasRun ? `<span><i class="dot s"></i>Sorties de course</span>` : ""}</div>
  </div>`;
}

function weightTile(state) {
  const w = state.weights;
  if (!w.length) return `<button class="tile" data-act="go" data-to="weight"><p class="eyebrow">Poids</p><p class="small muted">Pas encore de pesée</p><span class="add">${icon("plus")}Noter</span></button>`;
  const last = w[w.length - 1];
  const ref = w.find((x) => dayNum(x.date) >= dayNum(last.date) - 30) || w[0];
  const d = Math.round((last.kg - ref.kg) * 10) / 10;
  return `<button class="tile" data-act="go" data-to="weight"><p class="eyebrow">Poids</p>
    <div class="num big">${fr(last.kg.toFixed(1))}<small> kg</small></div>
    <span class="small muted">${w.length > 1 ? `${d > 0 ? "+" : d < 0 ? "−" : "±"}${fr(Math.abs(d).toFixed(1))} kg sur 30 j` : `le ${esc(shortDate(last.date))}`}</span>
    ${sparkline(w.slice(-12).map((x) => ({ date: x.date, y: x.kg })), "sky", "Évolution du poids")}</button>`;
}
function runTile(state) {
  const r = state.runs;
  if (!r.length) return `<button class="tile" data-act="go" data-to="run"><p class="eyebrow">Course</p><p class="small muted">Pas encore de sortie</p><span class="add">${icon("plus")}Noter</span></button>`;
  const last = r[r.length - 1];
  return `<button class="tile" data-act="go" data-to="run"><p class="eyebrow">Dernière course</p>
    <div class="num big">${fmtKm(last.km)}<small> km</small></div>
    <span class="small muted">${fmtPace(paceOf(last))}/km · ${esc(ago(last.date))}</span>
    ${sparkline(r.slice(-10).map((x) => ({ date: x.date, y: x.km })), "orange", "Distance des dernières sorties")}</button>`;
}

function recent(state) {
  const items = [...state.sessions.map((s) => ({ date: s.date, s })), ...state.runs.map((r) => ({ date: r.date, r }))].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  if (!items.length) return "";
  const row = (x) => {
    if (x.r) {
      const r = x.r;
      return `<div class="feedrow"><span class="pic sm s">${icon("run")}</span><span class="grow"><b>Course</b><br><span class="small muted">${esc(prettyDate(r.date))}</span></span>
        <span class="right"><b class="num">${fmtKm(r.km)} km</b><span class="small muted">${fmtPace(paceOf(r))}/km${r.feel ? ` · ${FEEL[r.feel]}` : ""}</span></span></div>`;
    }
    const s = x.s;
    const reps = s.entries.filter((e) => e.unit !== "s").reduce((a, e) => a + total(e.sets), 0);
    const moves = s.entries.filter((e) => filled(e.sets)).length;
    const main = s.entries[0];
    return `<button class="feedrow" data-act="go" data-to="history">${picto(main ? pictoOf(main.name) : "generic", "sm")}<span class="grow"><b>${esc(s.programName)}</b><br><span class="small muted">${esc(prettyDate(s.date))} · ${plural(moves, "exo")}</span></span>
      <span class="right"><b class="num">${reps} reps</b><span class="small muted">${s.feel ? FEEL[s.feel] : s.complete ? "Complète" : "Partielle"}</span></span></button>`;
  };
  return `<div class="block"><div class="row between"><h2>Derniers sports</h2><button class="link" data-act="go" data-to="history">Historique</button></div><div>${items.map(row).join("")}</div></div>`;
}

function exportReminder(state) {
  if (getAccount() || state.sessions.length + state.runs.length < 3) return "";
  const last = state.settings.lastExport;
  const days = last ? dayNum(today()) - dayNum(last) : null;
  if (days !== null && days < EXPORT_EVERY) return "";
  return `<div class="block"><p class="small">${last ? `Dernier export il y a ${days} jours.` : "Tes séances ne sont enregistrées que sur ce téléphone."} Crée un compte dans l'onglet Groupe pour une copie de secours automatique, ou exporte un fichier.</p>
    <button class="btn quiet sm" data-act="go" data-to="settings">Ouvrir les réglages</button></div>`;
}

export function render(root, state) {
  const t = today();
  const d = state.draft;
  const monday = new Date().getDay() === 1;
  const weighed = state.weights.some((w) => w.date === t);
  const acts = state.settings.activities.map(activity);
  const firstOpen = acts.find((a) => !datesOf(state, a.id).has(t));
  const strengthFirst = firstOpen && firstOpen.id !== "run";
  root.innerHTML = `<section class="screen">
    ${store.saveFailed ? `<div class="block accent"><p class="small bad">Impossible d'enregistrer sur ce téléphone (stockage plein ou bloqué). Exporte tes données depuis les réglages.</p></div>` : ""}
    ${d ? `<div class="block accent">
        <div class="row">${icon("timer")}<div class="grow"><h2>Séance en cours</h2><p class="small muted">${esc(d.programName)}${d.date !== t ? ` · commencée ${esc(prettyDate(d.date))}` : ""}</p></div></div>
        <div class="row"><button class="btn main grow" data-act="go" data-to="session">Reprendre</button><button class="btn quiet" data-act="discard">Abandonner</button></div>
      </div>` : ""}
    ${weekCard(state)}
    ${carousel(state, !d && strengthFirst)}
    ${state.settings.activities.includes("run") ? runCard(state, !d && firstOpen && firstOpen.id === "run") : ""}
    ${monday && !weighed ? `<div class="block"><p>C'est lundi : pèse-toi au réveil, avant de manger.</p><button class="btn quiet sm" data-act="go" data-to="weight">Noter mon poids</button></div>` : ""}
    ${activityChart(state)}
    <div class="tiles">${weightTile(state)}${runTile(state)}</div>
    ${recent(state)}
    ${teaser()}
    ${exportReminder(state)}
    ${store.migrated ? `<p class="note">Tes données de la première version ont été reprises. L'ancienne app garde sa copie intacte.</p>` : ""}
  </section>`;
  swipe($("#carousel"));
}

// Glisser à gauche ou à droite sur le carrousel change de carte.
function swipe(el) {
  if (!el) return;
  let x0 = null, y0 = null;
  el.addEventListener("touchstart", (e) => ((x0 = e.touches[0].clientX), (y0 = e.touches[0].clientY)), { passive: true });
  el.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
  });
}
function move(dir) {
  const n = slides(store.getState()).length;
  if (!n) return;
  slide = ((slide || 0) + dir + n) % n;
  nav.redraw();
}

export const actions = {
  go: (el) => nav.go(el.dataset.to),
  programs: (el) => nav.go("programs", { activity: el.dataset.activity }),
  slide: (el) => move(+el.dataset.d),
  start(el) {
    const s = store.getState();
    if (s.draft && !confirm("Une séance est déjà en cours. La remplacer par celle-ci ?")) return;
    store.startProgram(el.dataset.id);
    nav.go("session");
  },
  discard() {
    if (!confirm("Abandonner la séance en cours ? Ce que tu as noté sera perdu.")) return;
    store.discardDraft();
  },
};
export { RUN };
