// Séances A et B : en paires, à alterner un jour sur deux, pensées pour des coudes, une clavicule,
// des poignets et un dos fragiles. Pas de dips classiques, pas de pompes pieds surélevés, pas de crunchs.
// Identifiants fixes : la migration les ajoute une seule fois et la progression les retrouve.

const k = (name, min, max, tip, unit = "reps") => ({ name, min, max, unit, tip });
const S = "s";

// Exercice : identifiant, paire, séries, palier de départ, paliers.
const ex = (id, pair, sets, start, ladder, extra = {}) => ({
  id,
  name: extra.name || ladder[start].name,
  pair,
  sets,
  unit: ladder[0].unit,
  loaded: false,
  start,
  ladder: ladder.map((step, i) => ({ id: `k_${id.slice(2)}_${i}`, ...step })),
  ...(extra.optional ? { optional: true } : {}),
});

const WRIST = "Poignets sensibles : poings fermés ou poignées";
const WARMUP = { id: "warmup", text: "Échauffement 5 min : cercles de poignets, coudes, épaules, chat-vache doux", when: "before" };

const pushLadder = (tempo) => [
  k("Pompes au mur", 8, 12, `${tempo}Corps gainé, coudes à 45°`),
  k("Pompes mains surélevées haut", 8, 12, `${tempo}Mains sur un plan de travail ou une barre haute. ${WRIST}`),
  k("Pompes mains surélevées bas", 8, 12, `${tempo}Mains sur un banc. ${WRIST}`),
  k("Pompes au sol", 8, 12, `${tempo}Coudes à 45°, poitrine au ras du sol. ${WRIST}`),
];
const rowLadder = (grip) => [
  k(`Tractions australiennes${grip}, barre haute`, 8, 12, "Corps presque debout, poitrine vers la barre, omoplates serrées"),
  k(`Tractions australiennes${grip}, barre poitrine`, 8, 12, "Corps gainé, poitrine vers la barre"),
  k(`Tractions australiennes${grip}, barre hanches`, 8, 12, "Corps presque à l'horizontale, aucun à-coup"),
];
const deadBug = (id, pair) =>
  ex(id, pair, 3, 1, [
    k("Dead bug, bras seuls", 8, 12, "Par côté. Bas du dos collé au sol, jambes pliées en l'air"),
    k("Dead bug", 8, 12, "Par côté. Bras et jambe opposés, bas du dos collé au sol, souffle en allongeant"),
    k("Dead bug, jambes tendues", 8, 12, "Par côté. Jambe tendue loin, sans que le dos décolle"),
  ], { name: "Dead bug" });
const rope = (id, optional) =>
  ex(id, "FIN", 5, 0, [k("Corde à sauter", 30, 30, "30 s d'effort, 30 s de pause. Petits sauts, poignets souples", S)], { optional });

export const SESSION_A = {
  id: "p_A",
  activity: "cali",
  name: "Séance A",
  layout: "pairs",
  rotation: "AB",
  rest: "",
  checks: [WARMUP],
  groups: [
    { id: "A1", label: "Pompes + tractions australiennes", rest: 90 },
    { id: "A2", label: "Dips négatifs + gainage", rest: 90 },
    { id: "A3", label: "Tractions négatives + squats bulgares", rest: 90 },
    { id: "A4", label: "Squats + dead bug", rest: 60 },
    { id: "FIN", label: "Fin, facultatif", rest: 30, optional: true },
  ],
  exercises: [
    ex("x_A_push", "A1", 3, 2, pushLadder(""), { name: "Pompes" }),
    ex("x_A_row", "A1", 3, 1, rowLadder(""), { name: "Tractions australiennes" }),
    ex("x_A_dips", "A2", 3, 2, [
      k("Pompes serrées mains surélevées", 8, 12, `Coudes le long du corps. ${WRIST}`),
      k("Dips négatifs, pieds en appui", 3, 5, "Barres parallèles, les pieds au sol aident. Descends en 4 s, stoppe avant la gêne à l'épaule"),
      k("Dips négatifs, descente 4 s", 3, 5, "Monte en sautant, descends en 4 s, épaules basses. Jamais de remontée en force"),
      k("Dips négatifs, descente 6 s", 3, 5, "Monte en sautant, descends en 6 s, épaules basses"),
    ], { name: "Dips négatifs" }),
    ex("x_A_plank", "A2", 3, 1, [
      k("Gainage sur les genoux", 45, 60, "Avant-bras au sol, dos plat, fesses serrées", S),
      k("Gainage planche", 45, 60, "Avant-bras au sol, dos plat, fesses serrées. Au-delà de 60 s, version plus dure", S),
      k("Gainage bras tendus", 45, 60, `Mains sous les épaules. ${WRIST}`, S),
      k("Gainage bras tendus, un pied levé", 45, 60, "Change de pied à mi-temps, bassin immobile", S),
    ], { name: "Gainage" }),
    ex("x_A_neg", "A3", 3, 1, [
      k("Tractions australiennes, descente 4 s", 6, 10, "Tire vite, redescends en 4 s"),
      k("Tractions négatives, descente 4 s", 3, 5, "Monte en sautant, menton au-dessus de la barre, descends en 4 s"),
      k("Tractions négatives, descente 6 s", 3, 5, "Monte en sautant, descends en 6 s jusqu'aux bras tendus"),
    ], { name: "Tractions négatives" }),
    ex("x_A_bulg", "A3", 3, 1, [
      k("Fente statique", 8, 12, "Par jambe. Buste droit, genou arrière vers le sol"),
      k("Squats bulgares", 8, 12, "Par jambe. Pied arrière sur un banc, buste droit"),
      k("Squats bulgares, descente 3 s", 8, 12, "Par jambe. Descends en 3 s"),
    ], { name: "Squats bulgares" }),
    ex("x_A_squat", "A4", 3, 0, [
      k("Squats", 15, 20, "Talons au sol, dos droit"),
      k("Squats, descente 3 s", 15, 20, "Descends en 3 s, remonte normalement"),
    ], { name: "Squats" }),
    deadBug("x_A_dbug", "A4"),
    rope("x_A_rope", true),
  ],
};

