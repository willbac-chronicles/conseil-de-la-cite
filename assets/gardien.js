// Écran du Gardien des Sceaux (ordinateur) : registre des biens, joueurs, candidats, vote, préparation, journal.
(function () {
  const { who, rpc, syncClock, msUntil, fmtChrono, fmtTime, esc, norm, toast, LOGO, POSTES, POSTE_LABEL } = window.CDC;
  const main = document.getElementById("g-main");
  const statusEl = document.getElementById("g-status");
  document.getElementById("logo").innerHTML = LOGO;

  let D = null;            // vue d'ensemble
  let tab = localStorage.getItem("cdc-g-tab") || "joueurs";
  let lastJson = "";
  let pollTimer = null, tickTimer = null;
  const filters = { joueurs: "", biens: "", biensOwner: "" };
  const KINDS = { mineur: "Mineur", notable: "Notable", majeur: "Majeur" };

  const ch = id => D.characters.find(c => c.id === id);
  const chName = id => who(ch(id));
  const charOptions = (sel, empty) => `<option value="">${esc(empty || "—")}</option>` +
    D.characters.map(c => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(who(c))}${c.desargente ? " (désargenté)" : ""}</option>`).join("");
  const posteOptions = (sel, empty) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : "") +
    POSTES.map(([k, l]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(l)}</option>`).join("");

  // ---------- Minuteur de partie (Gardien seulement) ----------
  // Repères en minutes depuis le lancement réel de la partie : rien en heures fixes.
  const PROGRAMME = [
    [0, "Ouverture du Conseil et règles"],
    [10, "Jeu libre"],
    [30, "Whistleling n° 1"],
    [75, "Whistleling n° 2 et ouverture du greffe"],
    [85, "Concours d'éloquence"],
    [95, "Clôture des candidatures et du greffe, fin des assassinats, puis discours"],
    [110, "Vote"],
    [120, "Fin du jeu"]
  ];
  let progOuvert = false;  // programme déplié ou non
  const fmtDuree = ms => {
    const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
    return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(s).padStart(2, "0")}`;
  };
  const fmtRepere = min => min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min} min`;
  function renderTimer() {
    const el = document.getElementById("g-timer");
    if (!el || !D) return;
    const g = D.game;
    if (!g.started || !g.started_at) {
      el.innerHTML = `<div class="g-timer off"><span class="lbl">Minuteur</span> Il démarre au bouton « Lancer la partie ».</div>`;
      return;
    }
    const debut = new Date(g.started_at).getTime();
    const fin = g.ended_at ? new Date(g.ended_at).getTime() : null;
    const ecoule = fin ? fin - debut : -msUntil(g.started_at);
    const min = ecoule / 60000;
    let i = 0;
    PROGRAMME.forEach(([m], k) => { if (min >= m) i = k; });
    const next = PROGRAMME[i + 1];
    const dansNext = next ? next[0] * 60000 - ecoule : 0;
    const depasse = ecoule - PROGRAMME[PROGRAMME.length - 1][0] * 60000;
    const total = PROGRAMME[PROGRAMME.length - 1][0] * 60000;
    el.innerHTML = `<div class="g-timer ${fin ? "fige" : ""}">
      <div class="ligne">
        <span class="glob"><span class="lbl">${fin ? "Partie terminée" : "Temps de partie"}</span><b>${fmtDuree(ecoule)}</b><span class="sur">/ ${fmtDuree(total)}</span></span>
        <span><span class="lbl">En cours</span>${esc(PROGRAMME[i][1])}</span>
        ${fin ? "" : next ? `<span><span class="lbl">Ensuite</span>${esc(next[1])} dans <b class="${dansNext < 120000 ? "proche" : ""}">${fmtDuree(dansNext)}</b></span>`
          : `<span><span class="lbl">Dépassement</span><b class="${depasse > 0 ? "proche" : ""}">+${fmtDuree(depasse)}</b></span>`}
        <button type="button" class="prog-btn" aria-expanded="${progOuvert}">Programme ${progOuvert ? "▴" : "▾"}</button>
      </div>
      ${progOuvert ? `<ol class="prog">${PROGRAMME.map(([m, t], k) => `<li class="${k === i ? "on" : ""}"><b>${fmtRepere(m)}</b> ${esc(t)}</li>`).join("")}</ol>` : ""}
    </div>`;
    el.querySelector(".prog-btn").onclick = () => { progOuvert = !progOuvert; renderTimer(); };
  }
  setInterval(renderTimer, 1000);

  // ---------- Connexion du Gardien ----------
  async function boot() {
    try {
      D = sortD(await rpc("cdc_org_overview"));
      syncClock(D.server_now);
      lastJson = JSON.stringify(D);
      render();
      poll();
    } catch (e) {
      if (/Gardien/.test(e.message)) return loginScreen();
      main.innerHTML = `<div class="warn"><b>Serveur injoignable.</b> ${esc(e.message)}</div><button class="btn" onclick="location.reload()">Réessayer</button>`;
    }
  }
  function loginScreen() {
    main.innerHTML = `<div class="card" style="max-width:420px"><h2>Accès du Gardien</h2>
      <p class="muted">Code du Gardien (donné à l'installation de la base).</p>
      <input class="field" id="code" autocomplete="off" style="text-transform:uppercase" />
      <button class="btn full" id="go" style="margin-top:10px">Entrer</button></div>`;
    const go = async () => {
      try { await rpc("cdc_claim_organizer", { p_code: document.getElementById("code").value }); boot(); }
      catch (e) { toast(e.message, "red"); }
    };
    document.getElementById("go").onclick = go;
    document.getElementById("code").onkeydown = e => { if (e.key === "Enter") go(); };
  }

  async function reload() {
    try {
      const d = await rpc("cdc_org_overview");
      syncClock(d.server_now);
      const j = JSON.stringify({ ...d, server_now: 0 });
      D = sortD(d);
      // Pas de redessin pendant une saisie, sauf si les données ont changé et que rien n'a le focus.
      const busy = document.activeElement && main.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
      if (j !== lastJson && !busy && !document.querySelector(".modal")) { lastJson = j; render(); }
      else renderStatus();
    } catch (e) { statusEl.innerHTML = `<span class="pill red">Hors ligne</span>`; }
  }
  function poll() {
    clearTimeout(pollTimer);
    const fast = tab === "vote" || (D && D.game.vote_status === "ouvert");
    pollTimer = setTimeout(async () => { await reload(); poll(); }, fast ? 2500 : 8000);
  }
  async function act(fn, args, okMsg) {
    try {
      const r = await rpc(fn, args);
      if (okMsg) toast(okMsg, "green");
      lastJson = "";
      await reload();
      return r;
    } catch (e) { toast(e.message, "red"); throw e; }
  }

  // ---------- Rendu ----------
  function renderStatus() {
    const g = D.game;
    const conn = D.characters.filter(c => c.claimed).length;
    statusEl.innerHTML = `
      <span class="pill ${g.login_open ? "on" : ""}">Connexion ${g.login_open ? "ouverte" : "fermée"}</span>
      <span class="pill">${conn} / ${D.characters.length} connectés</span>
      <span class="pill ${g.ended ? "" : g.started ? "on" : ""}">Partie ${g.ended ? "terminée" : g.started ? "lancée" : "en attente"}</span>
      <span class="pill ${g.vote_status === "ouvert" ? "red" : ""}">Vote ${{ ferme: "pas ouvert", ouvert: "en cours", clos: "clos" }[g.vote_status]}</span>`;
  }

  const TABS = [["joueurs", "Joueurs"], ["biens", "Biens"], ["candidats", "Candidats"], ["vote", "Vote"], ["preparation", "Préparation"], ["journal", "Journal"]];
  function render() {
    renderStatus();
    const scrollY = window.scrollY;
    main.innerHTML = `<div class="g-tabs">${TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${l}</button>`).join("")}</div><div id="pane"></div>`;
    main.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => {
      tab = b.dataset.tab; localStorage.setItem("cdc-g-tab", tab); render(); poll();
    });
    const pane = document.getElementById("pane");
    ({ joueurs: paneJoueurs, biens: paneBiens, candidats: paneCandidats, vote: paneVote, preparation: panePrep, journal: paneJournal }[tab] || paneJoueurs)(pane);
    window.scrollTo(0, scrollY);
  }

  // Tout en ordre alphabétique (personnages, biens, candidats) pour s'y retrouver.
  function sortD(d) {
    const az = (a, b) => String(a || "").localeCompare(String(b || ""), "fr", { sensitivity: "base" });
    d.characters.sort((a, b) => az(a.name, b.name));
    d.goods.sort((a, b) => az(a.name, b.name));
    const nm = Object.fromEntries(d.characters.map(c => [c.id, c.name]));
    d.candidates.sort((a, b) => az(nm[a.character_id], nm[b.character_id]));
    return d;
  }

  // ---------- Joueurs ----------
  function paneJoueurs(pane) {
    const q = norm(filters.joueurs);
    const rows = D.characters.filter(c => !q || norm(c.name + " " + (c.persona || "")).includes(q));
    const voteOpen = D.game.vote_status === "ouvert";
    const g = D.game;
    pane.innerHTML = `<div class="g-bar commandes">
        <button class="btn ${g.login_open ? "ghost" : ""}" id="c-login">${g.login_open ? "Fermer la connexion" : "1. Autoriser la connexion"}</button>
        <button class="btn ${g.started ? "ghost" : ""}" id="c-start" ${g.ended ? "disabled" : ""}>${g.started ? "Remettre en attente" : "2. Lancer la partie"}</button>
        <button class="btn ${g.ended ? "ghost" : ""}" id="c-end" ${voteOpen ? "disabled" : ""}>${g.ended ? "Rouvrir la partie" : "3. Terminer la partie"}</button>
        <button class="btn ghost danger" id="c-reset" ${voteOpen ? "disabled" : ""}>Remise à zéro</button>
      </div>
      <div class="g-bar"><input id="f-j" placeholder="Filtrer les personnages" value="${esc(filters.joueurs)}" />
      ${voteOpen ? `<span class="warn small" style="margin:0">Vote en cours : désargenté, Charme et ralliements sont figés.</span>` : ""}</div>
      <table class="tab"><tr><th>Rang</th><th>Personnage</th><th>Nom (joueur)</th><th>Connexion</th><th>Voix</th><th>Biens</th><th>Candidat</th><th>Ralliement (rallié par)</th><th>Charme</th><th>Désargenté</th><th>Code</th></tr>
      ${rows.map(c => {
        const r = c.rallie_par;
        return `<tr class="${c.desargente ? "dead" : ""}" data-id="${c.id}">
          <td>${c.rank ?? ""}</td><td><b>${esc(c.name)}</b></td>
          <td class="keep"><input data-persona value="${esc(c.persona || "")}" maxlength="40" placeholder="—" style="max-width:150px" /></td>
          <td class="keep">${c.locked ? `<span class="tie">bloqué</span>` : c.test ? `<span class="tag-test">test</span>` : c.claimed ? `✓ ${c.devices > 1 ? `(${c.devices} appareils)` : ""}` : `<span class="muted">pas encore</span>`}</td>
          <td class="num">${c.voix}</td><td class="num">${c.goods}</td>
          <td class="keep"><select data-cand ${voteOpen || c.desargente ? "disabled" : ""}>${posteOptions(c.candidat, "—")}</select></td>
          <td class="keep">${r ? `${esc(chName(r.payeur_id))} · ${esc(POSTE_LABEL[r.poste])} <button class="btn sm ghost" data-unrally ${voteOpen ? "disabled" : ""}>Retirer</button>`
                    : `<button class="btn sm ghost" data-rally ${voteOpen ? "disabled" : ""}>Rallier…</button>`}</td>
          <td class="keep"><select data-charme ${voteOpen ? "disabled" : ""}>${posteOptions(c.charme_poste, "—")}</select></td>
          <td class="keep"><input type="checkbox" data-dead ${c.desargente ? "checked" : ""} ${voteOpen ? "disabled" : ""}/></td>
          <td class="keep">${c.claimed || c.locked ? `<button class="btn sm ghost" data-reset>Réinitialiser</button>` : ""}</td></tr>`;
      }).join("")}</table>
      ${!D.characters.length ? `<p class="muted">Aucun personnage : importe la préparation (onglet Préparation).</p>` : ""}`;
    const f = document.getElementById("f-j");
    f.oninput = () => { filters.joueurs = f.value; const pos = f.selectionStart; paneJoueurs(pane); const n = document.getElementById("f-j"); n.focus(); n.setSelectionRange(pos, pos); };
    document.getElementById("c-login").onclick = () => {
      const open = !g.login_open;
      if (!open && !confirm("Fermer la connexion ? Les joueurs déjà connectés le restent ; les autres ne pourront plus créer leur code.")) return;
      act("cdc_org_set_login_open", { p_open: open }, open ? "Connexion ouverte" : "Connexion fermée");
    };
    document.getElementById("c-start").onclick = () => {
      const on = !g.started;
      if (!confirm(on ? "Lancer la partie ? Les joueurs connectés quittent l'écran d'attente et le minuteur démarre." : "Remettre les joueurs sur l'écran d'attente ? Le minuteur sera remis à zéro.")) return;
      act("cdc_org_set_started", { p_started: on }, on ? "Partie lancée" : "Retour à l'écran d'attente");
    };
    document.getElementById("c-end").onclick = () => {
      const on = !g.ended;
      if (!confirm(on ? "Terminer la partie ? Tous les téléphones affichent « La séance est levée »." : "Rouvrir la partie ?")) return;
      act("cdc_org_set_ended", { p_ended: on }, on ? "Partie terminée" : "Partie rouverte");
    };
    document.getElementById("c-reset").onclick = () => {
      if (!confirm("Remise à zéro : codes, noms, téléphones des joueurs, candidatures, ralliements, Charme, désargentés, votes et journal sont effacés. Les biens reviennent à leur détenteur de départ. Les personnages et les biens restent. Continuer ?")) return;
      if (prompt("Pour confirmer, tape ZERO") !== "ZERO") return toast("Remise à zéro annulée", "red");
      act("cdc_org_reset_game", {}, "Partie remise à zéro");
    };
    pane.querySelectorAll("tr[data-id]").forEach(tr => {
      const id = tr.dataset.id, c = ch(id);
      const q = s => tr.querySelector(s);
      if (q("[data-charme]")) q("[data-charme]").onchange = e => act("cdc_org_set_charme", { p_id: id, p_poste: e.target.value || null }, "Charme enregistré");
      if (q("[data-persona]")) q("[data-persona]").onchange = e =>
        act("cdc_org_set_persona", { p_id: id, p_persona: e.target.value.trim() || null }, e.target.value.trim() ? "Nom enregistré" : "Nom effacé");
      if (q("[data-cand]")) q("[data-cand]").onchange = e => {
        const p = e.target.value || null;
        const ok = p ? confirm(`${c.name} candidat·e : ${POSTE_LABEL[p]}. La caution de 5 po est-elle payée ?`)
                     : confirm(`Retirer la candidature de ${c.name} ? (la caution n'est pas remboursée)`);
        if (!ok) { e.target.value = c.candidat || ""; return; }
        act("cdc_org_set_candidate", { p_id: id, p_poste: p }, p ? `${c.name} candidat : ${POSTE_LABEL[p]}` : "Candidature retirée");
      };
      if (q("[data-dead]")) q("[data-dead]").onchange = e => {
        if (e.target.checked && !confirm(`${c.name} est désargenté·e : plus de vote ni de candidature. Confirmer ?`)) { e.target.checked = false; return; }
        act("cdc_org_set_desargente", { p_id: id, p_value: e.target.checked }, "Enregistré");
      };
      if (q("[data-reset]")) q("[data-reset]").onclick = () => {
        if (confirm(`Réinitialiser le code de ${c.name} ? Le joueur se reconnectera et choisira un nouveau code.`))
          act("cdc_org_reset_pin", { p_id: id }, "Code réinitialisé");
      };
      if (q("[data-unrally]")) q("[data-unrally]").onclick = () => {
        if (confirm(`Retirer le contrat de ralliement de ${c.name} ?`)) act("cdc_org_set_ralliement", { p_rallie: id, p_payeur: null, p_poste: null }, "Ralliement retiré");
      };
      if (q("[data-rally]")) q("[data-rally]").onclick = () => rallyModal(c);
    });
  }

  function modal(html, onOk, okLabel) {
    const m = document.createElement("div");
    m.className = "modal g-modal";
    m.innerHTML = `<div class="box">${html}<div class="row"><button class="btn ghost" data-no>Annuler</button><button class="btn" data-ok>${okLabel || "Enregistrer"}</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("[data-no]").onclick = () => m.remove();
    m.querySelector("[data-ok]").onclick = async () => {
      try { if (await onOk(m) !== false) { m.remove(); lastJson = ""; reload(); } } catch (e) { /* toast déjà affiché */ }
    };
    return m;
  }
  function rallyModal(c) {
    modal(`<h2>Contrat de ralliement</h2><p>Rallié : <b>${esc(c.name)}</b></p>
      <label>Payeur (vote à sa place pour le poste)<select class="field" id="r-p">${charOptions("", "Choisir…")}</select></label>
      <label style="display:block;margin-top:8px">Poste du vote délégué<select class="field" id="r-poste">${posteOptions("", "Choisir…")}</select></label>`,
    async m => {
      const p = m.querySelector("#r-p").value, poste = m.querySelector("#r-poste").value;
      if (!p || !poste) { toast("Choisis le payeur et le poste.", "red"); return false; }
      await act("cdc_org_set_ralliement", { p_rallie: c.id, p_payeur: p, p_poste: poste }, "Ralliement enregistré");
    });
  }

  // ---------- Biens ----------
  function paneBiens(pane) {
    const q = norm(filters.biens);
    const rows = D.goods.filter(g => (!q || norm(g.name).includes(q)) &&
      (!filters.biensOwner || (filters.biensOwner === "banque" ? !g.owner_id : g.owner_id === filters.biensOwner)));
    pane.innerHTML = `<div class="g-bar"><input id="f-b" placeholder="Filtrer les biens" value="${esc(filters.biens)}" />
      <select id="f-o"><option value="">Tous les détenteurs</option><option value="banque" ${filters.biensOwner === "banque" ? "selected" : ""}>Sans détenteur (banque)</option>
      ${D.characters.map(c => `<option value="${c.id}" ${filters.biensOwner === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
      <span class="muted small">${D.goods.length} biens. Changer le détenteur met les voix à jour aussitôt.</span></div>
      <table class="tab"><tr><th>Bien</th><th>Type</th><th>Influence</th><th>Valeur</th><th>Détenteur</th></tr>
      ${rows.map(g => `<tr data-id="${g.id}"><td><b>${esc(g.name)}</b></td><td>${KINDS[g.kind]}</td><td class="num">+${g.influence}</td>
        <td class="num">${g.value_po != null ? g.value_po + " po" : ""}</td>
        <td><select data-owner>${charOptions(g.owner_id, "Banque / personne")}</select></td></tr>`).join("")}</table>`;
    const f = document.getElementById("f-b");
    f.oninput = () => { filters.biens = f.value; const pos = f.selectionStart; paneBiens(pane); const n = document.getElementById("f-b"); n.focus(); n.setSelectionRange(pos, pos); };
    document.getElementById("f-o").onchange = e => { filters.biensOwner = e.target.value; paneBiens(pane); };
    pane.querySelectorAll("tr[data-id]").forEach(tr => {
      tr.querySelector("[data-owner]").onchange = e => {
        const g = D.goods.find(x => x.id === tr.dataset.id);
        act("cdc_org_set_owner", { p_good: g.id, p_owner: e.target.value || null }, `${g.name} → ${e.target.value ? chName(e.target.value) : "banque"}`);
        e.target.blur();
      };
    });
  }

  // ---------- Candidats ----------
  function paneCandidats(pane) {
    const voteOpen = D.game.vote_status === "ouvert";
    const libres = D.characters.filter(c => !c.candidat && !c.desargente);
    pane.innerHTML = `<div class="card"><h3>Inscrire un candidat</h3>
      <div class="g-bar"><select id="k-c"><option value="">Personnage…</option>${libres.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
      <select id="k-p">${posteOptions("", "Poste…")}</select>
      <label><input type="checkbox" id="k-paid" /> Caution de 5 po payée</label>
      <button class="btn sm" id="k-add" ${voteOpen ? "disabled" : ""}>Inscrire</button></div>
      <p class="small muted">Un seul poste par candidat. Clôture à 21:05. Un candidat désargenté disparaît du vote.</p></div>
      <div class="cols3">${POSTES.map(([k, l]) => {
        const list = D.candidates.filter(x => x.poste === k);
        return `<div class="card"><h3>${esc(l)} <span class="muted small">(${list.length})</span></h3>
          ${list.length ? list.map(x => { const c = ch(x.character_id); return `<div class="g-bar" style="justify-content:space-between;margin:0 0 6px">
            <span class="${c.desargente ? "tie" : ""}">${esc(c.name)}${c.desargente ? " (désargenté)" : ""}</span>
            <button class="btn sm ghost" data-del="${x.character_id}" ${voteOpen ? "disabled" : ""}>Retirer</button></div>`; }).join("")
          : `<p class="muted small">Aucun candidat.</p>`}</div>`;
      }).join("")}</div>`;
    document.getElementById("k-add").onclick = () => {
      const c = document.getElementById("k-c").value, p = document.getElementById("k-p").value;
      if (!c || !p) return toast("Choisis le personnage et le poste.", "red");
      if (!document.getElementById("k-paid").checked) return toast("Coche « Caution payée » une fois les 5 po reçues.", "red");
      act("cdc_org_set_candidate", { p_id: c, p_poste: p }, `${chName(c)} candidat : ${POSTE_LABEL[p]}`);
    };
    pane.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
      if (confirm(`Retirer la candidature de ${chName(b.dataset.del)} ? (la caution n'est pas remboursée)`))
        act("cdc_org_set_candidate", { p_id: b.dataset.del, p_poste: null }, "Candidature retirée");
    });
  }

  // ---------- Vote ----------
  function results() {
    const rights = Object.fromEntries(D.vote.rights_detail.map(r => [r.id, r]));
    const per = {};
    POSTES.forEach(([k]) => { per[k] = {}; });
    D.candidates.forEach(x => { if (!ch(x.character_id).desargente) per[x.poste][x.character_id] = 0; });
    D.vote.ballots.forEach(b => {
      const r = rights[b.right_id];
      per[r.poste][b.candidate_id] = (per[r.poste][b.candidate_id] || 0) + r.voix;
    });
    return { per, rights };
  }

  function paneVote(pane) {
    const g = D.game, v = D.vote;
    const { per, rights } = results();
    const openPostes = POSTES.filter(([k]) => D.candidates.some(x => x.poste === k && !ch(x.character_id).desargente));
    let ctl;
    if (g.vote_status === "ferme") {
      ctl = `<div class="g-bar"><label>Durée <input id="v-sec" type="number" min="30" max="900" value="${g.vote_seconds}" style="width:90px" /> secondes</label>
        <button class="btn" id="v-open">Ouvrir le vote</button></div>
        ${openPostes.length < 3 ? `<div class="warn small">Poste sans candidat : ${POSTES.filter(p => !openPostes.includes(p)).map(p => esc(p[1])).join(", ")}. Il ne sera pas soumis au vote.</div>` : ""}
        <p class="small muted">À l'ouverture, les voix (1 + influence des biens), les ralliements, le Charme et les désargentés sont figés. Fais le passage au greffe avant.</p>`;
    } else if (g.vote_status === "ouvert") {
      ctl = `<div class="g-bar"><span class="big-num" id="v-chrono">${fmtChrono(msUntil(g.vote_ends_at))}</span>
        <button class="btn ghost" id="v-ext">+30 s</button><button class="btn" id="v-close">Clore le vote</button></div>`;
    } else {
      ctl = `<div class="g-bar"><b>Vote clos.</b> <button class="btn ghost sm" id="v-reset">Remettre le vote à zéro</button></div>`;
    }
    // Seulement les joueurs connectés : les personnages sans joueur ne sont pas attendus.
    const missing = v.missing.map(id => ch(id)).filter(c => c && c.claimed).sort((a, b) => a.name.localeCompare(b.name));
    pane.innerHTML = `<div class="card"><h3>Pilotage</h3>${ctl}
      ${g.vote_status !== "ferme" ? `<p><span class="big-num">${v.voted} / ${v.voters}</span> votants ont envoyé leur vote.</p>` : ""}
      ${g.vote_status === "ouvert" ? `<button class="btn ghost sm" id="v-reset">Remettre le vote à zéro</button>` : ""}</div>
      ${g.vote_status !== "ferme" && missing.length ? `<div class="card"><h3>N'ont pas encore voté (${missing.length})</h3>
        <div class="chips">${missing.map(c => `<button class="chip" data-cast="${c.id}">${esc(c.name)} · saisir son vote</button>`).join("")}</div></div>` : ""}
      ${g.vote_status !== "ferme" ? `<div class="cols3">${POSTES.map(([k, l]) => {
        const entries = Object.entries(per[k]).sort((a, b) => b[1] - a[1]);
        const max = Math.max(1, ...entries.map(e => e[1]));
        const top = entries.length ? entries[0][1] : 0;
        const tie = entries.filter(e => e[1] === top).length > 1 && top > 0;
        return `<div class="card"><h3>${esc(l)}</h3>${entries.length ? entries.map(([id, n]) => `
          <div style="margin-bottom:8px"><div class="g-bar" style="justify-content:space-between;margin:0"><b>${esc(chName(id))}</b><span class="num">${n} voix</span></div>
          <div class="res-bar"><i style="width:${Math.round(100 * n / max)}%"></i></div></div>`).join("") : `<p class="muted small">Pas de candidat.</p>`}
          ${tie ? `<p class="tie">Égalité : discours de 30 s puis main levée.</p>` : ""}</div>`;
      }).join("")}</div>
      <div class="card"><h3>Qui a voté pour qui (${v.ballots.length} bulletins)</h3>
        <table class="tab"><tr><th>Heure</th><th>Votant</th><th>Pour le compte de</th><th>Poste</th><th>Candidat</th><th>Voix</th><th>Saisi par</th></tr>
        ${v.ballots.slice().reverse().map(b => { const r = rights[b.right_id]; return `<tr><td>${fmtTime(b.cast_at)}</td><td>${esc(chName(r.voter_id))}</td>
          <td>${r.for_id !== r.voter_id ? esc(chName(r.for_id)) : ""}</td><td>${esc(POSTE_LABEL[r.poste])}</td><td><b>${esc(chName(b.candidate_id))}</b></td>
          <td class="num">${r.voix}</td><td>${b.by_org ? "Gardien" : "joueur"}</td></tr>`; }).join("")}</table></div>` : ""}`;
    const $ = id => document.getElementById(id);
    if ($("v-open")) $("v-open").onclick = () => {
      const s = parseInt($("v-sec").value, 10) || 120;
      if (confirm(`Ouvrir le vote pour ${s} secondes ? Les voix seront figées.`)) act("cdc_org_open_vote", { p_seconds: s }, "Vote ouvert");
    };
    if ($("v-ext")) $("v-ext").onclick = () => act("cdc_org_extend_vote", { p_seconds: 30 }, "+30 s");
    if ($("v-close")) $("v-close").onclick = () => { if (confirm("Clore le vote ? Plus personne ne pourra voter, ni sur son téléphone ni par ta saisie de secours.")) act("cdc_org_close_vote", {}, "Vote clos"); };
    if ($("v-reset")) $("v-reset").onclick = () => { if (confirm("Effacer tous les bulletins et remettre le vote à zéro ?")) act("cdc_org_reset_vote", {}, "Vote remis à zéro"); };
    pane.querySelectorAll("[data-cast]").forEach(b => b.onclick = () => castModal(b.dataset.cast));
    clearInterval(tickTimer);
    if ($("v-chrono")) tickTimer = setInterval(() => {
      const el = $("v-chrono");
      if (!el) return clearInterval(tickTimer);
      const ms = msUntil(D.game.vote_ends_at);
      el.textContent = ms > 0 ? fmtChrono(ms) : "Temps écoulé";
    }, 500);
  }

  // Plan B : le Gardien saisit le vote d'un joueur.
  function castModal(voterId) {
    if (D.game.vote_status !== "ouvert") return toast("Le vote n'est pas ouvert.", "red");
    const rights = D.vote.rights_detail.filter(r => r.voter_id === voterId);
    const cands = poste => D.candidates.filter(x => x.poste === poste && !ch(x.character_id).desargente);
    modal(`<h2>Vote de ${esc(chName(voterId))}</h2><p class="small muted">Saisie par le Gardien, définitive.</p>
      ${rights.map(r => `<label style="display:block;margin-top:8px"><b>${esc(POSTE_LABEL[r.poste])}</b>${r.for_id !== voterId ? ` (vote délégué pour ${esc(chName(r.for_id))})` : ""}
        <select class="field" data-right="${r.id}"><option value="">Choisir…</option>${cands(r.poste).map(x => `<option value="${x.character_id}">${esc(chName(x.character_id))}</option>`).join("")}</select></label>`).join("")}`,
    async m => {
      const choices = [...m.querySelectorAll("[data-right]")].map(s => ({ right_id: +s.dataset.right, candidate_id: s.value }));
      if (choices.some(c => !c.candidate_id)) { toast("Choisis un candidat pour chaque poste.", "red"); return false; }
      await act("cdc_org_cast_vote", { p_voter: voterId, p_choices: choices }, "Vote saisi");
    }, "Enregistrer le vote");
  }

  // ---------- Préparation ----------
  // Choix du i-ème joueur test : personnages libres ou déjà en test, présélection des tests actuels.
  function testOptions(i) {
    const tests = D.characters.filter(c => c.test).sort((a, b) => a.name.localeCompare(b.name));
    const cur = tests[i] ? tests[i].id : "";
    const free = D.characters.filter(c => c.test || !c.claimed).sort((a, b) => a.name.localeCompare(b.name));
    return `<option value="">— Joueur test ${i + 1} —</option>` + free.map(c => `<option value="${c.id}" ${c.id === cur ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  }
  let prep = { characters: null, goods: null };
  function panePrep(pane) {
    const g = D.game;
    pane.innerHTML = `<div class="card"><h3>Importer la préparation</h3>
      <p><b>Conseillé :</b> dans Google Sheets, Fichier &gt; Télécharger &gt; Microsoft Excel, puis « Choisir un fichier Excel » ci-dessous. Le Sheet reste privé (il contient les secrets des rôles).</p>
      <p class="small muted">Le lien ne marche que pour un Sheet partagé « Tous les utilisateurs disposant du lien » : à éviter avec la vraie préparation.</p>
      <table class="tab" style="max-width:760px"><tr><th>Onglet</th><th>Colonnes (1re ligne)</th></tr>
        <tr><td>Personnages</td><td>Rang · Personnage</td></tr>
        <tr><td>Biens</td><td>Bien · Type (mineur, notable, majeur) · Valeur · Détenteur (nom du personnage au départ) · Influence (facultatif : 0, 1 ou 2 selon le type)</td></tr></table>
      <div class="g-bar"><input id="p-c" placeholder="Lien de l'onglet Personnages" style="flex:1;min-width:320px" value="${esc(localStorage.getItem("cdc-sheet-c") || "")}" /></div>
      <div class="g-bar"><input id="p-g" placeholder="Lien de l'onglet Biens" style="flex:1;min-width:320px" value="${esc(localStorage.getItem("cdc-sheet-g") || "")}" /></div>
      <div class="g-bar"><button class="btn ghost" id="p-read">Lire le Google Sheet</button>
        <span class="muted">ou</span> <button class="btn ghost" id="p-file">Choisir un fichier Excel (onglets Rôles et Biens)</button>
        <input type="file" id="p-input" accept=".xlsx,.xls,.ods" class="hidden" /></div>
      <div id="p-preview"></div></div>
      <div class="card"><h3>Mode test : joueurs fictifs</h3>
        <p>Choisis jusqu'à 5 personnages : ils comptent comme <b>connectés</b>, sans téléphone. Tu fais ensuite tout à leur place depuis cette page :
          leurs biens (onglet Biens), candidatures et ralliements (onglets Candidats et Joueurs), et leur vote (onglet Vote, « saisir son vote »).</p>
        <div class="g-bar">${[0, 1, 2, 3, 4].map(i => `<select data-test>${testOptions(i)}</select>`).join("")}</div>
        <div class="g-bar"><button class="btn" id="t-set">Connecter ces joueurs test</button>
          <button class="btn ghost" id="t-clear" ${D.characters.some(c => c.test) ? "" : "disabled"}>Retirer les joueurs test</button></div>
        <p class="small muted">Un personnage déjà pris par un vrai joueur n'est pas proposé. « Remise à zéro » retire aussi les joueurs test.</p></div>
      <div class="card"><h3>Avant la soirée</h3>
        <ul><li>Ouvre la connexion des joueurs au signal (onglet Joueurs, ou ici) : <label><input type="checkbox" id="p-login" ${g.login_open ? "checked" : ""}/> connexion ouverte</label></li>
        <li>Le joueur scanne le QR code, choisit son personnage et crée un code à 4 chiffres. Il voit ensuite l'écran d'attente.</li>
        <li>Au début du jeu, bouton « Lancer la partie » (onglet Joueurs) : l'écran d'attente disparaît sur tous les téléphones. À la fin, « Terminer la partie ».</li>
        <li>Après un test : bouton « Remise à zéro » (onglet Joueurs). Mêmes personnages et mêmes biens qu'à l'import, tout le reste effacé.</li>
        <li>« Je ne peux pas me connecter » : onglet Joueurs, bouton Réinitialiser sur son personnage.</li></ul></div>`;
    const $ = id => document.getElementById(id);
    const setTest = ids => act("cdc_org_set_test_players", { p_ids: ids }, ids.length ? "Joueurs test connectés" : "Joueurs test retirés");
    $("t-set").onclick = () => setTest([...new Set([...pane.querySelectorAll("[data-test]")].map(s => s.value).filter(Boolean))]);
    $("t-clear").onclick = () => setTest([]);
    $("p-login").onchange = e => act("cdc_org_set_login_open", { p_open: e.target.checked }, e.target.checked ? "Connexion ouverte" : "Connexion fermée");
    $("p-read").onclick = async () => {
      try {
        localStorage.setItem("cdc-sheet-c", $("p-c").value.trim());
        localStorage.setItem("cdc-sheet-g", $("p-g").value.trim());
        prep.characters = $("p-c").value.trim() ? parseCharacters(await readGoogleSheet($("p-c").value.trim())) : [];
        prep.goods = $("p-g").value.trim() ? parseGoods(await readGoogleSheet($("p-g").value.trim())) : [];
        preview();
      } catch (e) { toast(e.message, "red"); }
    };
    $("p-file").onclick = () => { $("p-input").value = ""; $("p-input").click(); };
    $("p-input").onchange = async () => {
      const file = $("p-input").files[0];
      if (!file) return;
      try {
        const XLSX = await loadSheetJs();
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const find = re => wb.SheetNames.find(n => re.test(norm(n)));
        const sc = find(/perso|role/), sg = find(/bien/);
        if (!sc && !sg) throw new Error("Le fichier doit avoir un onglet « Personnages » (ou « Rôles ») et un onglet « Biens ».");
        const m = n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: "" });
        prep.characters = sc ? parseCharacters(m(sc)) : [];
        prep.goods = sg ? parseGoods(m(sg)) : [];
        preview();
      } catch (e) { toast(e.message || "Fichier illisible.", "red"); }
    };
    if (prep.characters) preview();
  }

  function preview() {
    const el = document.getElementById("p-preview");
    if (!el) return;
    const names = new Set([...(prep.characters || []).map(c => norm(c.name)), ...D.characters.map(c => norm(c.name))]);
    const unknown = (prep.goods || []).filter(g => g.owner && !names.has(norm(g.owner)));
    el.innerHTML = `<h4>Aperçu</h4><p><b>${prep.characters.length}</b> personnages, <b>${prep.goods.length}</b> biens.</p>
      ${unknown.length ? `<div class="warn small">Détenteur inconnu pour : ${unknown.map(g => esc(g.name) + " (" + esc(g.owner) + ")").join(", ")}. Ces biens seront sans détenteur.</div>` : ""}
      <div class="cols3" style="grid-template-columns:1fr 2fr">
        <table class="tab"><tr><th>Rang</th><th>Personnage</th></tr>${prep.characters.slice(0, 60).map(c => `<tr><td>${esc(c.rank)}</td><td>${esc(c.name)}</td></tr>`).join("")}</table>
        <table class="tab"><tr><th>Bien</th><th>Type</th><th>Infl.</th><th>Valeur</th><th>Détenteur</th></tr>${prep.goods.slice(0, 80).map(g => `<tr><td>${esc(g.name)}</td><td>${esc(g.kind)}</td><td>${esc(g.influence)}</td><td>${esc(g.value_po)}</td><td>${esc(g.owner)}</td></tr>`).join("")}</table></div>
      <div class="g-bar"><label><input type="checkbox" id="p-replace" /> Repartir de zéro (efface personnages, codes, biens, candidats, ralliements et vote)</label>
        <button class="btn" id="p-go">Importer</button></div>`;
    document.getElementById("p-go").onclick = async () => {
      const replace = document.getElementById("p-replace").checked;
      if (replace && !confirm("Tout effacer et importer ? Les joueurs devront se reconnecter.")) return;
      try {
        const r = await act("cdc_org_import", { p_characters: prep.characters, p_goods: prep.goods, p_replace: replace });
        toast(`Importé : ${r.characters} personnages, ${r.goods} biens.`, "green");
      } catch (e) { /* toast déjà affiché */ }
    };
  }

  // Repère les colonnes par leur en-tête (accents et majuscules ignorés).
  function table(matrix) {
    const lines = matrix.map(r => (r || []).map(v => String(v == null ? "" : v).trim())).filter(r => r.some(Boolean));
    if (!lines.length) return { head: [], body: [] };
    return { head: lines[0].map(norm), body: lines.slice(1) };
  }
  function col(head, re) { return head.findIndex(h => re.test(h)); }
  function parseCharacters(matrix) {
    const { head, body } = table(matrix);
    let iN = col(head, /personnage|nom|role/), iR = col(head, /rang|rank|^n°$|^no$|^num/);
    if (iN < 0) throw new Error("Onglet Personnages : colonne « Personnage » introuvable.");
    return body.map(r => ({ rank: iR >= 0 ? (r[iR] || "").replace(/\D/g, "") : "", name: r[iN] || "" })).filter(c => c.name);
  }
  function parseGoods(matrix) {
    const { head, body } = table(matrix);
    const iN = col(head, /^bien|nom|titre/), iK = col(head, /type|categorie/), iI = col(head, /influence|voix/),
      iV = col(head, /valeur|prix/);
    // Le propriétaire doit être un nom de personnage : on préfère « Propriétaire (rôle) » à « Propriétaire (rang) ».
    let iO = col(head, /(detenteur|proprietaire|possesseur).*(role|nom|personnage)/);
    if (iO < 0) iO = col(head, /detenteur|proprietaire|possesseur/);
    if (iN < 0) throw new Error("Onglet Biens : colonne « Bien » introuvable.");
    return body.map(r => ({
      name: r[iN] || "", kind: iK >= 0 ? norm(r[iK]) : "", influence: iI >= 0 ? (r[iI] || "").replace(/[^\d]/g, "") : "",
      value_po: iV >= 0 ? (r[iV] || "").replace(/[^\d]/g, "") : "", owner: iO >= 0 ? r[iO] : ""
    })).filter(g => g.name);
  }

  function loadSheetJs() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
      s.onload = () => resolve(window.XLSX);
      s.onerror = () => reject(new Error("Lecteur de tableur indisponible (connexion ?)."));
      document.head.appendChild(s);
    });
  }
  // Même méthode que Wanted : export CSV de l'onglet indiqué dans le lien.
  async function readGoogleSheet(link) {
    const m = String(link).match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{20,})/);
    if (!m) throw new Error("Colle le lien complet du Google Sheet (docs.google.com/spreadsheets/d/…).");
    const g = String(link).match(/[#&?]gid=(\d+)/);
    const urls = [
      `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${g ? "&gid=" + g[1] : ""}`,
      `https://docs.google.com/spreadsheets/d/${m[1]}/gviz/tq?tqx=out:csv&headers=1${g ? "&gid=" + g[1] : ""}`
    ];
    let text = null;
    for (const u of urls) {
      try { const r = await fetch(u); if (r.ok) { text = await r.text(); break; } } catch (e) { /* suivant */ }
    }
    if (text == null || /^\s*<!doctype html/i.test(text)) throw new Error("Google Sheet illisible : vérifie qu'il est partagé « Tous les utilisateurs disposant du lien ».");
    const XLSX = await loadSheetJs();
    const wb = XLSX.read(text.replace(/^﻿/, ""), { type: "string", raw: true });
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" });
  }

  // ---------- Journal ----------
  const LOG = {
    premiere_connexion: d => `Première connexion : ${d.personnage}`, connexion: d => `Connexion : ${d.personnage}`,
    code_faux: d => `Code faux pour ${d.personnage}`, code_reinitialise: d => `Code réinitialisé : ${d.personnage}`,
    bien: d => `${d.bien} → ${d.detenteur}`, desargente: d => `Désargenté : ${d.personnage}`, desargente_annule: d => `Désargenté annulé : ${d.personnage}`,
    charme: d => `Charme : ${d.personnage} (${d.poste ? POSTE_LABEL[d.poste] : "retiré"})`,
    ralliement: d => `Ralliement : ${chName(d.rallie)} par ${chName(d.payeur)} (${POSTE_LABEL[d.poste]})`, ralliement_retire: d => `Ralliement retiré : ${chName(d.rallie)}`,
    candidature: d => `Candidat : ${chName(d.personnage)} (${POSTE_LABEL[d.poste]})`, candidature_retiree: d => `Candidature retirée : ${chName(d.personnage)}`,
    vote_ouvert: d => `Vote ouvert (${d.secondes} s, ${d.droits} sections)`, vote_clos: () => "Vote clos", vote_remis_a_zero: () => "Vote remis à zéro",
    vote: d => `A voté : ${chName(d.votant)}`, vote_saisi_mj: d => `Vote saisi par le Gardien : ${chName(d.votant)}`,
    import: d => `Import : ${d.personnages} personnages, ${d.biens} biens${d.remplacement ? " (remise à zéro)" : ""}`,
    connexion_ouverte: () => "Connexion des joueurs ouverte", connexion_fermee: () => "Connexion des joueurs fermée",
    partie_lancee: () => "Partie lancée", partie_en_attente: () => "Partie remise en attente",
    partie_terminee: () => "Partie terminée", partie_rouverte: () => "Partie rouverte", remise_a_zero: () => "Remise à zéro de la partie", joueurs_test: d => `Joueurs test : ${d.nombre}`,
    nom_personnage: d => d.nom ? `Nom de personnage : ${d.personnage} → ${d.nom}` : `Nom de personnage effacé : ${d.personnage}`, gardien_connecte: () => "Gardien connecté"
  };
  function paneJournal(pane) {
    pane.innerHTML = `<table class="tab"><tr><th>Heure</th><th>Événement</th></tr>${D.log.map(l =>
      `<tr><td>${fmtTime(l.at)}</td><td>${esc((LOG[l.kind] || (() => l.kind))(l.detail || {}))}</td></tr>`).join("")}</table>`;
  }

  boot();
})();
