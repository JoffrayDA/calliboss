// Onglet Stats : volume par semaine, plus gros progrès, courbe par mouvement, records, régularité, course.
import { addDays, mondayOf, shortDate, today } from "../core/dates.js";
import { activity } from "../core/catalog.js";
import { pictoOf } from "../core/library.js";
import { datesOf, improvement, movements, streak, totals, weekly } from "../core/stats.js";
import { fmtKm, fmtPace, paceOf } from "../core/run.js";
import { $, esc, fr, nav, plural } from "./dom.js";
import { picto } from "./icons.js";
import { barChart, lineChart } from "./charts.js";

let chosen = null; // mouvement affiché dans la courbe
const WEEKS = 12;

const big = (n) => (n >= 10000 ? `${fr((n / 1000).toFixed(1))}k` : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "));
const unitOf = (m) => (m.loaded ? "kg" : m.unit === "s" ? "s" : "reps");
const label = (m) => `${m.name}${m.home ? " (maison)" : ""}`;

function kpis(state, t) {
  const tile = (num, unit, text, extra = "") => `<div class="kpi"><div class="num">${num}${unit ? ` <small>${unit}</small>` : ""}</div><span>${text}</span>${extra}</div>`;
  const minutes = Math.round(t.secs / 60);
  return `<div class="kpis">
    ${tile(t.sessions, "", plural(t.sessions, "séance").replace(/^\d+ /, "") + " au total", `<span>${t.monthSessions} ce mois-ci, ${t.prevMonthSessions} le mois dernier</span>`)}
    ${tile(big(t.reps), "", "répétitions au total")}
    ${tile(big(minutes), "min", "de gainage, corde et tenues")}
    ${t.runs ? tile(fmtKm(t.km), "km", `courus en ${plural(t.runs, "sortie")}`) : tile(streak(state), "", "semaines d'affilée à l'objectif")}
  </div>`;
}

function volume(state) {
  const w = weekly(state, WEEKS);
  const now = mondayOf(today());
  const reps = w.map((x) => ({ label: shortDate(x.monday), y: x.reps, now: x.monday === now, tip: `Semaine du ${shortDate(x.monday)} : ${big(x.reps)} reps, ${plural(x.sessions, "séance")}` }));
  const sess = w.map((x) => ({ label: shortDate(x.monday), y: x.sessions, now: x.monday === now, tip: `Semaine du ${shortDate(x.monday)} : ${plural(x.sessions, "séance")}` }));
  return `<div class="block"><h2>Répétitions par semaine</h2><p class="small muted">${WEEKS} dernières semaines, la semaine en cours plus claire. Touche une barre.</p>
      ${barChart(reps, { id: "reps", fmt: big, label: "Répétitions par semaine" })}</div>
    <div class="block"><h2>Séances par semaine</h2>${barChart(sess, { id: "sess", label: "Séances par semaine" })}</div>`;
}

function gains(list) {
  const rows = list
    .map((m) => ({ m, g: improvement(m) }))
    .filter((x) => x.g && x.g.pct > 0)
    .sort((a, b) => b.g.pct - a.g.pct)
    .slice(0, 6);
  if (!rows.length) return `<div class="block"><h2>Plus gros progrès</h2><p class="small muted">Il faut au moins trois séances avec le même mouvement pour mesurer un progrès. Continue, ça arrive.</p></div>`;
  return `<div class="block"><h2>Plus gros progrès</h2><p class="small muted">Tes 2 premières séances contre tes 2 dernières.</p><div>${rows
    .map(({ m, g }) => `<button class="best" data-act="st-pick" data-key="${esc(m.key)}" style="width:100%;text-align:left">${picto(pictoOf(m.name), "sm")}<span class="grow"><b>${esc(label(m))}</b><br><span class="small muted">${fr(g.from)} → ${fr(g.to)} ${unitOf(m)}${m.loaded ? " (charge max)" : " par séance"}</span></span><span><b class="up">+${g.pct} %</b></span></button>`)
    .join("")}</div></div>`;
}

function curve(list) {
  const usable = list.filter((m) => m.points.length >= 2);
  if (!usable.length) return "";
  const cur = usable.find((m) => m.key === chosen) || usable[0];
  const first = cur.points[0].y, last = cur.points[cur.points.length - 1].y;
  return `<div class="block" id="st-curve"><h2>Courbe par mouvement</h2>
    <div class="chips">${usable.map((m) => `<button data-act="st-pick" data-key="${esc(m.key)}" aria-pressed="${m === cur}">${esc(label(m))}</button>`).join("")}</div>
    <div class="row">${picto(pictoOf(cur.name))}<div class="grow"><b>${esc(label(cur))}</b><br><span class="small muted">${cur.loaded ? "Charge la plus lourde" : "Total par séance"} · ${plural(cur.points.length, "séance")}</span></div>
      <div class="num" style="font-size:22px">${fr(first)} → ${fr(last)} <small class="muted" style="font-size:14px">${unitOf(cur)}</small></div></div>
    ${lineChart(cur.points, { label: `${cur.name} : ${cur.loaded ? "charge" : "total"} par séance` })}</div>`;
}

function records(list) {
  const rows = list.filter((m) => m.best > 0).sort((a, b) => b.bestDate.localeCompare(a.bestDate)).slice(0, 8);
  if (!rows.length) return "";
  return `<div class="block"><h2>Meilleures séries</h2><p class="small muted">Ta meilleure série sur chaque mouvement, les plus récentes en premier.</p><div>${rows
    .map((m) => `<div class="best">${picto(pictoOf(m.name), "sm")}<span class="grow"><b>${esc(label(m))}</b><br><span class="small muted">le ${esc(shortDate(m.bestDate))}</span></span><span class="num">${fr(m.best)} <small class="muted">${unitOf(m)}</small></span></div>`)
    .join("")}</div></div>`;
}

function regularity(state) {
  const t = today();
  const weeks = 16;
  const start = addDays(mondayOf(t), -(weeks - 1) * 7);
  const sets = state.settings.activities.map((a) => ({ tone: activity(a).tone, dates: datesOf(state, a) }));
  let cells = "", active = 0;
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i);
    const tones = new Set(sets.filter((x) => x.dates.has(d)).map((x) => x.tone));
    if (tones.size) active++;
    cells += `<i class="${d > t ? "fut" : [...tones].join(" ")}" title="${esc(shortDate(d))}"></i>`;
  }
  const legend = state.settings.activities.map((a) => `<span class="small muted"><i class="dot ${activity(a).tone === "s" ? "s" : ""}"></i> ${esc(activity(a).label)}</span>`).join(" ");
  return `<div class="block"><h2>Régularité</h2><p class="small muted">${plural(active, "jour")} d'entraînement sur les ${weeks} dernières semaines. Une colonne par semaine, du lundi en haut au dimanche en bas.</p>
    <div class="heat">${cells}</div><div class="row wrap">${legend}</div></div>`;
}

