// Bibliothèque d'exercices prêts à l'emploi, et le pictogramme qui va avec chaque mouvement.
// Le pictogramme se déduit du nom : il marche aussi pour les exercices écrits à la main et pour l'historique.

export const GROUPS = ["Abdos", "Tirage", "Poussée", "Jambes", "Cardio", "Avec charges"];

const x = (g, name, unit, min, max, tip = "", loaded = false) => ({ g, name, unit, min, max, tip, loaded });

export const LIBRARY = [
  // Abdos
  x("Abdos", "Crunchs", "reps", 15, 25, "Bas du dos collé au sol, monte les épaules, souffle en haut"),
  x("Abdos", "Crunchs bicyclette", "reps", 20, 40, "Coude vers le genou opposé, sans tirer sur la nuque"),
  x("Abdos", "Crunchs jambes levées", "reps", 15, 25, "Genoux à 90°, monte les épaules vers les genoux"),
  x("Abdos", "Sit-ups", "reps", 10, 20, "Remonte jusqu'en haut, redescends lentement"),
  x("Abdos", "V-ups", "reps", 8, 15, "Mains et pieds se rejoignent en haut"),
  x("Abdos", "Russian twist", "reps", 20, 40, "Pieds décollés, tourne les épaules, pas seulement les bras"),
  x("Abdos", "Relevés de jambes allongé", "reps", 10, 20, "Jambes tendues, bas du dos plaqué"),
  x("Abdos", "Ciseaux", "s", 20, 45, "Jambes tendues à 20 cm du sol"),
  x("Abdos", "Hollow hold", "s", 15, 40, "Bas du dos collé, bras et jambes tendus au ras du sol"),
  x("Abdos", "Dead bug", "reps", 10, 20, "Bras et jambe opposés, dos plaqué"),
  x("Abdos", "Mountain climbers", "s", 20, 45, "Hanches basses, genoux vers la poitrine, vite"),
  x("Abdos", "Gainage planche", "s", 30, 60, "Fesses serrées, dos plat"),
  x("Abdos", "Gainage latéral", "s", 20, 45, "Par côté, hanches hautes"),
  x("Abdos", "Relevés de genoux suspendu", "reps", 8, 15, "À la barre, sans balancer"),
  x("Abdos", "Relevés de jambes suspendu", "reps", 5, 12, "Jambes tendues jusqu'à l'horizontale"),
  // Tirage
  x("Tirage", "Tractions", "reps", 3, 10, "Menton au-dessus de la barre, descente contrôlée"),
  x("Tirage", "Tractions supination", "reps", 3, 10, "Paumes vers toi, plus facile pour les biceps"),
  x("Tirage", "Tractions négatives", "reps", 3, 6, "Saute en haut, descends en 5 s"),
  x("Tirage", "Tractions australiennes", "reps", 6, 12, "Corps gainé sous une barre basse, poitrine à la barre"),
  x("Tirage", "Rowing sous une table", "reps", 6, 15, "Allongé sous une table solide, tire la poitrine vers le bord"),
  x("Tirage", "Suspension à la barre", "s", 20, 60, "Épaules actives, bras tendus"),
  // Poussée
  x("Poussée", "Pompes", "reps", 8, 20, "Corps droit, poitrine au sol, coudes à 45°"),
  x("Poussée", "Pompes sur les genoux", "reps", 8, 20, "Hanches dans l'alignement"),
  x("Poussée", "Pompes inclinées", "reps", 8, 15, "Mains sur un banc ou une chaise"),
  x("Poussée", "Pompes déclinées", "reps", 5, 12, "Pieds sur une chaise, gainage serré"),
  x("Poussée", "Pompes diamant", "reps", 5, 12, "Mains jointes sous la poitrine, triceps"),
  x("Poussée", "Pompes larges", "reps", 8, 15, "Mains plus larges que les épaules"),
  x("Poussée", "Pompes piquées", "reps", 5, 12, "Fesses en l'air, tête vers le sol : les épaules"),
  x("Poussée", "Dips", "reps", 3, 10, "Barres parallèles, épaules basses"),
  x("Poussée", "Dips négatifs", "reps", 3, 6, "Monte bras tendus, descends en 5 s"),
  x("Poussée", "Dips sur chaise", "reps", 8, 15, "Mains sur le bord de la chaise, jambes tendues si trop facile"),
  x("Poussée", "Dips sur banc", "reps", 8, 15, "Jambes pliées, descendre à 90°"),
  // Jambes
  x("Jambes", "Squats", "reps", 15, 25, "Talons au sol, cuisses parallèles au sol"),
  x("Jambes", "Squats sautés", "reps", 10, 20, "Réception souple"),
  x("Jambes", "Squats bulgares", "reps", 6, 12, "Pied arrière sur une chaise, par jambe"),
  x("Jambes", "Fentes", "reps", 10, 16, "Genou arrière frôle le sol, par jambe"),
  x("Jambes", "Fentes sautées", "reps", 10, 20, "Change de jambe en l'air"),
  x("Jambes", "Pistol squat assisté", "reps", 3, 6, "Tiens un cadre de porte, par jambe"),
  x("Jambes", "Pistol squat", "reps", 1, 5, "Jambe libre tendue devant, par jambe"),
  x("Jambes", "Chaise contre le mur", "s", 30, 60, "Cuisses parallèles au sol"),
  x("Jambes", "Pont fessier", "reps", 12, 20, "Serre les fesses en haut, tiens 1 s"),
  x("Jambes", "Mollets debout", "reps", 15, 25, "Sur une marche, amplitude complète"),
  // Cardio
  x("Cardio", "Corde à sauter", "s", 60, 120, "Petits sauts, rythme régulier"),
  x("Cardio", "Burpees", "reps", 8, 15, "Poitrine au sol, saut en haut"),
  x("Cardio", "Jumping jacks", "s", 30, 60, ""),
  x("Cardio", "Montées de genoux", "s", 20, 45, "Genoux à hauteur de hanches"),
  // Avec charges
  x("Avec charges", "Squat barre", "reps", 6, 10, "", true),
  x("Avec charges", "Développé couché", "reps", 6, 10, "", true),
  x("Avec charges", "Développé militaire", "reps", 6, 10, "", true),
  x("Avec charges", "Soulevé de terre", "reps", 5, 8, "", true),
  x("Avec charges", "Rowing barre", "reps", 8, 12, "", true),
  x("Avec charges", "Tirage vertical", "reps", 8, 12, "", true),
  x("Avec charges", "Développé incliné haltères", "reps", 8, 12, "", true),
  x("Avec charges", "Curl biceps", "reps", 8, 12, "", true),
  x("Avec charges", "Extension triceps", "reps", 10, 15, "", true),
  x("Avec charges", "Élévations latérales", "reps", 12, 15, "", true),
  x("Avec charges", "Presse à cuisses", "reps", 8, 12, "", true),
  x("Avec charges", "Hip thrust", "reps", 8, 12, "", true),
];

