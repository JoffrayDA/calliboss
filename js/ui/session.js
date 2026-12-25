// Écran Séance : une carte par exercice, séries libres, charges, crayon, ressenti à la validation.
import { prettyDate, today } from "../core/dates.js";
import { activity } from "../core/catalog.js";
import { extrasOf, filled, findExercise, findProgram, levelOf, stepView } from "../core/model.js";
import { exercisePoints, lastPerf, setsText } from "../core/stats.js";
import { lineChart } from "./charts.js";
import * as store from "../store.js";
import { $, closeSheet, esc, fr, nav, openSheet, plural, startRest, stopRest, toast, unitLabel } from "./dom.js";
import { icon, picto } from "./icons.js";
import { pictoOf } from "../core/library.js";
import { openLibrary } from "./library.js";
import { PAIN_LIMIT, decisionText, targetOf } from "../core/progress.js";

const draft = () => store.getState().draft;
const program = () => {
  const d = draft();
  return d && d.programId ? findProgram(store.getState(), d.programId) : null;
};
const hasAlt = (p) => !!p && (p.exercises.some((ex) => (ex.ladder || []).some((k) => k.alt)) || (p.checks || []).some((c) => c.alt));
const setWord = (d) => (d.layout === "circuit" ? "Tour" : "Série");
const auto = (d) => d.layout === "pairs";
const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
const FEELS = [["easy", "Facile"], ["ok", "OK"], ["hard", "Dur"]];

// Séries d'un exercice de la paire mises bout à bout : sa ligne principale, puis la version
// plus facile ajoutée en cours de route pour finir (douleur).
function chain(d, exId) {
  return d.entries.filter((x) => x.exId === exId && (!x.tag || x.eased)).flatMap((x) => x.sets);
}
// Rang de la série si dans cette suite (la série 1 de la ligne plus facile suit la dernière de la principale).
function roundIndex(d, ei, si) {
  const e = d.entries[ei];
  let j = si;
  for (let k = 0; k < ei; k++) if (d.entries[k].exId === e.exId && (!d.entries[k].tag || d.entries[k].eased)) j += d.entries[k].sets.length;
  return j;
}
// Paire : la série j de chaque exercice de la paire est notée.
function roundDone(d, pair, j) {
  const ids = [...new Set(d.entries.filter((x) => x.pair === pair && !x.tag && x.exId).map((x) => x.exId))];
  return ids.length > 0 && ids.every((id) => {
    const sets = chain(d, id);
    return sets[j] && sets[j].n > 0;
  });
}
function groupOf(pair) {
  const p = program();
  return pair && p && p.groups ? p.groups.find((g) => g.id === pair) || null : null;
}
// Séance en paires : le repos démarre tout seul quand la paire vient d'être bouclée pour cette série.
function restAfter(ei, si, wasDone) {
  const d = draft();
  const e = d.entries[ei];
  if (!auto(d) || !e || !e.pair || wasDone || !roundDone(d, e.pair, roundIndex(d, ei, si))) return;
  const g = groupOf(e.pair);
  if (g && g.rest) startRest(g.rest);
}

// Valeur proposée pour une série vide. Séance en paires : l'objectif fixé par la progression.
// Sinon : la même série la dernière fois, sinon le minimum du palier.
function suggestion(state, d, e, j) {
  if (auto(d) && e.exId && !e.tag) {
    const t = targetOf(state, e, j);
    if (t) return t;
  }
  const last = lastPerf(state, e, d.id);
  if (last && last.sets[j] && last.sets[j].n > 0) return last.sets[j].n;
  if (last) {
    const done = last.sets.filter((x) => x.n > 0);
    if (done.length) return done[done.length - 1].n;
  }
  return e.min || 0;
}

