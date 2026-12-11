// Écran Séance : une carte par exercice, séries libres, charges, crayon, ressenti à la validation.
import { prettyDate, today } from "../core/dates.js";
import { activity } from "../core/catalog.js";
import { extrasOf, filled, findExercise, findProgram, levelOf, stepView } from "../core/model.js";
import { lastPerf, setsText } from "../core/stats.js";
import * as store from "../store.js";
import { $, closeSheet, esc, fr, nav, openSheet, startRest, stopRest, toast, unitLabel } from "./dom.js";
import { icon, picto } from "./icons.js";
import { pictoOf } from "../core/library.js";
import { openLibrary } from "./library.js";

const draft = () => store.getState().draft;
const program = () => {
  const d = draft();
  return d && d.programId ? findProgram(store.getState(), d.programId) : null;
};
const hasAlt = (p) => !!p && (p.exercises.some((ex) => (ex.ladder || []).some((k) => k.alt)) || (p.checks || []).some((c) => c.alt));
const setWord = (d) => (d.layout === "circuit" ? "Tour" : "Série");

// Valeur proposée pour une série vide : la même série la dernière fois, sinon le minimum du palier.
function suggestion(state, d, e, j) {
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

function entryCard(state, d, e, i) {
  const last = lastPerf(state, e, d.id);
  const unit = unitLabel(e.unit);
  const tags = [e.home ? "maison" : "", e.tag === "extra" ? "en plus" : "", e.tag === "bonus" ? "bonus" : ""].filter(Boolean).map((t) => `<span class="tag">${t}</span>`).join(" ");
  const hint = [e.min ? `${e.min} à ${e.max} ${unit}` : "", e.tip || ""].filter(Boolean).join(" · ");
  const rows = e.sets
    .map((s, j) => {
      const sug = suggestion(state, d, e, j);
      return `<div class="set ${e.loaded ? "" : "nokg"}">
        <label for="n${i}-${j}">${setWord(d)} ${j + 1}</label>
        <div class="field"><input id="n${i}-${j}" inputmode="numeric" value="${s.n > 0 ? s.n : ""}" placeholder="${sug || "–"}" data-in="set" data-e="${i}" data-s="${j}" data-f="n"><span>${unit}</span></div>
        ${e.loaded ? `<div class="field"><input id="k${i}-${j}" inputmode="decimal" value="${s.kg ? fr(s.kg) : ""}" placeholder="0" aria-label="Charge en kilos" data-in="set" data-e="${i}" data-s="${j}" data-f="kg"><span>kg</span></div>` : ""}
        <button class="tick" data-act="tick" data-e="${i}" data-s="${j}" data-sug="${sug}" aria-pressed="${s.n > 0}" aria-label="Fait">${icon("check")}</button>
      </div>`;
    })
    .join("");
  return `<div class="block" data-entry="${i}">
    <div class="row" style="align-items:flex-start">${picto(pictoOf(e.name))}<div class="grow"><h2>${esc(e.name)}</h2>${tags ? `<p>${tags}</p>` : ""}${hint ? `<p class="small muted">${esc(hint)}</p>` : ""}
      ${last ? `<p class="small muted">Dernière fois (${esc(prettyDate(last.date))}) : <b>${esc(setsText(last.sets, last.loaded))}</b></p>` : ""}
      ${stepButton(state, d, e, i)}</div>
      <button class="iconbtn" data-act="edit" data-e="${i}" aria-label="Modifier ${esc(e.name)}">${icon("pen")}</button></div>
    ${rows}
    ${e.note ? `<p class="quote">${esc(e.note)}</p>` : ""}
    <div class="row between">
      <button class="add" data-act="addset" data-e="${i}">${icon("plus")}${d.layout === "circuit" ? "Tour" : "Série"}</button>
      ${e.sets.length > 1 ? `<button class="add muted" data-act="rmset" data-e="${i}">${icon("minus")}Retirer</button>` : ""}
    </div>
  </div>`;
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
    ${d.entries.map((e, i) => entryCard(state, d, e, i)).join("")}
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
    store.draftSet(+e, +s, f, v);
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
  openSheet(`<div class="row">${picto(pictoOf(e.name))}<h2 class="grow">${esc(e.name)}</h2></div><div class="menu">
    ${inProg ? `<button data-act="s-swap-prog" data-e="${i}">${icon("swap")}<span>Remplacer dans le programme<small>Pour cette séance et les suivantes</small></span></button>` : ""}
    <button data-act="s-swap" data-e="${i}">${icon("timer")}<span>Remplacer juste aujourd'hui<small>Le programme ne change pas</small></span></button>
    <button data-act="s-count" data-e="${i}">${icon("rows")}<span>Nombre de ${d.layout === "circuit" ? "tours" : "séries"}</span></button>
    <button data-act="s-note" data-e="${i}">${icon("note")}<span>${e.note ? "Modifier la note" : "Ajouter une note"}</span></button>
    <button data-act="s-rename" data-e="${i}">${icon("pen")}<span>Renommer<small>${e.exId ? "Le nom change partout, l'historique est conservé" : "Pour cette séance"}</small></span></button>
    <button data-act="s-remove" data-e="${i}">${icon("minus")}<span>Retirer de cette séance</span></button>
    ${inProg ? `<button data-act="s-drop" data-e="${i}">${icon("trash")}<span>Retirer du programme<small>Il ne reviendra plus. Ton historique reste</small></span></button>` : ""}
  </div><button class="btn quiet wide" data-act="close">Fermer</button>`);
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
  const ready = store.getState().proposals.length;
  toast(ready ? "Séance validée. Un palier suivant est à portée : regarde dans Moi." : "Séance validée");
}

export const actions = {
  tick(el) {
    const sug = +el.dataset.sug;
    const e = draft().entries[+el.dataset.e];
    if (!(e.sets[+el.dataset.s].n > 0) && !sug) return toast("Note d'abord ce que tu as fait");
    store.draftTick(+el.dataset.e, +el.dataset.s, sug);
  },
  addset: (el) => store.draftAddSet(+el.dataset.e),
  rmset: (el) => store.draftRemoveSet(+el.dataset.e),
  rest: () => startRest(120),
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
  "keep-ok"(el) {
    const name = $("#keep-name").value.trim();
    if (!name) return toast("Donne un nom au programme");
    store.saveSessionAsProgram(el.dataset.id, name.slice(0, 60));
    closeSheet();
    toast("Programme enregistré");
  },
};
