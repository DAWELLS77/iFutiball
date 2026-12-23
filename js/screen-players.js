// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { clubBudgetEUR, playerValueEUR, askingPriceEUR, CLUB_HONOURS, LEAGUES, PLAYER_LEAGUE_IDS, addTarget, app, career, closeSheet, clubAnywhere, confirmSheet, clubSubLabel, currentLeagueOfClub, customPortraits, dataCrestHtml, deleteCustomPortrait, ensureBudget, ensurePlayers, ensurePortraitAtlas, esc, findClub, formatEUR, honoursHtml, inMySquad, initialsFromName, isTarget, moneyHtml, openSheet, playersFilter, playersLoadError, playersModule, portraitAtlases, render, safeColor, saveCustomPortrait, setPlayersLoadError, setPlayersModule, setSelectedLeagueId, showToast } from "./app.js";

export function playerAvatarHtml(player, club, leagueId, size) {
  const px = size || 52;
  const custom = customPortraits[player.key];
  if (custom) {
    return `<img class="player-avatar" src="${esc(custom)}" width="${px}" height="${px}" alt="Portrait de ${esc(player.name)}">`;
  }
  const atlas = portraitAtlases.get(leagueId);
  if (player.portrait !== null && player.portrait !== undefined && atlas && atlas.ready && atlas.url) {
    const col = player.portrait % atlas.cols;
    const row = Math.floor(player.portrait / atlas.cols);
    const style = `width:${px}px;height:${px}px;background-image:url(${atlas.url});background-size:${atlas.cols * px}px ${atlas.rows * px}px;background-position:${-col * px}px ${-row * px}px`;
    return `<div class="player-avatar player-portrait" style="${style}" role="img" aria-label="Portrait de ${esc(player.name)}"></div>`;
  }
  // Repli : avatar généré initiales + couleur du club, taille réservée.
  // Si le portrait existe mais que son atlas charge encore, les
  // data-portrait-* permettent de le poser EN PLACE à l'arrivée de
  // l'atlas (patchPortraitsInPlace), sans re-rendre l'écran —
  // correctif clignotement du 2026-12-22.
  const style = `background:linear-gradient(150deg, ${safeColor(club && club.couleur)}, #05070d 170%);width:${px}px;height:${px}px`;
  const waiting = player.portrait !== null && player.portrait !== undefined && leagueId;
  const data = waiting
    ? ` data-portrait-league="${esc(leagueId)}" data-portrait-index="${player.portrait}" data-portrait-size="${px}" data-portrait-name="${esc(player.name)}"`
    : "";
  return `<div class="player-avatar" style="${style}" aria-hidden="true"${data}>${esc(initialsFromName(player.name))}</div>`;
}

export function positionChipsHtml(mod, player) {
  if (!mod.POSITIONS[player.pos]) return ""; // import abîmé : pas de crash
  const main = mod.POSITIONS[player.pos];
  const subs = (player.alt || []).map((i) => mod.POSITIONS[i]).filter(Boolean);
  return `<span class="pos-chip pos-main" title="${esc(main.label)}">${esc(main.code)}</span>` +
    subs.map((s) => `<span class="pos-chip" title="Peut aussi jouer : ${esc(s.label)}">${esc(s.code)}</span>`).join("");
}

export function playerMetaText(player) {
  const parts = [];
  if (player.shirt) parts.push(`n°${player.shirt}`);
  if (player.age) parts.push(`${player.age} ans`);
  if (player.nat) parts.push(player.nat);
  return parts.join(" · ");
}

export function playerRowHtml(mod, entry) {
  const { player, club, league } = entry;
  return `<button type="button" class="player-row" data-player="${esc(player.key)}">
    ${playerAvatarHtml(player, club, league.id, 52)}
    <span class="club-info"><strong>${player.shirt ? `<span class="shirt-no">${player.shirt}</span> ` : ""}${esc(player.name)}</strong>
    <small>${esc(club.nom)} · ${esc(league.nom)}${playerMetaText(player) ? ` · ${esc(playerMetaText(player))}` : ""}</small></span>
    <span class="pos-chips">${positionChipsHtml(mod, player)}</span>
  </button>`;
}

export function bindPlayerRows(mod, entries) {
  const byKey = new Map(entries.map((e) => [e.player.key, e]));
  app.querySelectorAll("[data-player]").forEach((b) =>
    b.addEventListener("click", () => {
      const entry = byKey.get(b.dataset.player);
      if (entry) playerSheet(mod, entry);
    }));
}

