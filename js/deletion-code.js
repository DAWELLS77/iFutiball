// Code anti-erreur / anti-enfant pour tout effacement (Dawells,
// 2026-12-22) : 4 chiffres aléatoires, affichés à l'écran sans indice,
// à recopier pour confirmer. Nouveau code à chaque demande, aucun
// code fixe mémorisable.
export function generateDeletionCode(random) {
  const value = typeof random === "function"
    ? Math.floor(random() * 10000)
    : typeof crypto !== "undefined" && crypto.getRandomValues
      ? crypto.getRandomValues(new Uint32Array(1))[0] % 10000
      : Math.floor(Math.random() * 10000);
  return String(value).padStart(4, "0");
}
export function deletionCodeMatches(expected, entered) {
  return /^\d{4}$/.test(String(expected || "")) &&
    String(entered || "").trim() === String(expected);
}
