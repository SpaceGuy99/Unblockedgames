const STORAGE_KEYS = {
  favorites: "hallpass_favorites_v1",
  recent: "hallpass_recent_v1",
  customGames: "hallpass_custom_games_v1",
};

const state = {
  baseGames: [],
  customGames: readJsonStorage(STORAGE_KEYS.customGames, []),
  favorites: new Set(readJsonStorage(STORAGE_KEYS.favorites, [])),
  recent: readJsonStorage(STORAGE_KEYS.recent, []), // array of game IDs, newest first
  activeCategory: "All",
  search: "",
  sort: "featured",
  activeGameId: null,
  isExpanded: false,
};

const els = {
  navLinks: Array.from(document.querySelectorAll(".nav-link")),
  catalogView: document.getElementById("catalogView"),
  playerView: document.getElementById("playerView"),
  searchInput: document.getElementById("searchInput"),
  randomGameBtn: document.getElementById("randomGameBtn"),
  categoryTabs: document.getElementById("categoryTabs"),
  resultCount: document.getElementById("resultCount"),
  sortSelect: document.getElementById("sortSelect"),
  gamesGrid: document.getElementById("gamesGrid"),
  emptyState: document.getElementById("emptyState"),
  emptyTitle: document.getElementById("emptyTitle"),
  emptyMessage: document.getElementById("emptyMessage"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  jsonPreviewCode: document.getElementById("jsonPreviewCode"),
  copyJsonBtn: document.getElementById("copyJsonBtn"),
  downloadJsonBtn: document.getElementById("downloadJsonBtn"),
  openAddGameBtn: document.getElementById("openAddGameBtn"),
  openAddGameBtn2: document.getElementById("openAddGameBtn2"),
  backToCatalogBtn: document.getElementById("backToCatalogBtn"),
  playerTitle: document.getElementById("playerTitle"),
  playerMeta: document.getElementById("playerMeta"),
  playerFavoriteBtn: document.getElementById("playerFavoriteBtn"),
  playerReloadBtn: document.getElementById("playerReloadBtn"),
  playerFullscreenBtn: document.getElementById("playerFullscreenBtn"),
  playerStage: document.getElementById("playerStage"),
  iframeMount: document.getElementById("iframeMount"),
  stageFallback: document.getElementById("stageFallback"),
  stageRetryBtn: document.getElementById("stageRetryBtn"),
  playerDescription: document.getElementById("playerDescription"),
  playerControls: document.getElementById("playerControls"),
  playerSnippet: document.getElementById("playerSnippet"),
  copySnippetBtn: document.getElementById("copySnippetBtn"),
  customDeleteRow: document.getElementById("customDeleteRow"),
  deleteCustomGameBtn: document.getElementById("deleteCustomGameBtn"),
  moreGamesGrid: document.getElementById("moreGamesGrid"),
  addGameDialog: document.getElementById("addGameDialog"),
  addGameForm: document.getElementById("addGameForm"),
  closeAddGameBtn: document.getElementById("closeAddGameBtn"),
  cancelAddGameBtn: document.getElementById("cancelAddGameBtn"),
  addGameError: document.getElementById("addGameError"),
  toast: document.getElementById("toast"),
};

let toastTimer = null;

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2400);
}

function allGames() {
  return [...state.baseGames, ...state.customGames];
}

function isCustomGame(id) {
  return state.customGames.some((g) => g.id === id);
}

/**
 * Safely extract and validate an iframe URL from either a literal
 * `<iframe src="..."></iframe>` tag or a raw URL string.
 * Blocks javascript:, data:, vbscript:, and unknown schemes.
 */
function parseIframeConfig(rawInput, fallbackTitle = "Game") {
  const input = String(rawInput || "").trim();
  if (!input) return null;

  let src = "";
  let title = fallbackTitle;

  if (input.toLowerCase().includes("<iframe")) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(input, "text/html");
    const iframeEl = doc.querySelector("iframe");
    if (!iframeEl) return null;
    src = (iframeEl.getAttribute("src") || "").trim();
    title = (iframeEl.getAttribute("title") || fallbackTitle).trim() || fallbackTitle;
  } else {
    src = input;
  }

  if (!isSafeEmbedUrl(src)) return null;

  const cleanTag = `<iframe src="${escapeAttr(src)}" title="${escapeAttr(title)}" allowfullscreen></iframe>`;
  return { src, title, iframeTag: cleanTag };
}

