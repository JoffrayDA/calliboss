// Feuille « choisir un exercice » : bibliothèque avec pictogrammes, recherche, et exercice perso.
// Utilisée par la séance (ajouter, remplacer) et par l'éditeur de programme.
import { LIBRARY, groupsFor, pictoOf, searchLibrary } from "../core/library.js";
import { $, closeSheet, esc, openSheet, toast, unitLabel } from "./dom.js";
import { icon, picto } from "./icons.js";

let ctx = null; // { activity, onPick(item, keep) }

function rows(q) {
  const found = new Set(searchLibrary(q));
  const typed = q.trim();
  const exact = LIBRARY.some((it) => it.name.toLowerCase() === typed.toLowerCase());
  let html = "";
  if (typed && !exact)
    html += `<button data-act="lib-pick" data-i="custom">${picto(pictoOf(typed), "sm")}<span class="grow custom">Créer « ${esc(typed)} »<small>Exercice perso</small></span></button>
      <div class="seg" id="lib-unit"><button data-act="pick" aria-pressed="true" data-v="reps">Répétitions</button><button data-act="pick" aria-pressed="false" data-v="s">Secondes</button></div>`;
  groupsFor(ctx.activity).forEach((g) => {
    const list = LIBRARY.map((it, i) => ({ it, i })).filter(({ it }) => it.g === g && found.has(it));
    if (!list.length) return;
    html += `<p class="gh">${esc(g)}</p>`;
    html += list
      .map(({ it, i }) => `<button data-act="lib-pick" data-i="${i}">${picto(pictoOf(it.name), "sm")}<span class="grow">${esc(it.name)}<small>${it.min} à ${it.max} ${unitLabel(it.unit)}${it.loaded ? " · charge" : ""}${it.tip ? ` · ${esc(it.tip)}` : ""}</small></span></button>`)
      .join("");
  });
  if (!html) html = `<p class="small muted">Rien trouvé. Écris le nom en entier pour le créer.</p>`;
  return html;
}

// keep : null (pas de choix), ou { label, hint, on } pour la case « garder dans le programme ».
export function openLibrary({ title, intro = "", activity = "cali", keep = null, onPick }) {
  ctx = { activity, onPick };
  openSheet(`<div class="sticky"><h2>${esc(title)}</h2>${intro ? `<p class="small muted">${esc(intro)}</p>` : ""}
      <input class="text" id="lib-q" data-in="lib-q" placeholder="Chercher : crunch, dips, squat..." autocomplete="off" aria-label="Chercher un exercice">
      ${keep ? `<label class="check"><input type="checkbox" id="lib-keep" ${keep.on ? "checked" : ""}><span class="box">${icon("check")}</span><span>${esc(keep.label)}${keep.hint ? `<br><span class="small muted">${esc(keep.hint)}</span>` : ""}</span></label>` : ""}
    </div>
    <div class="lib" id="lib-list">${rows("")}</div>
    <button class="btn quiet wide" data-act="close">Fermer</button>`);
}

export const inputs = {
  "lib-q"(el) {
    $("#lib-list").innerHTML = rows(el.value);
  },
};

export const actions = {
  "lib-pick"(el) {
    if (!ctx) return;
    let item;
    if (el.dataset.i === "custom") {
      const name = $("#lib-q").value.trim().slice(0, 80);
      if (!name) return toast("Donne un nom");
      const unit = ($("#lib-unit [aria-pressed=true]") || { dataset: { v: "reps" } }).dataset.v;
      item = { name, unit, loaded: ctx.activity === "muscu", min: 0, max: 0, tip: "" };
    } else item = LIBRARY[+el.dataset.i];
    const keep = !!($("#lib-keep") || {}).checked;
    const fn = ctx.onPick;
    ctx = null;
    closeSheet();
    fn(item, keep);
  },
};