export function playerSheet(mod, entry) {
  const { player, club, league } = entry;
  const main = mod.POSITIONS[player.pos] || mod.POSITIONS[5];
  const subs = (player.alt || []).map((i) => mod.POSITIONS[i]).filter(Boolean);
  const hasCustom = Boolean(customPortraits[player.key]);
  openSheet(player.name, `
    <div class="club-head">
      ${playerAvatarHtml(player, club, league.id, 96)}
      <div>
        <strong style="font-size:1.2rem">${player.shirt ? `n°${player.shirt} · ` : ""}${esc(player.name)}</strong>
        <div class="club-meta">${esc(club.nom)}${club.nomReel && club.nomReel !== club.nom ? ` (${esc(club.nomReel)})` : ""}<br>
        ${esc(league.nom)}${league.pays ? ` · ${esc(league.pays)}` : ""} · saison 2026/27</div>
      </div>
      ${dataCrestHtml(club, 56)}
    </div>
    <section class="card" style="margin-top:14px">
      <p style="margin:0"><strong>Poste principal :</strong> ${esc(main.code)} — ${esc(main.label)}</p>
      <p style="margin:8px 0 0"><strong>Sous-postes possibles :</strong> ${
        subs.length ? subs.map((s) => `${esc(s.code)} (${esc(s.label)})`).join(" · ") : "aucun connu"}</p>
      <p style="margin:8px 0 0"><strong>Âge :</strong> ${player.age ? `${player.age} ans` : "non renseigné"}
      · <strong>Dossard :</strong> ${player.shirt ? `n°${player.shirt}` : "non renseigné"}
      · <strong>Nationalité :</strong> ${player.nat ? esc(player.nat) : "non renseignée"}</p>
    </section>
    <section class="card" style="margin-top:14px">
      <p style="margin:0">💰 Valeur estimée : ${moneyHtml(playerValueEUR(player, club, league))}
      · prix demandé par ${esc(club.nom)} : <strong>${esc(formatEUR(askingPriceEUR(player, club, league)))}</strong></p>
      <p class="club-meta" style="margin:6px 0 0">Budget mercato de ${esc(club.nom)} : ${esc(formatEUR(clubBudgetEUR(club, league)))} (estimation selon la force et la division du club).</p>
      ${career && !inMySquad(player.key) ? `<div class="match-actions">
        <button class="btn btn-ghost btn-small" id="p-target" type="button">${isTarget(player.key) ? "🎯 Dans tes cibles" : "🎯 Ajouter aux cibles mercato"}</button>
        <a class="btn btn-ghost btn-small" href="#/mercato">🔁 Aller au mercato</a>
      </div>` : ""}
    </section>
    <div class="match-actions" style="flex-direction:column;align-items:stretch">
      <button class="btn btn-primary" id="p-custom" type="button">📷 ${hasCustom ? "Changer le portrait" : "Mettre un portrait"}</button>
      ${hasCustom ? `<button class="btn btn-ghost" id="p-custom-remove" type="button">↩️ Retirer mon portrait (revenir à celui du jeu)</button>` : ""}
      <button class="btn btn-ghost" id="p-close" type="button">Fermer</button>
    </div>
    <p class="club-meta">Ton portrait reste sur ton téléphone, aucun envoi serveur.
    Il est inclus dans l'export de carrière.</p>`);
  document.getElementById("p-close").addEventListener("click", closeSheet);
  const targetBtn = document.getElementById("p-target");
  if (targetBtn) targetBtn.addEventListener("click", async () => {
    ensureBudget();
    await addTarget(entry);
    closeSheet();
  });
  document.getElementById("p-custom").addEventListener("click", () => pickCustomPortrait(mod, entry));
  const remove = document.getElementById("p-custom-remove");
  if (remove) remove.addEventListener("click", () => confirmSheet(
    "Retirer ce portrait personnalisé ?",
    `Le portrait que tu as mis pour ${player.name} sera effacé de cet appareil et remplacé par celui du jeu.`,
    async () => {
      delete customPortraits[player.key];
      await deleteCustomPortrait(player.key);
      closeSheet();
      showToast("Portrait personnalisé retiré ↩️");
      playerSheet(mod, entry);
      render();
    }, "Oui, retirer le portrait"));
}

export function pickCustomPortrait(mod, entry) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const dataUrl = await processPortraitImage(file);
      customPortraits[entry.player.key] = dataUrl;
      const ok = await saveCustomPortrait(entry.player.key, dataUrl);
      showToast(ok ? `Portrait de ${entry.player.name} enregistré 📷` : "Portrait gardé pour cette session (stockage plein ?)");
      playerSheet(mod, entry);
      render();
    } catch (_) {
      showToast("Image illisible, essaie une autre photo");
    }
  });
  input.click();
}

