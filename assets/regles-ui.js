// Onglet Règles : accueil en grosses tuiles, fiche courte (l'essentiel puis le détail), recherche avec synonymes.
// Fonctionne sans connexion : tout est dans regles.js.
(function () {
  const { esc, norm, icon, toast, LOGO } = window.CDC;
  const R = window.CDC_REGLES;
  const byId = Object.fromEntries(R.fiches.map(f => [f.id, f]));
  const view = document.getElementById("view-regles");
  document.getElementById("logo").innerHTML = LOGO;
  document.getElementById("ico-regles").innerHTML = icon("livre");
  document.getElementById("ico-vote").innerHTML = icon("urne");

  // Ordre de l'accueil : les questions les plus fréquentes d'abord.
  const ORDRE = ["voix", "candidature", "vente", "ralliement", "assassinat", "factions", "fees", "argent", "greffe", "evenements", "deroule", "principe"];

  function parisNow() {
    const p = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(new Date()).reduce((a, x) => (a[x.type] = x.value, a), {});
    return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
  }
  // Étape en cours du déroulé, seulement le soir du jeu.
  function etapeEnCours() {
    const n = parisNow();
    if (n.date !== R.date) return null;
    let i = -1;
    R.deroule.forEach(([h], k) => { if (n.hm >= h) i = k; });
    return { i, now: i >= 0 ? R.deroule[i] : null, next: R.deroule[i + 1] || null };
  }

  function deroule() {
    // Pas d'heures affichées : l'ordre fait foi, chaque étape s'ouvre au signal du Gardien.
    return `<ol class="deroule">${R.deroule.map(([, t]) => `<li>${esc(t)}</li>`).join("")}</ol>
      <p class="small muted">Discours : 1 min par candidat s'il y a 10 candidats ou moins, 30 s au-delà.</p>`;
  }

  function bandeau() {
    return "";  // bandeau horaire retiré (pas d'heures affichées)
    const e = etapeEnCours();
    if (!e || !e.now) return "";
    return `<div class="now"><div class="lbl">Maintenant · ${e.now[0]}</div><div class="txt">${esc(e.now[1])}</div>
      ${e.next ? `<div class="next">Ensuite à ${e.next[0]} : ${esc(e.next[1])}</div>` : ""}</div>`;
  }

  function accueil(q) {
    view.innerHTML = `
      <div class="search">${icon("loupe")}<input id="q" type="search" placeholder="Chercher : tuer, acheter, voix…" autocomplete="off" enterkeyhint="search" value="${esc(q || "")}" /></div>
      <div id="home"></div>`;
    const input = document.getElementById("q");
    input.addEventListener("input", () => liste(input.value));
    liste(q || "");
  }

  function liste(q) {
    const home = document.getElementById("home");
    const words = norm(q).split(/\s+/).filter(w => w.length >= 2);
    if (!words.length) {
      home.innerHTML = `${bandeau()}
        <p class="ask">J'ai une question sur…</p>
        <div class="grid">
          <button class="tile vote" data-f="voter">${icon("urne")}Voter</button>
          ${ORDRE.map(id => `<button class="tile" data-f="${id}">${icon(byId[id].icone)}${esc(byId[id].titre)}</button>`).join("")}
        </div>
        <p class="version">${esc(R.version)}</p>`;
      return;
    }
    // Score : titre > mots-clés > texte. Un mot tronqué suffit (« assass » trouve Assassinat).
    const scored = R.fiches.map(f => {
      const t = norm(f.titre), k = norm(f.motsCles), x = norm((f.essentiel + " " + (f.detail || "")).replace(/<[^>]+>/g, " "));
      let s = 0;
      for (const w of words) {
        if (t.includes(w)) s += 10;
        else if (k.split(/\s+/).some(m => m.startsWith(w))) s += 6;
        else if (k.includes(w)) s += 4;
        else if (x.includes(w)) s += 1;
        else { s = -1; break; }
      }
      return { f, s };
    }).filter(r => r.s > 0).sort((a, b) => b.s - a.s);
    home.innerHTML = scored.length
      ? `<ul class="results">${scored.map(({ f }) => `<li><button data-f="${f.id}">${icon(f.icone)}<span><span class="t">${esc(f.titre)}</span><br><span class="e">${f.essentiel.replace(/<[^>]+>/g, "")}</span></span></button></li>`).join("")}</ul>`
      : `<p class="muted center">Aucune règle ne correspond. Essaie un autre mot, ou demande au Gardien des Sceaux.</p>`;
  }

  function fiche(id) {
    const f = byId[id];
    if (!f) return accueil();
    const detail = f.detail === "__DEROULE__" ? deroule() : f.detail;
    view.innerHTML = `
      <div class="backbar">
        <button class="btn-back" data-home>${icon("retour")}Toutes les règles</button>
        <button class="btn-link" data-copy="${f.id}">${icon("lien")}Copier le lien</button>
      </div>
      <article class="fiche">
        <h2>${icon(f.icone)}${esc(f.titre)}</h2>
        <div class="essentiel"><span class="lbl">L'essentiel</span>${f.essentiel}</div>
        <div class="detail">${detail}</div>
        ${f.voirAussi && f.voirAussi.length ? `<div class="voiraussi"><h4>Voir aussi</h4><div class="chips">${f.voirAussi.filter(v => byId[v]).map(v =>
          `<button class="chip" data-f="${v}">${icon(byId[v].icone)}${esc(byId[v].titre)}</button>`).join("")}</div></div>` : ""}
      </article>
      <p class="version">${esc(R.version)}</p>`;
    window.scrollTo(0, 0);
  }

  // Navigation par l'adresse (#regle/vote) : le bouton Retour du téléphone fonctionne, un lien ouvre la bonne fiche.
  function route() {
    const m = location.hash.match(/^#regle\/([\w-]+)/);
    if (m) fiche(m[1]);
    else if (!location.hash.startsWith("#vote")) accueil(sessionStorage.getItem("cdc-q") || "");
  }
  view.addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.f) {
      const q = document.getElementById("q");
      if (q) sessionStorage.setItem("cdc-q", q.value);
      location.hash = "regle/" + b.dataset.f;
    } else if (b.hasAttribute("data-home")) {
      location.hash = "";
    } else if (b.dataset.copy) {
      const url = location.origin + location.pathname + "#regle/" + b.dataset.copy;
      try { await navigator.clipboard.writeText(url); toast("Lien copié"); } catch (err) { toast(url); }
    }
  });
  window.addEventListener("hashchange", () => window.CDC_ROUTE());

  // Bascule entre les deux onglets (le vote s'occupe de sa propre vue).
  window.CDC_ROUTE = function () {
    const vote = location.hash.startsWith("#vote");
    document.getElementById("view-regles").classList.toggle("hidden", vote);
    document.getElementById("view-vote").classList.toggle("hidden", !vote);
    document.getElementById("tab-regles").classList.toggle("on", !vote);
    document.getElementById("tab-vote").classList.toggle("on", vote);
    if (!vote) route();
    if (window.CDC_VOTE) window.CDC_VOTE.onRoute(vote);
  };
  document.getElementById("tab-regles").onclick = () => {
    sessionStorage.removeItem("cdc-q");
    location.hash = "";
    if (!location.hash) window.CDC_ROUTE();
  };
  document.getElementById("tab-vote").onclick = () => { location.hash = "vote"; };
  window.CDC_ROUTE();
  setInterval(() => { if (!location.hash && !document.getElementById("q")?.value) liste(""); }, 60000);
})();