// Programme « Séance abdos » : un circuit court qui tape fort, ajouté d'office une fois.
const pickItem = (name) => LIBRARY.find((it) => it.name === name);
export const ABS_PROGRAM = {
  name: "Séance abdos",
  layout: "circuit",
  rounds: 3,
  rest: "45 s entre les exercices, 1 min 30 entre les tours",
  checks: [],
  exercises: ["Crunchs", "Relevés de jambes allongé", "Crunchs bicyclette", "Russian twist", "Mountain climbers", "Gainage planche"].map((n) => ({ ...pickItem(n), sets: 3 })),
};

// Ordre des groupes selon l'activité : les charges d'abord en muscu, à la fin sinon.
export function groupsFor(activity) {
  return activity === "muscu" ? ["Avec charges", ...GROUPS.filter((g) => g !== "Avec charges")] : GROUPS;
}

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Pictogramme d'un mouvement d'après son nom. L'ordre compte : du plus précis au plus général.
const RULES = [
  ["row", /australien|rowing sous|sous une table|inverse/],
  ["hang", /suspendu/],
  ["pull", /traction|suspension|chin|muscle.?up|tirage/],
  ["dip", /dip/],
  ["pike", /piquee|pike|poirier|handstand/],
  ["push", /pompe|push/],
  ["pistol", /pistol/],
  ["lunge", /bulgare|fente/],
  ["bridge", /pont|hip thrust|fessier/],
  ["rope", /corde/],
  ["jump", /saute|burpee|jumping|jack|montees de genoux|mollet/],
  ["wall", /chaise contre|mur/],
  ["squat", /squat|presse|cuisse/],
  ["side", /gainage lateral/],
  ["plank", /gainage|planche|plank|mountain|superman|lombaire/],
  ["legs", /releve|jambes leve|ciseau|hollow|dead bug|v-up/],
  ["crunch", /crunch|sit|abdo|twist/],
  ["run", /course|footing|sprint/],
  ["barbell", /barre|couche|militaire|souleve|developpe|deadlift/],
  ["dumbbell", /haltere|curl|extension|elevation|triceps|biceps/],
];
export function pictoOf(name) {
  const n = norm(name);
  for (const [key, re] of RULES) if (re.test(n)) return key;
  return "generic";
}

// Recherche dans la bibliothèque (sans accents, sur chaque mot).
export function searchLibrary(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return LIBRARY;
  return LIBRARY.filter((it) => words.every((w) => norm(it.name).includes(w) || norm(it.g).includes(w)));
}
