// Outils partagés : client Supabase (chargé seulement quand il faut), session anonyme, horloge serveur, affichage.
(function () {
  const CFG = window.CDC_CONFIG;
  let sb = null;

  function client() {
    if (sb) return sb;
    if (!window.supabase) throw new Error("Pas de connexion : le vote a besoin d'Internet.");
    sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "cdc-auth" }
    });
    return sb;
  }

  async function ensureSession() {
    const c = client();
    const { data } = await c.auth.getSession();
    if (data.session) return data.session;
    const res = await c.auth.signInAnonymously();
    if (res.error) throw new Error("Connexion au serveur impossible. Réessaie dans un instant.");
    return res.data.session;
  }

  async function rpc(name, args) {
    await ensureSession();
    const { data, error } = await client().rpc(name, args || {});
    if (error) throw new Error(error.message || "Erreur serveur");
    return data;
  }

  // Horloge calée sur le serveur, pas sur le téléphone.
  let offset = 0;
  function syncClock(serverNow) { if (serverNow) offset = new Date(serverNow).getTime() - Date.now(); }
  function now() { return Date.now() + offset; }
  function msUntil(iso) { return iso ? new Date(iso).getTime() - now() : 0; }
  function fmtChrono(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  function fmtTime(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: CFG.TIMEZONE });
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function norm(v) {
    return String(v || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ");
  }

  let toastTimer;
  function toast(msg, kind) {
    let el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg;
    el.className = "show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = ""; }, 4500);
  }

  const POSTES = [
    ["tresorier", "Trésorier"],
    ["commandant", "Commandant des armées"],
    ["ceremonies", "Maître des Cérémonies"]
  ];
  const POSTE_LABEL = Object.fromEntries(POSTES);

  // Icônes au trait (24 × 24), couleur héritée du texte.
  const ICONS = {
    urne: '<path d="M4 11h16v9H4z"/><path d="M8 11V5h8v6"/><path d="M10 8h4"/>',
    sceau: '<circle cx="12" cy="10" r="6"/><path d="M12 7v6M9 10h6"/><path d="M9 15.5L7 21l5-2 5 2-2-5.5"/>',
    couronne: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8z"/>',
    balance: '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0L5 7zM19 7l-3 6a3 3 0 0 0 6 0l-3-6z"/>',
    plume: '<path d="M20 4C11 5 6 11 5 20"/><path d="M20 4c-1 7-6 11-12 12"/><path d="M9 15l-2-2"/>',
    poignee: '<path d="M3 12l4-4 4 2 3-2 7 5"/><path d="M7 8l-4 4 6 6 2-1 2 1 6-5"/><path d="M11 15l2 1M9 13l3 2"/>',
    dague: '<path d="M14 4l6 0 0 6-9 9-3-3 6-6"/><path d="M8 13l3 3M5 16l3 3-2 2-3-3z"/>',
    blason: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6l8-3z"/><path d="M12 3v18M4 10h16"/>',
    etoile: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/><circle cx="12" cy="12" r="2"/>',
    piece: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5"/><path d="M12 9v6"/>',
    sablier: '<path d="M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9s10 4 10 9"/>',
    journal: '<path d="M4 5h13v15H6a2 2 0 0 1-2-2V5z"/><path d="M17 8h3v10a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12h7M7 15h4"/>',
    rose: '<circle cx="12" cy="12" r="9"/><path d="M12 3l2 9-2 9-2-9 2-9zM3 12l9-2 9 2-9 2-9-2z"/>',
    retour: '<path d="M15 5l-7 7 7 7"/>',
    loupe: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
    lien: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    cadenas: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    livre: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5v-15z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>'
  };
  function icon(name, cls) {
    return `<svg class="ico ${cls || ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  }

  // Logo : W dans une rose des vents, bordeaux sur parchemin.
  const LOGO = `<svg class="logo" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="29" fill="#F4F1EA" stroke="#8A2E2E" stroke-width="2.5"/>
    <circle cx="32" cy="32" r="24" fill="none" stroke="#B08D57" stroke-width="1"/>
    <path d="M32 4l4 24-4 4-4-4zM32 60l-4-24 4-4 4 4zM4 32l24-4 4 4-4 4zM60 32l-24 4-4-4 4-4z" fill="#8A2E2E" opacity=".9"/>
    <path d="M18 18l11 10-1 1zM46 46l-11-10 1-1zM46 18l-10 11-1-1zM18 46l10-11 1 1z" fill="#B08D57"/>
    <circle cx="32" cy="32" r="10" fill="#F4F1EA" stroke="#8A2E2E" stroke-width="1.5"/>
    <path d="M25.5 27.5l2.6 9 3.9-7 3.9 7 2.6-9" fill="none" stroke="#2D241E" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;

  window.CDC = { client, ensureSession, rpc, syncClock, now, msUntil, fmtChrono, fmtTime, esc, norm, toast, icon, LOGO, POSTES, POSTE_LABEL };
})();