export const SESSION_B = {
  id: "p_B",
  activity: "cali",
  name: "Séance B",
  layout: "pairs",
  rotation: "AB",
  rest: "",
  checks: [WARMUP],
  groups: [
    { id: "B1", label: "Tractions australiennes serrées + pompes lentes", rest: 90 },
    { id: "B2", label: "Fentes arrière + bird-dog", rest: 60 },
    { id: "B3", label: "Pont fessier + gainage latéral", rest: 60 },
    { id: "B4", label: "Squats pause + dead bug", rest: 60 },
    { id: "FIN", label: "Fin", rest: 30 },
  ],
  exercises: [
    ex("x_B_row", "B1", 3, 1, rowLadder(" prise serrée"), { name: "Tractions australiennes prise serrée" }),
    ex("x_B_push", "B1", 3, 1, pushLadder("Descente 3 s. "), { name: "Pompes descente 3 s" }),
    ex("x_B_lunge", "B2", 3, 1, [
      k("Fentes arrière avec appui", 10, 14, "Par jambe. Une main sur un poteau ou un mur"),
      k("Fentes arrière", 10, 14, "Par jambe. Recule, genou arrière vers le sol, buste droit"),
      k("Fentes arrière, descente 3 s", 10, 14, "Par jambe. Descends en 3 s"),
    ], { name: "Fentes arrière" }),
    ex("x_B_bird", "B2", 3, 0, [
      k("Bird-dog", 8, 12, "Par côté. À quatre pattes, bras et jambe opposés, dos plat"),
      k("Bird-dog, tenir 3 s", 8, 12, "Par côté. Tiens 3 s allongé, sans tourner le bassin"),
    ], { name: "Bird-dog" }),
    ex("x_B_bridge", "B3", 3, 0, [
      k("Pont fessier", 12, 15, "Pousse dans les talons, serre les fesses en haut, sans creuser le dos"),
      k("Pont fessier, tenir 2 s", 12, 15, "Tiens 2 s en haut"),
      k("Pont fessier sur une jambe", 8, 12, "Par jambe. Bassin bien horizontal"),
    ], { name: "Pont fessier" }),
    ex("x_B_side", "B3", 3, 1, [
      k("Gainage latéral sur les genoux", 30, 45, "Par côté. Coude sous l'épaule, corps aligné", S),
      k("Gainage latéral", 30, 45, "Par côté. Coude sous l'épaule, hanches hautes", S),
      k("Gainage latéral, jambe levée", 30, 45, "Par côté. Lève la jambe du dessus", S),
    ], { name: "Gainage latéral" }),
    ex("x_B_squat", "B4", 3, 0, [k("Squats pause 2 s en bas", 12, 15, "Tiens 2 s en bas, dos droit, talons au sol")], { name: "Squats pause" }),
    deadBug("x_B_dbug", "B4"),
    rope("x_B_rope", false),
  ],
};

export const AB = [SESSION_A, SESSION_B];

// Programme prêt à ranger dans l'état (sans le palier de départ, qui va dans la progression).
export function abProgram(tpl) {
  const p = JSON.parse(JSON.stringify(tpl));
  p.exercises.forEach((x) => delete x.start);
  return p;
}
// Progression de départ : le palier « gras » de chaque exercice.
export function abStart(tpl) {
  const out = {};
  tpl.exercises.forEach((x) => (out[x.id] = { step: `k_${x.id.slice(2)}_${x.start}`, transition: null, also: [] }));
  return out;
}

// A ou B : l'inverse de la dernière faite. Renvoie l'identifiant du programme proposé, ou null.
export function nextInRotation(state) {
  const ids = state.programs.filter((p) => p.rotation === "AB").map((p) => p.id);
  if (!ids.length) return null;
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const at = ids.indexOf(state.sessions[i].programId);
    if (at >= 0) return ids[(at + 1) % ids.length];
  }
  return ids[0];
}