function running(state) {
  if (!state.runs.length) return "";
  const w = weekly(state, WEEKS);
  const now = mondayOf(today());
  const km = w.map((x) => ({ label: shortDate(x.monday), y: x.km, now: x.monday === now, tip: `Semaine du ${shortDate(x.monday)} : ${fmtKm(x.km)} km` }));
  const pace = state.runs.filter((r) => r.km > 0 && r.sec > 0).map((r) => ({ date: r.date, y: paceOf(r) }));
  return `<div class="block"><h2>Course</h2><p class="small muted">Kilomètres par semaine</p>${barChart(km, { id: "km", tone: "sky", fmt: (v) => fmtKm(Math.round(v * 10) / 10), label: "Kilomètres par semaine" })}
    ${pace.length > 1 ? `<p class="small muted">Allure par sortie (min/km, plus bas = plus vite)</p>${lineChart(pace, { tone: "sky", fmt: fmtPace, label: "Allure par sortie" })}` : ""}</div>`;
}

export function render(root, state) {
  const list = movements(state);
  const t = totals(state);
  const empty = !t.sessions && !t.runs;
  root.innerHTML = `<section class="screen">
    <div><p class="eyebrow">Tes chiffres</p><h1>Stats</h1></div>
    ${empty ? `<div class="block"><p>Rien à compter pour l'instant. Valide une séance et tes stats apparaissent ici.</p><button class="btn main wide" data-act="tab" data-tab="today">Aller à l'entraînement</button></div>` : `
    ${kpis(state, t)}
    ${volume(state)}
    ${gains(list)}
    ${curve(list)}
    ${records(list)}
    ${regularity(state)}
    ${running(state)}`}
  </section>`;
}

export const actions = {
  "bar-tip"(el) {
    const out = $(`#tip-${el.dataset.id}`);
    if (out) out.innerHTML = `<b>${esc(el.dataset.tip)}</b>`;
  },
  "st-pick"(el) {
    chosen = el.dataset.key;
    nav.redraw();
    const c = $("#st-curve");
    if (c) c.scrollIntoView({ block: "nearest", behavior: "smooth" });
  },
};