function checkList(d, p, when) {
  const list = ((p && p.checks) || []).filter((c) => c.when === when);
  if (!list.length) return "";
  const home = d.place === "maison";
  return `<div class="block"><p class="eyebrow">${when === "before" ? "Avant" : "Après"}</p>${list
    .map((c) => `<label class="check"><input type="checkbox" data-ch="check" data-id="${esc(c.id)}" ${d.checks[c.id] ? "checked" : ""}><span class="box">${icon("check")}</span><span>${esc(home && c.alt ? c.alt : c.text)}</span></label>`)
    .join("")}</div>`;
}

// Bouton palier sur la carte : le palier se choisit ici, pas dans le crayon.
function stepButton(state, d, e, i) {
  const ex = e.exId && !e.tag ? findExercise(state, e.exId) : null;
  if (!ex || !ex.ladder || ex.ladder.length < 2 || !d.programId) return "";
  const lvl = levelOf(state, ex);
  const more = extrasOf(state, ex).length;
  return `<button class="steppick" data-act="steps" data-e="${i}">${icon("steps")}<span>Palier ${lvl + 1} sur ${ex.ladder.length}${more ? ` · ${more} en plus` : ""}</span><b>Changer ou cumuler</b></button>`;
}

function entryCard(state, d, e, i, badge = "") {
  const last = lastPerf(state, e, d.id);
  const unit = unitLabel(e.unit);
  const tags = [e.home ? "maison" : "", e.eased ? "plus facile" : e.tag === "extra" ? "en plus" : "", e.tag === "bonus" ? "bonus" : ""].filter(Boolean).map((t) => `<span class="tag">${t}</span>`).join(" ");
  const targets = auto(d) && e.exId && !e.tag ? e.sets.map((_, j) => targetOf(state, e, j)) : [];
  const hint = [e.min ? `${e.min} à ${e.max} ${unit}` : "", targets.some(Boolean) ? `objectif ${targets.join(" · ")}` : "", e.tip || ""].filter(Boolean).join(" · ");
  const rows = e.sets
    .map((s, j) => {
      const sug = suggestion(state, d, e, j);
      return `<div class="set ${e.loaded ? "" : "nokg"}">
        <label for="n${i}-${j}">${setWord(d)} ${j + 1}</label>
        <div class="field"><input id="n${i}-${j}" inputmode="numeric" value="${s.n > 0 ? s.n : ""}" placeholder="${sug || "–"}" data-in="set" data-e="${i}" data-s="${j}" data-f="n"><span>${unit}</span></div>
        ${e.loaded ? `<div class="field"><input id="k${i}-${j}" inputmode="decimal" value="${s.kg ? fr(s.kg) : ""}" placeholder="0" aria-label="Charge en kilos" data-in="set" data-e="${i}" data-s="${j}" data-f="kg"><span>kg</span></div>` : ""}
        <button class="tick" data-act="tick" data-e="${i}" data-s="${j}" data-sug="${sug}" aria-pressed="${s.n > 0}" aria-label="Fait">${icon("check")}</button>
        ${auto(d) ? `<div class="feels" role="group" aria-label="Ressenti ${setWord(d).toLowerCase()} ${j + 1}">${FEELS.map(([v, t]) => `<button data-act="setfeel" data-e="${i}" data-s="${j}" data-v="${v}" aria-pressed="${s.feel === v}">${t}</button>`).join("")}</div>` : ""}
      </div>`;
    })
    .join("");
  return `<div class="block" data-entry="${i}">
    <div class="row" style="align-items:flex-start">${badge ? `<span class="pic-wrap">${picto(pictoOf(e.name))}${badge}</span>` : picto(pictoOf(e.name))}<div class="grow"><h2>${esc(e.name)}</h2>${tags ? `<p>${tags}</p>` : ""}${hint ? `<p class="small muted">${esc(hint)}</p>` : ""}
      ${last ? `<p class="small muted">Dernière fois (${esc(prettyDate(last.date))}) : <b>${esc(setsText(last.sets, last.loaded))}</b></p>` : ""}
      ${stepButton(state, d, e, i)}</div>
      <button class="iconbtn" data-act="edit" data-e="${i}" aria-label="Modifier ${esc(e.name)}">${icon("pen")}</button></div>
    ${rows}
    ${auto(d) && e.exId && !e.tag ? painRow(e, i) : ""}
    ${e.note ? `<p class="quote">${esc(e.note)}</p>` : ""}
    <div class="row between">
      <button class="add" data-act="addset" data-e="${i}">${icon("plus")}${d.layout === "circuit" ? "Tour" : "Série"}</button>
      ${e.sets.length > 1 ? `<button class="add muted" data-act="rmset" data-e="${i}">${icon("minus")}Retirer</button>` : ""}
    </div>
  </div>`;
}