function isSafeEmbedUrl(url) {
  if (!url) return false;
  if (url.startsWith("./") || (url.startsWith("/") && !url.startsWith("//"))) {
    return !url.includes("..") && !/[\u0000-\u001f]/.test(url);
  }
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function escapeAttr(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function slugify(str) {
  return (
    String(str)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "custom-game"
  );
}

function heartSvg(filled) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", filled ? "currentColor" : "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS(ns, "path");
  path.setAttribute(
    "d",
    "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
  );
  svg.appendChild(path);
  return svg;
}

function renderCategories() {
  const seen = new Set();
  const dynamicCats = [];
  for (const g of allGames()) {
    if (g.category && !seen.has(g.category)) {
      seen.add(g.category);
      dynamicCats.push(g.category);
    }
  }
  const tabs = ["All", ...dynamicCats, "Favorites", "Recent"];
  els.categoryTabs.innerHTML = "";

  tabs.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.className = `tab-btn${state.activeCategory === cat ? " is-active" : ""}`;
    btn.setAttribute("aria-selected", String(state.activeCategory === cat));
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      state.activeCategory = cat;
      updateNavHighlight();
      renderCatalog();
    });
    els.categoryTabs.appendChild(btn);
  });
}

function updateNavHighlight() {
  els.navLinks.forEach((link) => {
    const target = link.dataset.nav;
    const isActive =
      !state.activeGameId &&
      ((target === "all" && state.activeCategory !== "Favorites" && state.activeCategory !== "Recent") ||
        (target === "favorites" && state.activeCategory === "Favorites") ||
        (target === "recent" && state.activeCategory === "Recent"));
    link.classList.toggle("is-active", isActive);
  });
}