// Recadrage carré centré + redimensionnement 256 px, compression WebP/JPEG.
export async function processPortraitImage(file) {
  // Garde-fou mémoire A15 : une photo de 50 Mo décodée en pleine
  // résolution peut tuer l'onglet. On refuse l'absurde et on demande
  // au décodeur une version réduite quand il sait le faire.
  if (file && file.size > 30 * 1024 * 1024) throw new Error("image trop grosse");
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file,
      { resizeWidth: 1024, resizeQuality: "high" });
  } catch (_) {
    bitmap = await createImageBitmap(file).catch(() => null);
  }
  let source = bitmap;
  let objectUrl = null;
  if (!source) {
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      objectUrl = URL.createObjectURL(file);
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = objectUrl;
    });
  }
  try {
    const w = source.width, h = source.height;
    if (!w || !h) throw new Error("image illisible");
    const side = Math.min(w, h);
    const sx = Math.round((w - side) / 2);
    const sy = Math.round((h - side * 0.92) / 2); // léger biais vers le haut (visage)
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(source, sx, Math.max(0, sy), side, side, 0, 0, 256, 256);
    const webp = canvas.toDataURL("image/webp", 0.85);
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    if (bitmap && bitmap.close) bitmap.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export function playersLoadingHtml(title) {
  return `<h1>${esc(title || "👟 Joueurs")}</h1>
    <section class="card empty">${playersLoadError
      ? `La base joueurs n'a pas pu se charger. Vérifie ta connexion puis réessaie.<br>
         <button class="btn btn-primary btn-small" id="players-retry" type="button" style="margin-top:10px">🔄 Réessayer</button>`
      : "⏳ Chargement de la base joueurs…"}</section>`;
}
export function bindPlayersRetry() {
  const b = document.getElementById("players-retry");
  if (b) b.addEventListener("click", () => {
    setPlayersLoadError(false); setPlayersModule(null); render();
  });
}

export function viewPlayers() {
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml();
    bindPlayersRetry();
    ensurePlayers().then(() => { if (location.hash.startsWith("#/joueurs")) render(); });
    return;
  }
  const mod = playersModule;
  const europeLeagues = LEAGUES.filter((l) => PLAYER_LEAGUE_IDS.includes(l.id));
  const f = playersFilter;
  app.innerHTML = `
    <header class="screen-head"><p class="eyebrow">Équipe</p>
    <h1>👟 Joueurs</h1>
    <p class="muted">${mod.PLAYERS_TOTAL.toLocaleString("fr-FR")} joueurs, saison 2026/27.</p></header>
    <details class="fold"><summary>Sources — Voir plus</summary><div class="fold-body">
    <p class="club-meta">Poste principal, sous-postes possibles, âge et dossard. Appuie sur un joueur pour sa fiche et pour lui mettre ton propre portrait.</p>
    <p class="club-meta">Effectifs : dataset EA FC 27 (snapshot sept. 2026) · dossards : PesLig (clubs allemands : Wikipédia) · portraits : FUTBIN · jeu fan gratuit, non affilié à Konami ni à EA.</p>
    </div></details>
    <div class="field">
      <label for="players-q">Rechercher un joueur</label>
      <input id="players-q" type="search" value="${esc(f.q)}" placeholder="Ex. Mbappé, Haaland, Bellingham…" autocomplete="off">
    </div>
    <div class="players-filters">
      <div class="field"><label for="players-pos">Poste</label>
        <select id="players-pos">
          <option value="">Tous les postes</option>
          ${mod.POSITIONS.map((p, i) => `<option value="${i}"${String(i) === f.pos ? " selected" : ""}>${esc(p.code)} — ${esc(p.label)}</option>`).join("")}
        </select></div>
      <div class="field"><label for="players-league">Ligue</label>
        <select id="players-league">
          <option value="">Toutes (Europe)</option>
          ${europeLeagues.map((l) => `<option value="${l.id}"${l.id === f.leagueId ? " selected" : ""}>${esc(l.nom)}${l.division === 2 ? " · D2" : ""}</option>`).join("")}
        </select></div>
      <div class="field"><label for="players-club">Club</label>
        <select id="players-club"><option value="">Tous les clubs</option></select></div>
    </div>
    <div id="players-results"></div>`;
  const resultsEl = document.getElementById("players-results");
  const clubSelect = document.getElementById("players-club");
  const fillClubs = () => {
    const league = europeLeagues.find((l) => l.id === f.leagueId);
    clubSelect.innerHTML = `<option value="">Tous les clubs</option>` +
      (league ? league.clubs.map((c) =>
        `<option value="${c.id}"${c.id === f.clubId ? " selected" : ""}>${esc(c.nom)}</option>`).join("") : "");
    clubSelect.disabled = !league;
  };
  const renderList = () => {
    const { total, entries } = mod.searchPlayers({
      query: f.q, position: f.pos === "" ? null : Number(f.pos),
      leagueId: f.leagueId || null, clubId: f.clubId || null, limit: 50,
    });
    resultsEl.innerHTML = entries.length
      ? `<p class="club-meta">${total.toLocaleString("fr-FR")} joueur${total > 1 ? "s" : ""}${
          total > entries.length ? ` · ${entries.length} affichés, précise ta recherche` : ""}</p>
         <section class="card club-list">${entries.map((e) => playerRowHtml(mod, e)).join("")}</section>`
      : `<section class="card empty">Aucun joueur trouvé avec ces filtres.</section>`;
    bindPlayerRows(mod, entries);
    // Portraits : charge les atlas des ligues présentes dans les
    // résultats. À l'arrivée, les avatars sont patchés en place,
    // sans reconstruire la liste (correctif clignotement).
  // v37 : portraits chargés quand ils approchent de l'écran (observateur app.js).
  };
  fillClubs();
  renderList();
  let playersDebounce = null;
  document.getElementById("players-q").addEventListener("input", (e) => {
    f.q = e.target.value;
    clearTimeout(playersDebounce);
    playersDebounce = setTimeout(renderList, 220);
  });
  document.getElementById("players-pos").addEventListener("change", (e) => {
    f.pos = e.target.value; renderList();
  });
  document.getElementById("players-league").addEventListener("change", (e) => {
    f.leagueId = e.target.value; f.clubId = ""; fillClubs(); renderList();
  });
  clubSelect.addEventListener("change", (e) => {
    f.clubId = e.target.value; renderList();
  });
}