// Douleur sur 10, à noter après l'exercice (0 par défaut). Au-dessus de PAIN_LIMIT : la version plus facile est proposée.
function painRow(e, i) {
  const v = e.pain || 0;
  return `<div class="pain"><span class="small muted">Douleur <b class="num ${v > PAIN_LIMIT ? "bad" : ""}">${v}</b>/10</span>
    <div class="painrow" role="group" aria-label="Douleur sur 10">${Array.from({ length: 11 }, (_, n) => `<button data-act="pain" data-e="${i}" data-v="${n}" aria-pressed="${n === v}" class="${n > PAIN_LIMIT ? "hi" : ""}">${n}</button>`).join("")}</div></div>`;
}

// Où j'en suis dans la paire : une pastille par tour, un point par exercice (plein = série notée).
function roundsHtml(d, pair) {
  const mains = d.entries.filter((x) => x.pair === pair && !x.tag && x.exId);
  const exIds = [...new Set(mains.map((x) => x.exId))];
  const rounds = Math.max(0, ...exIds.map((id) => chain(d, id).length));
  const now = Array.from({ length: rounds }, (_, j) => j).find((j) => !roundDone(d, pair, j));
  return Array.from({ length: rounds }, (_, j) => {
    const dots = exIds.map((id, k) => `<i class="${(chain(d, id)[j] || {}).n > 0 ? "on" : ""}">${k + 1}</i>`).join("");
    return `<span class="round ${roundDone(d, pair, j) ? "done" : j === now ? "now" : ""}">Tour ${j + 1}${dots}</span>`;
  }).join("");
}

// Séance en paires : un seul cadre par paire. En tête le nom de la paire, puis l'exercice 1,
// « puis » l'exercice 2, et en pied le repos qui vient après les deux.
function pairsBody(state, d, p) {
  const used = new Set();
  const html = ((p && p.groups) || [])
    .map((g) => {
      const ids = d.entries.map((e, i) => (e.pair === g.id ? i : -1)).filter((i) => i >= 0);
      if (!ids.length) return "";
      const pair = ids.filter((i) => !d.entries[i].tag).length > 1;
      const rounds = Math.max(...ids.map((i) => d.entries[i].sets.length));
      let n = 0;
      const body = ids
        .map((i) => {
          used.add(i);
          const main = !d.entries[i].tag;
          if (main) n++;
          const link = main && n > 1 ? `<div class="pairlink" aria-hidden="true"><span>puis</span></div>` : "";
          return link + entryCard(state, d, d.entries[i], i, pair && main ? `<b class="pairno">${n}</b>` : "");
        })
        .join("");
      const tag = g.id === "FIN" ? "Fin" : g.id;
      const track = pair ? `<div class="rounds" data-rounds="${esc(g.id)}">${roundsHtml(d, g.id)}</div>` : "";
      const how = pair ? `Fais 1 puis 2, ${rounds} fois` : `${rounds} séries`;
      const foot = pair ? `Repos ${clock(g.rest)} après les deux, puis on recommence` : `Repos ${clock(g.rest)} entre les séries`;
      return `<section class="pairbox${g.optional ? " opt" : ""}" aria-label="${pair ? "Paire" : "Bloc"} ${esc(tag)}">
        <div class="pairhead row"><span class="pairtag">${esc(tag)}</span>
          <div class="grow"><p class="eyebrow">${pair ? "Paire" : "Bloc"}${g.optional ? " · facultatif" : ""}</p><p class="pairhow">${how}</p></div>
          <button class="btn quiet sm" data-act="rest" data-sec="${g.rest}" aria-label="Lancer le repos ${clock(g.rest)}">${icon("timer")}${clock(g.rest)}</button></div>
        ${track}
        ${body}
        <p class="pairfoot">${icon("timer")}${foot}</p></section>`;
    })
    .join("");
  return html + d.entries.map((e, i) => (used.has(i) ? "" : entryCard(state, d, e, i))).join("");
}