function getFilteredGames() {
  const q = state.search.trim().toLowerCase();
  let list = allGames().slice();

  if (state.activeCategory === "Favorites") {
    list = list.filter((g) => state.favorites.has(g.id));
  } else if (state.activeCategory === "Recent") {
    list = state.recent
      .map((id) => list.find((g) => g.id === id))
      .filter(Boolean);
  } else if (state.activeCategory !== "All") {
    list = list.filter((g) => g.category === state.activeCategory);
  }

  if (q) {
    list = list.filter((g) => {
      const hay = `${g.title} ${g.category} ${g.controls || ""} ${g.description || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }

  if (state.sort === "title") {
    list.sort((a, b) => a.title.localeCompare(b.title));
  } else if (state.sort === "recent" && state.activeCategory !== "Recent") {
    const rank = (id) => {
      const idx = state.recent.indexOf(id);
      return idx === -1 ? 9999 : idx;
    };
    list.sort((a, b) => rank(a.id) - rank(b.id));
  }

  return list;
}

function createGameCard(game) {
  const card = document.createElement("article");
  card.className = "game-card";

  const launchBtn = document.createElement("button");
  launchBtn.type = "button";
  launchBtn.className = "card-launch";
  launchBtn.setAttribute("aria-label", `Play ${game.title}`);
  launchBtn.addEventListener("click", () => openGame(game.id));

  const media = document.createElement("div");
  media.className = "card-media";

  const buildFallback = () => {
    const fb = document.createElement("div");
    fb.className = "card-fallback";
    const t = document.createElement("span");
    t.className = "card-fallback-title";
    t.textContent = game.title;
    const c = document.createElement("span");
    c.className = "card-fallback-cat";
    c.textContent = game.category || "Game";
    fb.append(t, c);
    return fb;
  };

  if (game.thumbnail && isSafeEmbedUrl(game.thumbnail)) {
    const img = document.createElement("img");
    img.src = game.thumbnail;
    img.alt = `${game.title} cover art`;
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => {
      media.replaceChildren(buildFallback());
    });
    media.appendChild(img);
  } else {
    media.appendChild(buildFallback());
  }

  launchBtn.appendChild(media);
  card.appendChild(launchBtn);

  const body = document.createElement("div");
  body.className = "card-body";

  const copy = document.createElement("div");
  copy.className = "card-copy";

  const titleBtn = document.createElement("button");
  titleBtn.type = "button";
  titleBtn.className = "card-launch";
  titleBtn.addEventListener("click", () => openGame(game.id));

  const h3 = document.createElement("h3");
  h3.className = "card-title";
  h3.textContent = game.title;
  titleBtn.appendChild(h3);

  const meta = document.createElement("p");
  meta.className = "card-meta";
  const parts = [game.category || "Game"];
  if (game.players) parts.push(game.players);
  else if (game.controls) parts.push(game.controls);
  if (isCustomGame(game.id)) parts.push("Local");

  parts.forEach((part, idx) => {
    if (idx > 0) {
      const sep = document.createElement("span");
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "·";
      meta.appendChild(sep);
    }
    const span = document.createElement("span");
    span.textContent = part;
    meta.appendChild(span);
  });

  copy.append(titleBtn, meta);

  const favBtn = document.createElement("button");
  favBtn.type = "button";
  favBtn.className = "fav-btn";
  const faved = state.favorites.has(game.id);
  favBtn.setAttribute("aria-pressed", String(faved));
  favBtn.setAttribute(
    "aria-label",
    faved ? `Remove ${game.title} from favorites` : `Add ${game.title} to favorites`
  );
  favBtn.appendChild(heartSvg(faved));
  favBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleFavorite(game.id);
  });

  body.append(copy, favBtn);
  card.appendChild(body);
  return card;
}

function renderCatalog() {
  renderCategories();
  const list = getFilteredGames();
  els.gamesGrid.innerHTML = "";

  els.resultCount.textContent = `${list.length} ${list.length === 1 ? "game" : "games"}`;

  if (list.length === 0) {
    els.gamesGrid.hidden = true;
    els.emptyState.hidden = false;
    if (allGames().length === 0) {
      els.emptyTitle.textContent = "No games added yet";
      els.emptyMessage.textContent =
        "Use the Add Game button or add iframe entries directly to games.json.";
      els.resetFiltersBtn.hidden = true;
    } else if (state.activeCategory === "Favorites" && !state.search) {
      els.emptyTitle.textContent = "No favorite games yet";
      els.emptyMessage.textContent = "Click the heart on any game card to pin it here.";
      els.resetFiltersBtn.hidden = true;
    } else if (state.activeCategory === "Recent" && !state.search) {
      els.emptyTitle.textContent = "No recently played games";
      els.emptyMessage.textContent = "Launch any game to see your recent history here.";
      els.resetFiltersBtn.hidden = true;
    } else {
      els.emptyTitle.textContent = "No matching games";
      els.emptyMessage.textContent = "Try clearing your search or choosing another category.";
      els.resetFiltersBtn.hidden = false;
    }
  } else {
    els.gamesGrid.hidden = false;
    els.emptyState.hidden = true;
    list.forEach((game) => els.gamesGrid.appendChild(createGameCard(game)));
  }

  renderJsonPreview();
}

function exportableJson() {
  const clean = allGames().map((g) => ({
    id: g.id,
    title: g.title,
    category: g.category,
    players: g.players || "Single Player",
    controls: g.controls || "",
    description: g.description || "",
    thumbnail: g.thumbnail || "",
    iframe: g.iframe,
  }));
  return JSON.stringify(clean, null, 2);
}

function renderJsonPreview() {
  els.jsonPreviewCode.textContent = exportableJson();
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) {
    state.favorites.delete(id);
    showToast("Removed from favorites");
  } else {
    state.favorites.add(id);
    showToast("Saved to favorites");
  }
  writeJsonStorage(STORAGE_KEYS.favorites, Array.from(state.favorites));

  if (state.activeGameId === id) {
    const faved = state.favorites.has(id);
    els.playerFavoriteBtn.setAttribute("aria-pressed", String(faved));
    els.playerFavoriteBtn.textContent = faved ? "Favorited" : "Favorite";
  }
  renderCatalog();
  if (state.activeGameId) renderMoreGames(state.activeGameId);
}

function recordRecent(id) {
  state.recent = [id, ...state.recent.filter((item) => item !== id)].slice(0, 12);
  writeJsonStorage(STORAGE_KEYS.recent, state.recent);
}

function mountIframe(game) {
  els.iframeMount.innerHTML = "";
  els.stageFallback.hidden = true;

  const parsed = parseIframeConfig(game.iframe, game.title);
  if (!parsed) {
    els.stageFallback.hidden = false;
    return;
  }

  const iframe = document.createElement("iframe");
  iframe.src = parsed.src;
  iframe.title = parsed.title;
  iframe.setAttribute("allowfullscreen", "");
  iframe.setAttribute("loading", "eager");
  iframe.setAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups"
  );
  iframe.referrerPolicy = "no-referrer";
  iframe.addEventListener("error", () => {
    els.stageFallback.hidden = false;
  });

  els.iframeMount.appendChild(iframe);
}

function renderMoreGames(currentId) {
  const others = allGames()
    .filter((g) => g.id !== currentId)
    .slice(0, 3);
  els.moreGamesGrid.innerHTML = "";
  others.forEach((game) => els.moreGamesGrid.appendChild(createGameCard(game)));
}

function openGame(id, pushHash = true) {
  const game = allGames().find((g) => g.id === id);
  if (!game) {
    closePlayer(pushHash);
    return;
  }

  state.activeGameId = id;
  recordRecent(id);

  els.catalogView.hidden = true;
  els.playerView.hidden = false;
  els.playerTitle.textContent = game.title;
  els.playerMeta.textContent = [game.category, game.players].filter(Boolean).join(" · ");
  els.playerDescription.textContent =
    game.description || "Play directly in your browser inside the embedded frame.";
  els.playerControls.textContent = game.controls || "Mouse or keyboard";
  els.playerSnippet.textContent = game.iframe;

  const faved = state.favorites.has(id);
  els.playerFavoriteBtn.setAttribute("aria-pressed", String(faved));
  els.playerFavoriteBtn.textContent = faved ? "Favorited" : "Favorite";

  els.customDeleteRow.hidden = !isCustomGame(id);

  mountIframe(game);
  renderMoreGames(id);
  updateNavHighlight();

  if (pushHash) {
    window.location.hash = `play/${encodeURIComponent(id)}`;
  }
  window.scrollTo({ top: 0, behavior: "auto" });
}

function closePlayer(pushHash = true) {
  exitExpandedMode();
  state.activeGameId = null;
  els.iframeMount.innerHTML = "";
  els.playerView.hidden = true;
  els.catalogView.hidden = false;
  updateNavHighlight();
  renderCatalog();

  if (pushHash && window.location.hash.startsWith("#play/")) {
    window.location.hash = "home";
  }
}

function exitExpandedMode() {
  state.isExpanded = false;
  els.playerStage.classList.remove("is-expanded");
  els.playerFullscreenBtn.textContent = "Fullscreen";
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement || state.isExpanded) {
    exitExpandedMode();
    return;
  }
  if (els.playerStage.requestFullscreen) {
    els.playerStage.requestFullscreen().catch(() => {
      state.isExpanded = true;
      els.playerStage.classList.add("is-expanded");
      els.playerFullscreenBtn.textContent = "Exit Fullscreen";
    });
  } else {
    state.isExpanded = true;
    els.playerStage.classList.add("is-expanded");
    els.playerFullscreenBtn.textContent = "Exit Fullscreen";
  }
}

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg);
  } catch {
    showToast("Could not copy automatically");
  }
}

function downloadGamesJson() {
  const blob = new Blob([exportableJson()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "games.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Downloaded games.json");
}

function openAddDialog() {
  els.addGameError.hidden = true;
  els.addGameForm.reset();
  if (typeof els.addGameDialog.showModal === "function") {
    els.addGameDialog.showModal();
  } else {
    els.addGameDialog.setAttribute("open", "");
  }
}

function closeAddDialog() {
  if (typeof els.addGameDialog.close === "function") {
    els.addGameDialog.close();
  } else {
    els.addGameDialog.removeAttribute("open");
  }
}

function handleAddGameSubmit(e) {
  e.preventDefault();
  els.addGameError.hidden = true;

  const form = new FormData(els.addGameForm);
  const title = String(form.get("title") || "").trim();
  const category = String(form.get("category") || "Arcade").trim();
  const controls = String(form.get("controls") || "").trim();
  const description = String(form.get("description") || "").trim();
  const rawIframe = String(form.get("iframe") || "").trim();
  const thumbnail = String(form.get("thumbnail") || "").trim();

  if (!title) {
    els.addGameError.textContent = "Please enter a game title.";
    els.addGameError.hidden = false;
    return;
  }

  const parsed = parseIframeConfig(rawIframe, title);
  if (!parsed) {
    els.addGameError.textContent =
      "Enter a valid <iframe src=\"...\"> tag or an http(s) / relative ./games/ URL.";
    els.addGameError.hidden = false;
    return;
  }

  if (thumbnail && !isSafeEmbedUrl(thumbnail)) {
    els.addGameError.textContent = "Thumbnail must be a valid http(s) or relative URL.";
    els.addGameError.hidden = false;
    return;
  }

  const baseId = slugify(title);
  let id = baseId;
  let counter = 2;
  while (allGames().some((g) => g.id === id)) {
    id = `${baseId}-${counter++}`;
  }

  const newGame = {
    id,
    title,
    category,
    players: "Single Player",
    controls: controls || "Mouse or Keyboard",
    description: description || `Play ${title} directly in your browser.`,
    thumbnail,
    iframe: parsed.iframeTag,
  };

  state.customGames.push(newGame);
  writeJsonStorage(STORAGE_KEYS.customGames, state.customGames);

  closeAddDialog();
  renderCatalog();
  showToast(`Added ${title}`);
  openGame(id);
}

function handleDeleteCustomGame() {
  const id = state.activeGameId;
  if (!id || !isCustomGame(id)) return;
  const game = allGames().find((g) => g.id === id);
  state.customGames = state.customGames.filter((g) => g.id !== id);
  state.favorites.delete(id);
  state.recent = state.recent.filter((item) => item !== id);
  writeJsonStorage(STORAGE_KEYS.customGames, state.customGames);
  writeJsonStorage(STORAGE_KEYS.favorites, Array.from(state.favorites));
  writeJsonStorage(STORAGE_KEYS.recent, state.recent);
  closePlayer();
  showToast(`Removed ${game ? game.title : "game"}`);
}

function handleHashRoute() {
  const hash = window.location.hash;
  if (hash.startsWith("#play/")) {
    const id = decodeURIComponent(hash.slice(6));
    openGame(id, false);
  } else if (hash === "#favorites") {
    closePlayer(false);
    state.activeCategory = "Favorites";
    updateNavHighlight();
    renderCatalog();
  } else if (hash === "#recent") {
    closePlayer(false);
    state.activeCategory = "Recent";
    updateNavHighlight();
    renderCatalog();
  } else if (hash === "#json-guide") {
    if (state.activeGameId) closePlayer(false);
    setTimeout(() => {
      const el = document.getElementById("json-guide");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }, 30);
  } else {
    if (state.activeGameId) closePlayer(false);
    else {
      state.activeCategory = "All";
      updateNavHighlight();
      renderCatalog();
    }
  }
}

function wireEvents() {
  els.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderCatalog();
  });

  els.sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderCatalog();
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.search = "";
    state.activeCategory = "All";
    els.searchInput.value = "";
    updateNavHighlight();
    renderCatalog();
  });

  els.randomGameBtn.addEventListener("click", () => {
    const games = allGames();
    if (!games.length) return;
    const pick = games[Math.floor(Math.random() * games.length)];
    openGame(pick.id);
  });

  els.backToCatalogBtn.addEventListener("click", () => closePlayer(true));

  els.playerFavoriteBtn.addEventListener("click", () => {
    if (state.activeGameId) toggleFavorite(state.activeGameId);
  });

  els.playerReloadBtn.addEventListener("click", () => {
    const game = allGames().find((g) => g.id === state.activeGameId);
    if (game) {
      mountIframe(game);
      showToast("Reloaded game");
    }
  });

  els.stageRetryBtn.addEventListener("click", () => {
    const game = allGames().find((g) => g.id === state.activeGameId);
    if (game) mountIframe(game);
  });

  els.playerFullscreenBtn.addEventListener("click", toggleFullscreen);

  els.copyJsonBtn.addEventListener("click", () =>
    copyText(exportableJson(), "Copied games.json")
  );
  els.downloadJsonBtn.addEventListener("click", downloadGamesJson);
  els.copySnippetBtn.addEventListener("click", () => {
    const game = allGames().find((g) => g.id === state.activeGameId);
    if (game) copyText(game.iframe, "Copied iframe snippet");
  });

  els.openAddGameBtn.addEventListener("click", openAddDialog);
  els.openAddGameBtn2.addEventListener("click", openAddDialog);
  els.closeAddGameBtn.addEventListener("click", closeAddDialog);
  els.cancelAddGameBtn.addEventListener("click", closeAddDialog);
  els.addGameForm.addEventListener("submit", handleAddGameSubmit);
  els.deleteCustomGameBtn.addEventListener("click", handleDeleteCustomGame);

  document.getElementById("brandLink").addEventListener("click", () => {
    state.activeCategory = "All";
    state.search = "";
    els.searchInput.value = "";
  });

  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) {
      els.playerFullscreenBtn.textContent = "Fullscreen";
    } else {
      els.playerFullscreenBtn.textContent = "Exit Fullscreen";
    }
  });

  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (e.key === "/" && !typing && !state.activeGameId && !els.addGameDialog.open) {
      e.preventDefault();
      els.searchInput.focus();
    } else if (e.key === "Escape") {
      if (state.isExpanded) {
        exitExpandedMode();
      } else if (els.addGameDialog.open) {
        closeAddDialog();
      }
    }
  });

  window.addEventListener("hashchange", handleHashRoute);
}

async function init() {
  wireEvents();
  try {
    const res = await fetch("./games.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed to load games.json (${res.status})`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error("games.json must contain an array");
    state.baseGames = data;
  } catch (err) {
    els.jsonPreviewCode.textContent = "Could not load ./games.json.";
    showToast("Could not load games.json");
  }
  handleHashRoute();
}

init();