export function viewSquad(param) {
  const [leagueId, clubId] = String(param || "").split(":");
  // Étape 9 : club promu/relégué, sa ligue actuelle diffère de la base.
  const found = clubId ? (clubAnywhere(clubId) || findClub(leagueId, clubId)) : null;
  if (!found) {
    showToast("Club introuvable, retour aux ligues");
    location.hash = "#/ligues"; return;
  }
  const club = found.club;
  const league = currentLeagueOfClub(clubId) || found.league;
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml("👟 Effectif");
    bindPlayersRetry();
    ensurePlayers().then(() => { if (location.hash.startsWith("#/effectif")) render(); });
    return;
  }
  const mod = playersModule;
  const squad = mod.squadOf(club.id);
  const lines = ["Gardiens", "Défense", "Milieu", "Attaque"];
  app.innerHTML = `
    <button class="btn btn-ghost btn-small" id="squad-back" type="button">← ${esc(league.nom)}</button>
    <div class="club-head" style="margin-top:12px">
      ${dataCrestHtml(club, 64)}
      <div><h1 style="margin:0">${esc(club.nom)}</h1>
      <div class="club-meta">${esc(clubSubLabel(league, club))}<br>
      Effectif 2026/27 · ${squad.length} joueurs · poste, sous-postes, âge, dossard<br>
      Budget mercato estimé : ${esc(formatEUR(clubBudgetEUR(club, league)))}</div></div>
    </div>
    ${(() => { const honours = honoursHtml(league, club, 40);
      return honours ? `<section class="card"><h2 style="margin-top:0">🏆 Palmarès${CLUB_HONOURS[club.id] ? ` de ${esc(CLUB_HONOURS[club.id].name || club.nom)}` : ""}</h2>${honours}<p class="club-meta">Championnat, coupe nationale, LDC, Europa et Conférence League. Les trophées gagnés pendant ta carrière s'ajoutent au palmarès réel.</p></section>` : ""; })()}
    ${squad.length ? lines.map((line) => {
      const players = squad.filter((pl) => (mod.POSITIONS[pl.pos] || {}).line === line);
      if (!players.length) return "";
      return `<h2 class="division-title">${line} <small>(${players.length})</small></h2>
        <section class="card club-list">${players.map((player) =>
          playerRowHtml(mod, { player, club, league })).join("")}</section>`;
    }).join("") : `<section class="card empty">Effectif pas encore disponible pour ce club.</section>`}
    <p class="lead"><small>Appuie sur un joueur pour sa fiche et pour lui mettre ton propre portrait 📷</small></p>`;
  document.getElementById("squad-back").addEventListener("click", () => {
    setSelectedLeagueId(league.id);
    location.hash = "#/ligues";
  });
  bindPlayerRows(mod, squad.map((player) => ({ player, club, league })));
}

/* ---------- Mercato (étape 7) : écran, négociation, effectif ---------- */