function countChip(d) {
  const done = d.entries.filter((e) => e.sets.length && filled(e.sets) === e.sets.length).length;
  return `${done}/${d.entries.length}`;
}

export function render(root, state) {
  const d = state.draft;
  if (!d) return nav.go("today");
  const p = program();
  const a = activity(d.activity);
  root.innerHTML = `<section class="screen">
    <div class="row">
      <button class="iconbtn" data-act="go" data-to="today" aria-label="Retour">${icon("back")}</button>
      <div class="grow"><p class="eyebrow">${esc(a.label)}</p><h2>${esc(d.programName)}</h2></div>
      <span class="chip"><span class="num" id="ses-count">${countChip(d)}</span> exos</span>
    </div>
    ${d.date !== today() ? `<p class="small muted">Séance du ${esc(prettyDate(d.date))} : elle sera enregistrée à cette date.</p>` : ""}
    ${hasAlt(p) ? `<div class="seg"><button data-act="place" data-place="parc" aria-pressed="${d.place !== "maison"}">Dehors</button><button data-act="place" data-place="maison" aria-pressed="${d.place === "maison"}">Plan B maison</button></div>` : ""}
    ${checkList(d, p, "before")}
    ${p && d.layout === "circuit" ? `<p class="small muted">Circuit : enchaîne les exercices dans l'ordre, puis recommence.${p.rest ? ` ${esc(p.rest)}.` : ""}</p>` : ""}
    ${auto(d) ? `<p class="small muted">Chaque cadre est une paire : une série du 1, une série du 2, puis repos. Le minuteur part tout seul.</p>` : ""}
    ${auto(d) ? pairsBody(state, d, p) : d.entries.map((e, i) => entryCard(state, d, e, i)).join("")}
    ${!d.entries.length ? `<div class="block"><p>Séance libre : ajoute tes exercices au fur et à mesure. À la fin, tu pourras la garder comme programme.</p></div>` : ""}
    <div class="row">
      <button class="btn quiet grow" data-act="addentry">${icon("plus")}Exercice</button>
      <button class="btn quiet" data-act="rest">${icon("timer")}Repos 2:00</button>
    </div>
    ${checkList(d, p, "after")}
    <button class="btn main wide" data-act="finish">Valider la séance</button>
  </section>`;
}

function parse(v) {
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const inputs = {
  // Saisie d'une série : enregistrée sans redessiner l'écran, on met juste à jour la coche et le compteur.
  set(el) {
    const { e, s, f } = el.dataset;
    const v = f === "kg" ? Math.min(parse(el.value), 999) : Math.min(Math.round(parse(el.value)), 9999);
    const ent = draft().entries[+e];
    const was = ent.pair ? roundDone(draft(), ent.pair, roundIndex(draft(), +e, +s)) : true;
    store.draftSet(+e, +s, f, v);
    restAfter(+e, +s, was);
    const box = ent.pair && document.querySelector(`[data-rounds="${ent.pair}"]`);
    if (box) box.innerHTML = roundsHtml(draft(), ent.pair);
    if (f === "n") el.closest(".set").querySelector(".tick").setAttribute("aria-pressed", v > 0);
    $("#ses-count").textContent = countChip(draft());
  },
};
export const changes = {
  check: (el) => store.draftCheck(el.dataset.id, el.checked),
};

function editSheet(i) {
  const d = draft();
  const e = d.entries[i];
  const inProg = !!(e.exId && program());
  const pts = auto(d) && e.exId ? exercisePoints(store.getState(), e.exId, true) : [];
  const chart = pts.length > 1 ? `<p class="small muted">Meilleure série par séance · un trait = changement de niveau</p>${lineChart(pts, { label: `Progression, ${e.name}` })}` : "";
  openSheet(`<div class="row">${picto(pictoOf(e.name))}<h2 class="grow">${esc(e.name)}</h2></div>${chart}<div class="menu">
    ${inProg ? `<button data-act="s-swap-prog" data-e="${i}">${icon("swap")}<span>Remplacer dans le programme<small>Pour cette séance et les suivantes</small></span></button>` : ""}
    <button data-act="s-swap" data-e="${i}">${icon("timer")}<span>Remplacer juste aujourd'hui<small>Le programme ne change pas</small></span></button>
    <button data-act="s-count" data-e="${i}">${icon("rows")}<span>Nombre de ${d.layout === "circuit" ? "tours" : "séries"}</span></button>
    <button data-act="s-note" data-e="${i}">${icon("note")}<span>${e.note ? "Modifier la note" : "Ajouter une note"}</span></button>
    <button data-act="s-rename" data-e="${i}">${icon("pen")}<span>Renommer<small>${e.exId ? "Le nom change partout, l'historique est conservé" : "Pour cette séance"}</small></span></button>
    <button data-act="s-remove" data-e="${i}">${icon("minus")}<span>Retirer de cette séance</span></button>
    ${inProg ? `<button data-act="s-drop" data-e="${i}">${icon("trash")}<span>Retirer du programme<small>Il ne reviendra plus. Ton historique reste</small></span></button>` : ""}
  </div><button class="btn quiet wide" data-act="close">Fermer</button>`);
}

// Douleur au-dessus de la limite : la prochaine séance repasse d'office au niveau plus facile ;
// s'il reste des séries aujourd'hui, on peut les finir tout de suite dans cette version.
function painSheet(i, v) {
  const state = store.getState();
  const e = draft().entries[i];
  const ex = e.exId && !e.tag ? findExercise(state, e.exId) : null;
  const lvl = ex && ex.ladder ? levelOf(state, ex) : 0;
  const prev = ex && ex.ladder && lvl > 0 ? stepView(ex.ladder[lvl - 1], draft().place === "maison") : null;
  const left = e.sets.filter((x) => !(x.n > 0)).length;
  openSheet(`<h2>Douleur ${v}/10</h2>
    <p class="small">Arrête le mouvement s'il fait mal. ${prev ? `À la prochaine séance, l'app repasse à <b>${esc(prev.name)}</b>.` : "Tu es déjà au niveau le plus facile : garde-le, et parles-en à un pro si la douleur reste."}</p>
    ${prev && left ? `<button class="btn main wide" data-act="pain-ease" data-e="${i}">Finir les ${plural(left, "série")} restantes en ${esc(prev.name)}</button>` : ""}
    <button class="btn quiet wide" data-act="close">Compris</button>`);
}

