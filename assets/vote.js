// Onglet Voter : connexion au personnage (code à 4 chiffres) puis vote des 3 postes sur un seul écran.
// Le joueur ne voit jamais ses voix ni les résultats.
(function () {
  const { rpc, syncClock, msUntil, fmtChrono, esc, norm, toast, icon, LOGO, POSTE_LABEL, who } = window.CDC;
  const view = document.getElementById("view-vote");
  const dot = document.getElementById("vote-dot");
  let state = null;          // dernier état serveur
  let picked = {};           // right_id -> candidate_id
  let step = "loading";      // loading | pick | pin | main
  let chosen = null;         // personnage choisi pour se connecter
  let characters = null;
  let pollTimer = null, tickTimer = null;
  let active = false;
  let sending = false;
  let lastKey = "";
  let logoutGen = 0;

  function setStep(s) { step = s; render(true); }

  async function refresh() {
    try {
      const gen = logoutGen;
      const s = await rpc("cdc_get_my_state");
      if (gen !== logoutGen) return;  // réponse partie avant « Ce n'est pas moi » : ignorée
      syncClock(s.server_now);
      const wasOpen = state && state.vote && state.vote.status === "ouvert";
      state = s;
      const open = s.vote.status === "ouvert" && s.me && !s.vote.done && !s.vote.desargente && s.vote.sections.length;
      dot.classList.toggle("hidden", !open);
      if (!wasOpen && open && !active && navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) { /* ignoré */ } }
      if (!s.me && step === "main") step = "pick";
      if (s.me && (step === "loading" || step === "pick" || step === "pin")) step = "main";
      if (!s.me && step === "loading") step = "pick";
      if (active) render(false);
    } catch (e) {
      if (active && step === "loading") {
        view.innerHTML = `<div class="card big-state">${icon("cadenas")}<p><b>Connexion au serveur impossible.</b></p>
          <p class="muted">Vérifie le Wi-Fi, puis réessaie. Les règles restent lisibles sans connexion.</p>
          <button class="btn" id="retry">Réessayer</button></div>`;
        document.getElementById("retry").onclick = () => { view.innerHTML = loading(); refresh(); };
      }
    }
  }

  function schedule() {
    clearTimeout(pollTimer);
    if (document.hidden || !state) return;  // pas de session ouverte tant que le joueur n'est pas venu sur Voter
    // Plus souvent quand le vote approche ou est ouvert, sur l'onglet Voter.
    const fast = active && state && state.me && state.vote.status !== "clos";
    pollTimer = setTimeout(async () => { await refresh(); schedule(); }, fast ? 4000 : 15000);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && state) { refresh().then(schedule); } });

  function loading() { return `<p class="center muted">Chargement…</p>`; }

  // Écran de clôture, connecté ou non.
  function closedHtml() {
    return `<div class="card attente">
        <div class="sceau-attente">${LOGO}</div>
        <p class="attente-sur">Le Conseil de la Cité</p>
        <h2>La séance est levée</h2>
        <div class="orn">❦</div>
        <p>Le Gardien des Sceaux a clos le Conseil. Merci d'avoir siégé parmi nous.</p>
        <p class="muted small">Les règles restent consultables dans l'onglet Règles.</p>
        <div class="chips" style="justify-content:center;margin-top:10px"><button class="chip" data-rule="principe">Relire les règles</button></div></div>`;
  }
  function bindRules() { view.querySelectorAll("[data-rule]").forEach(b => { b.onclick = () => { location.hash = "regle/" + b.dataset.rule; }; }); }

  function render(force) {
    if (!active) return;
    // Ne pas effacer l'écran du joueur pendant qu'il choisit, sauf changement d'état.
    const key = JSON.stringify([step, state && state.me && state.me.id, state && state.vote.status, state && state.vote.done,
      state && state.vote.sections && state.vote.sections.map(s => [s.right_id, s.candidates.length]), state && state.login_open, state && state.started, state && state.ended, state && state.candidates]);
    if (!force && key === lastKey) return updateChrono();
    lastKey = key;
    if (step === "loading") { view.innerHTML = loading(); return; }
    if (state && state.ended && step !== "main") { view.innerHTML = closedHtml(); bindRules(); return; }
    if (step === "pick") return renderPick();
    if (step === "pin") return renderPin();
    renderMain();
  }

  async function renderPick() {
    view.innerHTML = `<div class="card"><h2>Qui es-tu ?</h2>
      <p class="muted small">Choisis le personnage écrit sur ta fiche. Tu te créeras ensuite un code à 4 chiffres.</p>
      <input class="field" id="who-q" type="search" placeholder="Chercher mon personnage" autocomplete="off" />
      <ul class="list-pick" id="who-list"><li class="muted">Chargement…</li></ul></div>`;
    try {
      const r = await rpc("cdc_list_characters");
      characters = r.characters;
      const draw = () => {
        const q = norm(document.getElementById("who-q").value);
        const l = characters.filter(c => !q || norm(c.name + " " + (c.persona || "")).includes(q));
        document.getElementById("who-list").innerHTML = l.length ? l.map(c =>
          `<li><button data-id="${c.id}"><span>${esc(c.name)}${c.persona ? ` <span class="tag">· ${esc(c.persona)}</span>` : ""}</span><span class="tag">${c.claimed ? "déjà connecté" : ""}</span></button></li>`).join("")
          : `<li class="muted">${characters.length ? "Aucun personnage à ce nom." : "Les personnages ne sont pas encore inscrits."}</li>`;
      };
      document.getElementById("who-q").oninput = draw;
      draw();
      if (!r.login_open) {
        view.querySelector(".card").insertAdjacentHTML("afterbegin",
          `<div class="warn small"><b>La connexion ouvrira au signal du Gardien.</b> Si tu as déjà ton code, tu peux te reconnecter.
           En attendant, les règles sont dans l'onglet <b>Règles</b>, en bas de l'écran.</div>`);
      }
      document.getElementById("who-list").onclick = e => {
        const b = e.target.closest("button[data-id]");
        if (!b) return;
        chosen = characters.find(c => c.id === b.dataset.id);
        setStep("pin");
      };
    } catch (e) {
      document.getElementById("who-list").innerHTML = `<li class="muted">${esc(e.message)}</li>`;
    }
  }

  function renderPin() {
    const first = !chosen.claimed;
    view.innerHTML = `<div class="card">
      <button class="btn-back" id="pin-back">${icon("retour")}Changer de personnage</button>
      <h2 style="margin-top:12px">${esc(chosen.name)}</h2>
      <p class="muted small">${first ? "Crée ton code à 4 chiffres. Retiens-le : il te servira si tu changes de téléphone."
        : "Ce personnage a déjà un code. Tape-le. Si ce n'est pas toi qui l'as créé, va voir le Gardien des Sceaux avec ta fiche."}</p>
      <input class="field pin" id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="••••" />
      ${first ? `<input class="field pin" id="pin2" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="••••" style="margin-top:8px" aria-label="Retape le code" />
      <p class="small muted center">Retape-le une seconde fois.</p>
      <label class="small" style="display:block;margin-top:12px"><b>Ton nom de personnage</b> <span class="muted">(facultatif)</span>
        <input class="field" id="persona" maxlength="40" autocomplete="off" placeholder="Ex. : Lady Margaret, Maître Corbin…" style="margin-top:4px" /></label>
      <p class="small muted">Il s'affichera avec ton rôle : « ${esc("Lady Margaret")} · ${esc(chosen.name)} ».</p>` : ""}
      <button class="btn full" id="pin-ok" style="margin-top:12px">${first ? "Créer mon code" : "Me connecter"}</button></div>`;
    document.getElementById("pin-back").onclick = () => setStep("pick");
    document.getElementById("pin").focus();
    document.getElementById("pin-ok").onclick = async () => {
      const pin = document.getElementById("pin").value.trim();
      if (!/^\d{4}$/.test(pin)) return toast("Le code doit faire 4 chiffres.", "red");
      if (first && document.getElementById("pin2").value.trim() !== pin) return toast("Les deux codes ne sont pas identiques.", "red");
      try {
        const persona = first ? document.getElementById("persona").value.trim().replace(/\s+/g, " ") : "";
        const r = await rpc("cdc_login", { p_character: chosen.id, p_pin: pin, p_persona: persona || null });
        if (!r.ok) return toast(`${r.error}. ${r.left > 0 ? `Encore ${r.left} essai${r.left > 1 ? "s" : ""}.` : "Va voir le Gardien."}`, "red");
        toast(`Bienvenue, ${persona || r.name}`, "green");
        step = "main";
        await refresh();
        render(true);
      } catch (e) { toast(e.message, "red"); }
    };
  }

  function renderMain() {
    const s = state, v = s.vote;
    const head = `<div class="moi"><span>Connecté : <b>${esc(who(s.me))}</b></span>
      <button class="btn-link" id="logout">Ce n'est pas moi</button></div>`;
    let body;
    if (s.ended) {
      body = closedHtml();
    } else if (v.status === "ferme" && !s.started) {
      body = `<div class="card attente">
        <div class="sceau-attente">${LOGO}</div>
        <p class="attente-sur">Le Conseil de la Cité</p>
        <h2>Bienvenue, ${esc(s.me.persona || s.me.name)}</h2>
        ${s.me.persona ? `<p class="attente-role">${esc(s.me.name)}</p>` : ""}
        <div class="orn">❦</div>
        <p>La séance n'est pas encore ouverte. Le Gardien des Sceaux donnera le signal du début de la partie.</p>
        <p class="muted small">Garde ton téléphone : cet écran changera tout seul. En attendant, découvre les règles.</p>
        <div class="chips" style="justify-content:center;margin-top:10px">
          <button class="chip" data-rule="principe">Le principe du jeu</button>
          <button class="chip" data-rule="deroule">Le déroulé de la soirée</button>
        </div></div>`;
    } else if (v.status === "ferme") {
      body = `<div class="card big-state">${icon("urne")}<h2>Le vote n'est pas encore ouvert</h2>
        <p class="muted">Il ouvrira au signal du Gardien des Sceaux. Garde cet onglet sous la main : l'écran de vote apparaîtra tout seul.</p>
        <button class="btn ghost" data-rule="voter">Comment ça marche ?</button></div>
        ${candidatsHtml(s.candidates)}`;
    } else if (v.desargente) {
      body = `<div class="card big-state">${icon("dague")}<h2>Tu ne votes plus</h2><p class="muted">Désargenté·e, tu as perdu ton droit de vote. Tu restes dans la partie : parle, négocie, répands des rumeurs.</p></div>`;
    } else if (v.done) {
      body = `<div class="card big-state ok"><img class="sceau" src="assets/sceau.png?v=1" alt="" /><h2>Vote enregistré</h2><p class="muted">Ton vote est définitif. Le Gardien proclamera les élus.</p></div>`;
    } else if (v.status === "clos") {
      body = `<div class="card big-state">${icon("cadenas")}<h2>Le vote est clos</h2><p class="muted">Si tu n'as pas pu voter, va voir le Gardien des Sceaux.</p></div>`;
    } else if (!v.sections.length) {
      body = `<div class="card big-state">${icon("urne")}<h2>Rien à voter pour toi</h2><p class="muted">Va voir le Gardien des Sceaux si c'est une erreur.</p></div>`;
    } else {
      body = `<div class="card"><div class="chrono" id="chrono">${fmtChrono(msUntil(v.ends_at))}</div>
        <p class="center small muted" style="margin:4px 0 0">Choisis un candidat par section, puis envoie. Un seul envoi, définitif.</p></div>
        ${v.sections.map(sec => `<section class="section-vote ${sec.for_name ? "deleg" : ""}">
          ${sec.for_name ? `<span class="ruban">Vote délégué</span>` : ""}
          <h3>${esc(POSTE_LABEL[sec.poste])}</h3><div class="orn-sep"><span></span></div>
          ${sec.for_name ? `<div class="pour">avec les voix de ${esc(sec.for_name)}</div>` : ""}
          ${sec.candidates.map(c => `<button class="cand ${picked[sec.right_id] === c.id ? "sel" : ""}" data-r="${sec.right_id}" data-c="${c.id}"><span class="rond"></span><span>${c.persona ? `${esc(c.persona)} <span class="tag">· ${esc(c.name)}</span>` : esc(c.name)}</span></button>`).join("")}
        </section>`).join("")}
        <button class="btn full" id="send">Envoyer mon vote</button>`;
    }
    view.innerHTML = head + body;
    document.getElementById("logout").onclick = () => modal(
      "Ce n'est pas toi ?", `<p>Tu vas quitter le personnage <b>${esc(who(s.me))}</b> sur ce téléphone et revenir au choix du personnage.</p>`,
      "Rester", "Changer de personnage", async () => {
        logoutGen++;
        try { await rpc("cdc_logout"); } catch (e) { /* ignoré */ }
        state.me = null; picked = {}; setStep("pick");
      });
    bindRules();
    view.querySelectorAll(".cand").forEach(b => b.onclick = () => {
      picked[b.dataset.r] = b.dataset.c;
      b.parentElement.querySelectorAll(".cand").forEach(x => x.classList.toggle("sel", x === b));
    });
    const send = document.getElementById("send");
    if (send) send.onclick = confirmSend;
    startTick();
  }

  // Candidats déclarés, présentés avant l'ouverture du vote.
  function candidatsHtml(c) {
    if (!c) return "";
    const postes = ["tresorier", "commandant", "ceremonies"];
    return `<div class="card candidats"><h2>Les candidats</h2>
      ${postes.map(p => `<div class="poste"><h3>${esc(POSTE_LABEL[p])}</h3>
        ${(c[p] || []).length ? `<ul>${c[p].map(x => `<li>${x.persona ? `${esc(x.persona)} <span class="tag">· ${esc(x.name)}</span>` : esc(x.name)}</li>`).join("")}</ul>`
          : `<p class="muted small">Pas encore de candidat.</p>`}</div>`).join("")}
      <p class="muted small">La liste se met à jour toute seule jusqu'à l'ouverture du vote.</p></div>`;
  }

  // Fenêtre de confirmation dans la page (les fenêtres du navigateur sont bloquées dans certaines applis de scan).
  function modal(title, html, noLabel, yesLabel, onYes) {
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<div class="box"><h2>${esc(title)}</h2>${html}
      <div class="row"><button class="btn ghost" data-no>${esc(noLabel)}</button><button class="btn" data-yes>${esc(yesLabel)}</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("[data-no]").onclick = () => m.remove();
    m.querySelector("[data-yes]").onclick = () => { m.remove(); onYes(); };
  }

  function confirmSend() {
    const secs = state.vote.sections;
    const missing = secs.filter(s => !picked[s.right_id]);
    if (missing.length) {
      toast(`Choisis un candidat pour : ${missing.map(s => POSTE_LABEL[s.poste] + (s.for_name ? " (vote délégué)" : "")).join(", ")}.`, "red");
      return;
    }
    const name = (sec) => (sec.candidates.find(c => c.id === picked[sec.right_id]) || {}).name;
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<div class="box"><h2>Confirmer mon vote</h2>
      <ul class="recap">${secs.map(s => `<li><b>${esc(POSTE_LABEL[s.poste])}</b>${s.for_name ? ` <span class="small muted">(pour ${esc(s.for_name)})</span>` : ""} : ${esc(name(s))}</li>`).join("")}</ul>
      <p class="small muted">Après l'envoi, tu ne pourras plus changer d'avis.</p>
      <div class="row"><button class="btn ghost" id="m-no">Modifier</button><button class="btn" id="m-yes">Envoyer</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("#m-no").onclick = () => m.remove();
    m.querySelector("#m-yes").onclick = async () => {
      if (sending) return;
      sending = true;
      m.querySelector("#m-yes").disabled = true;
      try {
        await rpc("cdc_submit_vote", { p_choices: secs.map(s => ({ right_id: s.right_id, candidate_id: picked[s.right_id] })) });
        m.remove();
        toast("Vote enregistré", "green");
        await refresh();
        render(true);
      } catch (e) {
        m.remove();
        toast(e.message, "red");
        await refresh();
        render(true);
      } finally { sending = false; }
    };
  }

  function updateChrono() {
    const el = document.getElementById("chrono");
    if (!el || !state) return;
    const ms = msUntil(state.vote.ends_at);
    el.textContent = ms > 0 ? fmtChrono(ms) : "Temps écoulé";
    el.classList.toggle("low", ms < 20000);
  }
  function startTick() {
    clearInterval(tickTimer);
    if (document.getElementById("chrono")) tickTimer = setInterval(updateChrono, 500);
  }

  window.CDC_VOTE = {
    onRoute(isVote) {
      active = isVote;
      if (isVote) { lastKey = ""; render(true); refresh().then(schedule); }
      else schedule();
    }
  };
  if (!window.supabase) {
    // Script Supabase pas encore chargé (defer) ou hors connexion.
    window.addEventListener("load", () => { if (window.supabase) start(); else offline(); });
  } else start();

  function start() {
    // Pas de session tant que le joueur n'a ouvert que les règles : on ne se connecte qu'à la première visite de Voter,
    // ou si une session existe déjà (joueur déjà connecté, pour la pastille « vote ouvert »).
    const has = Object.keys(localStorage).some(k => k.startsWith("cdc-auth"));
    if (has || location.hash.startsWith("#vote")) refresh().then(schedule);
    window.CDC_VOTE.onRoute(location.hash.startsWith("#vote"));
  }
  function offline() {
    window.CDC_VOTE.onRoute = isVote => {
      active = isVote;
      if (isVote) view.innerHTML = `<div class="card big-state">${icon("cadenas")}<p><b>Pas de connexion.</b></p><p class="muted">Le vote a besoin d'Internet. Vérifie le Wi-Fi puis recharge la page. Les règles restent lisibles.</p></div>`;
    };
    window.CDC_VOTE.onRoute(location.hash.startsWith("#vote"));
  }
})();