// Ce que la progression a décidé pour la prochaine séance, annulable.
function decisionsSheet(list) {
  const moved = list.filter((d) => d.move === "up" || d.move === "down");
  openSheet(`<h2>Prochaine séance</h2>
    <div>${list.map((d) => `<div class="item">${icon(d.move === "up" ? "up" : d.move === "down" ? "down" : d.move === "plus" ? "plus" : "check")}<span class="grow small">${esc(decisionText(d))}</span><b class="num small">${d.targets.join(" · ")}</b></div>`).join("")}</div>
    <button class="btn main wide" data-act="close">OK</button>
    ${moved.length ? `<button class="link" data-act="undo-prog">Annuler ces changements de niveau</button>` : ""}`);
}

function finish(feel) {
  const note = ($("#feel-note") || {}).value || "";
  const wasFree = !!draft().free;
  const session = store.validateDraft(feel, note.trim());
  stopRest();
  closeSheet();
  if (wasFree && session.entries.length) {
    openSheet(`<h2>Garder comme programme ?</h2><p class="small muted">Tu le retrouveras dans tes programmes, prêt à démarrer.</p>
      <input class="text" id="keep-name" value="" placeholder="Nom du programme" autofocus aria-label="Nom du programme">
      <button class="btn main wide" data-act="keep-ok" data-id="${session.id}">Enregistrer le programme</button>
      <button class="link" data-act="close">Non merci</button>`);
  }
  nav.go("today");
  const decided = store.takeDecisions();
  if (decided.length) {
    decisionsSheet(decided);
    return toast("Séance validée");
  }
  const ready = store.getState().proposals.length;
  toast(ready ? "Séance validée. Un palier suivant est à portée : regarde dans Moi." : "Séance validée");
}

export const actions = {
  tick(el) {
    const sug = +el.dataset.sug;
    const e = draft().entries[+el.dataset.e];
    if (!(e.sets[+el.dataset.s].n > 0) && !sug) return toast("Note d'abord ce que tu as fait");
    const was = e.pair ? roundDone(draft(), e.pair, roundIndex(draft(), +el.dataset.e, +el.dataset.s)) : true;
    store.draftTick(+el.dataset.e, +el.dataset.s, sug);
    restAfter(+el.dataset.e, +el.dataset.s, was);
  },
  setfeel: (el) => store.draftFeel(+el.dataset.e, +el.dataset.s, el.dataset.v),
  pain(el) {
    const i = +el.dataset.e;
    const v = +el.dataset.v;
    store.draftPain(i, v);
    if (v > PAIN_LIMIT) painSheet(i, v);
  },
  "pain-ease"(el) {
    store.draftEaseRest(+el.dataset.e);
    closeSheet();
    toast("Séries restantes en version plus facile");
  },
  addset: (el) => store.draftAddSet(+el.dataset.e),
  rmset: (el) => store.draftRemoveSet(+el.dataset.e),
  rest: (el) => startRest(+el.dataset.sec || 120),
  "rest-stop": () => stopRest(),
  place(el) {
    const d = draft();
    if (d.place === el.dataset.place) return;
    if (d.entries.some((e) => filled(e.sets) > 0) && !confirm("Changer de lieu efface ce que tu as noté dans cette séance. Continuer ?")) return;
    store.draftPlace(el.dataset.place);
  },
  edit: (el) => editSheet(+el.dataset.e),
  close: () => closeSheet(),

  "s-rename"(el) {
    const e = draft().entries[+el.dataset.e];
    openSheet(`<h2>Renommer</h2><input class="text" id="rename-in" value="${esc(e.name)}" autofocus aria-label="Nom de l'exercice">
      <button class="btn main wide" data-act="s-rename-ok" data-e="${el.dataset.e}" data-keep="1">Enregistrer</button>`);
  },
  "s-swap"(el) {
    const i = +el.dataset.e;
    const e = draft().entries[i];
    openLibrary({ title: "Juste aujourd'hui", intro: `À la place de ${e.name}. Le programme ne change pas.`, activity: draft().activity, onPick: (item) => store.draftReplaceToday(i, item) });
  },
  "s-swap-prog"(el) {
    const i = +el.dataset.e;
    const e = draft().entries[i];
    openLibrary({
      title: "Remplacer",
      intro: `${e.name} sort du programme, le nouveau prend sa place${e.stepId ? " (au même palier)" : ""}. Ton historique reste.`,
      activity: draft().activity,
      onPick(item) {
        store.replaceInProgram(i, item);
        toast(`${item.name} dans le programme`);
      },
    });
  },
  "s-drop"(el) {
    const e = draft().entries[+el.dataset.e];
    if (!confirm(`Retirer ${e.name} du programme ? Ton historique reste.`)) return;
    store.removeFromProgram(+el.dataset.e);
    closeSheet();
    toast("Retiré du programme");
  },
  "s-rename-ok"(el) {
    const v = $("#rename-in").value.trim();
    if (!v) return toast("Donne un nom");
    store.draftRename(+el.dataset.e, v.slice(0, 80), !!el.dataset.keep);
    closeSheet();
  },
  "s-count"(el) {
    const d = draft();
    const cur = d.entries[+el.dataset.e].sets.length;
    const circuit = d.layout === "circuit" && d.entries[+el.dataset.e].exId;
    openSheet(`<h2>Nombre de ${d.layout === "circuit" ? "tours" : "séries"}</h2>
      ${circuit ? `<p class="small muted">En circuit, le nombre de tours vaut pour tout le programme à partir de la prochaine séance.</p>` : ""}
      <div class="seg">${[1, 2, 3, 4, 5, 6].map((n) => `<button data-act="s-count-ok" data-e="${el.dataset.e}" data-n="${n}" aria-pressed="${n === cur}">${n}</button>`).join("")}</div>
      <button class="btn quiet wide" data-act="close">Fermer</button>`);
  },
  "s-count-ok"(el) {
    store.draftSetCount(+el.dataset.e, +el.dataset.n, true);
    closeSheet();
  },
  "s-note"(el) {
    const e = draft().entries[+el.dataset.e];
    openSheet(`<h2>Note</h2><textarea class="text" id="note-in" rows="3" autofocus aria-label="Note" placeholder="Ex. épaule gauche raide">${esc(e.note || "")}</textarea>
      <button class="btn main wide" data-act="s-note-ok" data-e="${el.dataset.e}">Enregistrer</button>`);
  },
  "s-note-ok"(el) {
    store.draftNote(+el.dataset.e, $("#note-in").value.trim().slice(0, 300));
    closeSheet();
  },
  // Liste des paliers : le tien, ceux en plus, les autres. Toucher un palier ouvre ce qu'on peut en faire.
  steps(el) {
    const state = store.getState();
    const d = draft();
    const e = d.entries[+el.dataset.e];
    const ex = findExercise(state, e.exId);
    if (!ex) return;
    const lvl = levelOf(state, ex);
    const also = new Set(extrasOf(state, ex));
    const inDraft = new Set(d.entries.filter((x) => x.exId === ex.id).map((x) => x.stepId));
    const rows = ex.ladder
      .map((k, j) => {
        const v = stepView(k, d.place === "maison");
        const state_ = j === lvl ? "Ton palier" : also.has(j) ? "En plus à chaque séance" : inDraft.has(k.id) ? "En plus aujourd'hui" : "";
        return `<button data-act="step-pick" data-ex="${ex.id}" data-level="${j}" ${j === lvl ? 'aria-current="true"' : ""}><span class="stepno ${j === lvl ? "on" : also.has(j) ? "also" : ""}">${j + 1}</span><span class="grow">${esc(v.name)}<small>${v.min} à ${v.max} ${unitLabel(v.unit)}${state_ ? ` · ${state_}` : ""}</small></span></button>`;
      })
      .join("");
    openSheet(`<h2>${esc(ex.name)} : paliers</h2><p class="small muted">Touche un palier pour le choisir comme le tien, ou pour le faire en plus.</p><div class="menu">${rows}</div><button class="btn quiet wide" data-act="close">Fermer</button>`);
  },
  "step-pick"(el) {
    const state = store.getState();
    const d = draft();
    const ex = findExercise(state, el.dataset.ex);
    const j = +el.dataset.level;
    const lvl = levelOf(state, ex);
    if (j === lvl) return toast("C'est déjà ton palier");
    const cur = stepView(ex.ladder[lvl], d.place === "maison").name;
    const v = stepView(ex.ladder[j], d.place === "maison");
    const also = extrasOf(state, ex).includes(j);
    const today_ = d.entries.some((x) => x.exId === ex.id && x.stepId === ex.ladder[j].id);
    const a = `data-ex="${ex.id}" data-level="${j}"`;
    openSheet(`<h2>${esc(v.name)}</h2><p class="small muted">Palier ${j + 1} sur ${ex.ladder.length} · ${v.min} à ${v.max} ${unitLabel(v.unit)}</p><div class="menu">
      <button data-act="step-set" ${a}>${icon(j > lvl ? "up" : "down")}<span>${j > lvl ? "Passer" : "Revenir"} à ce palier<small>Il remplace ${esc(cur)} dans le programme</small></span></button>
      ${also
        ? `<button data-act="step-also" ${a} data-on="">${icon("minus")}<span>Ne plus le faire en plus<small>Tu gardes seulement ${esc(cur)}</small></span></button>`
        : `<button data-act="step-also" ${a} data-on="1">${icon("plus")}<span>Faire les deux à chaque séance<small>Tu gardes ${esc(cur)}, celui-ci s'ajoute en plus</small></span></button>`}
      ${!also && !today_ ? `<button data-act="step-today" ${a}>${icon("timer")}<span>En plus, juste aujourd'hui<small>Le programme ne change pas</small></span></button>` : ""}
    </div><button class="btn quiet wide" data-act="close">Fermer</button>`);
  },
  "step-set"(el) {
    const step = store.stepTo(el.dataset.ex, +el.dataset.level);
    closeSheet();
    if (step) toast(`Ton palier : ${step.name}`);
  },
  "step-also"(el) {
    store.setAlso(el.dataset.ex, +el.dataset.level, !!el.dataset.on);
    closeSheet();
    toast(el.dataset.on ? "Ajouté en plus à chaque séance" : "Retiré des paliers en plus");
  },
  "step-today"(el) {
    store.draftAddStep(el.dataset.ex, +el.dataset.level);
    closeSheet();
  },
  "s-remove"(el) {
    store.draftRemoveEntry(+el.dataset.e);
    closeSheet();
  },

  addentry() {
    const d = draft();
    const p = program();
    openLibrary({
      title: "Ajouter un exercice",
      activity: d.activity,
      keep: p ? { label: `Le garder dans « ${p.name} »`, hint: "Décoche pour le faire juste aujourd'hui", on: true } : null,
      onPick(item, keep) {
        store.draftAddItem(item, keep && !!p);
        toast(keep && p ? `${item.name} ajouté au programme` : `${item.name} ajouté`);
      },
    });
  },
  // Choix exclusif dans un groupe de boutons d'une feuille.
  pick(el) {
    el.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === el));
  },

  finish() {
    const d = draft();
    const any = d.entries.some((e) => filled(e.sets) > 0) || Object.values(d.checks).some(Boolean);
    if (!any) return toast("Note au moins une série");
    openSheet(`<h2>C'était comment ?</h2>
      <div class="feel"><button class="btn quiet" data-act="feel" data-v="easy">Facile</button><button class="btn quiet" data-act="feel" data-v="ok">Bien</button><button class="btn quiet" data-act="feel" data-v="hard">Dur</button></div>
      <textarea class="text" id="feel-note" rows="2" aria-label="Note de séance" placeholder="Une note ? (optionnel)">${esc(d.note || "")}</textarea>
      <button class="link" data-act="feel" data-v="">Valider sans répondre</button>`);
  },
  feel: (el) => finish(el.dataset.v || null),
  "undo-prog"() {
    store.undoDecisions();
    closeSheet();
    toast("Niveaux remis comme avant");
  },
  "keep-ok"(el) {
    const name = $("#keep-name").value.trim();
    if (!name) return toast("Donne un nom au programme");
    store.saveSessionAsProgram(el.dataset.id, name.slice(0, 60));
    closeSheet();
    toast("Programme enregistré");
  },
};
