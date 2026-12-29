// Doublure locale du serveur pour tester l'interface sans Supabase (pages tests/*.html uniquement).
// État partagé entre onglets via localStorage. Reprend la logique de supabase/schema.sql, en simplifié.
(function () {
  const KEY = "cdc-mock-db";
  const P = ["tresorier", "commandant", "ceremonies"];
  const uid = () => (sessionStorage.getItem("mock-uid") || (sessionStorage.setItem("mock-uid", crypto.randomUUID()), sessionStorage.getItem("mock-uid")));
  const id = () => crypto.randomUUID();
  function seed() {
    const names = ["Aldric le Drapier", "Berthe la Meunière", "Cyprien l'Orfèvre", "Dame Odile", "Ernest le Forgeron", "Fanchon la Lavandière", "Gaspard le Tavernier", "Hortense l'Herboriste"];
    const chars = names.map((n, i) => ({ id: id(), rank: i + 1, name: n, pin: null, fails: 0, desargente: false, charme_poste: null }));
    const goods = [["Manoir des Saules", "majeur", 12, 0], ["Boutique du drapier", "notable", 6, 0], ["Troupeau de moutons", "notable", 5, 2], ["Moulin", "majeur", 11, 1], ["Bijou d'argent", "mineur", 3, 4], ["Atelier", "notable", 7, 4], ["Taverne du Coq", "notable", 8, 6]]
      .map(([n, k, v, o]) => ({ id: id(), name: n, kind: k, influence: { mineur: 0, notable: 1, majeur: 2 }[k], value_po: v, owner_id: chars[o].id, initial: chars[o].id }));
    return { game: { login_open: false, vote_status: "ferme", vote_seconds: 120, vote_ends_at: null }, chars, goods, devices: {}, ral: [], cands: [], rights: [], ballots: [], log: [], nr: 1 };
  }
  const load = () => JSON.parse(localStorage.getItem(KEY) || "null") || seed();
  const save = db => localStorage.setItem(KEY, JSON.stringify(db));
  const err = m => { throw new Error(m); };
  const voix = (db, cid) => 1 + db.goods.filter(g => g.owner_id === cid).reduce((s, g) => s + g.influence, 0);
  const me = db => (db.devices[uid()] || {}).character_id || null;
  const isOrg = db => !!(db.devices[uid()] || {}).org;
  const reqOrg = db => { if (!isOrg(db)) err("Accès réservé au Gardien des Sceaux"); };
  const log = (db, kind, detail) => db.log.unshift({ id: db.log.length + 1, at: new Date().toISOString(), kind, detail });
  const candsJson = (db, p) => db.cands.filter(k => k.poste === p).map(k => db.chars.find(c => c.id === k.character_id))
    .filter(c => !c.desargente).map(c => ({ id: c.id, name: c.name, persona: c.persona || null })).sort((a, b) => a.name.localeCompare(b.name));
  function cast(db, voter, choices, byOrg) {
    const mine = db.rights.filter(r => r.voter_id === voter);
    if (!mine.length) err("Ce joueur n'a pas de vote à déposer");
    if (db.ballots.some(b => mine.some(r => r.id === b.right_id))) err("Vote déjà enregistré");
    if (choices.length !== mine.length) err("Choisis un candidat dans chaque section");
    for (const c of choices) {
      const r = mine.find(x => x.id === c.right_id) || err("Section de vote invalide");
      if (!candsJson(db, r.poste).some(k => k.id === c.candidate_id)) err("Candidat invalide pour ce poste");
    }
    choices.forEach(c => db.ballots.push({ right_id: c.right_id, candidate_id: c.candidate_id, cast_at: new Date().toISOString(), by_org: byOrg }));
    log(db, byOrg ? "vote_saisi_mj" : "vote", { votant: voter });
  }
  const F = {
    cdc_list_characters: db => ({ login_open: db.game.login_open, characters: db.chars.map(c => ({ id: c.id, name: c.name, persona: c.persona || null, claimed: !!c.pin })).sort((a, b) => a.name.localeCompare(b.name)) }),
    cdc_login: (db, a) => {
      const c = db.chars.find(x => x.id === a.p_character) || err("Personnage introuvable");
      if (!/^\d{4}$/.test(a.p_pin || "")) err("Le code doit faire 4 chiffres");
      if (c.fails >= 5) err("Trop d'essais : va voir le Gardien des Sceaux avec ta fiche");
      let first = false;
      if (!c.pin) { if (!db.game.login_open) err("La connexion n'est pas encore ouverte : attends le signal du Gardien"); c.pin = a.p_pin; first = true; if (a.p_persona) c.persona = String(a.p_persona).trim().slice(0, 40); }
      else if (c.pin !== a.p_pin) { c.fails++; return { ok: false, error: "Code incorrect", left: Math.max(0, 5 - c.fails) }; }
      c.fails = 0;
      db.devices[uid()] = { character_id: c.id };
      log(db, first ? "premiere_connexion" : "connexion", { personnage: c.name });
      return { ok: true, first, name: c.name };
    },
    cdc_logout: db => { if (db.devices[uid()]) db.devices[uid()].character_id = null; },
    cdc_get_my_state: db => {
      const g = db.game, m = me(db), c = db.chars.find(x => x.id === m);
      const base = { server_now: new Date().toISOString(), login_open: g.login_open, started: !!g.started, ended: !!g.ended, me: c ? { id: c.id, name: c.name, persona: c.persona || null } : null };
      if (!c) return { ...base, vote: { status: g.vote_status } };
      if (g.vote_status === "ferme") return { ...base, vote: { status: "ferme" }, candidates: Object.fromEntries(P.map(p => [p, candsJson(db, p)])) };
      const mine = db.rights.filter(r => r.voter_id === m).sort((a, b) => P.indexOf(a.poste) - P.indexOf(b.poste) || (a.for_id !== m) - (b.for_id !== m));
      const done = db.ballots.some(b => mine.some(r => r.id === b.right_id));
      return { ...base, vote: { status: g.vote_status, ends_at: g.vote_ends_at, desargente: c.desargente, done,
        sections: done ? [] : mine.map(r => ({ right_id: r.id, poste: r.poste, for_name: r.for_id !== m ? db.chars.find(x => x.id === r.for_id).name : null, candidates: candsJson(db, r.poste) })) } };
    },
    cdc_submit_vote: (db, a) => {
      const m = me(db) || err("Connecte-toi d'abord");
      if (db.game.vote_status !== "ouvert") err("Le vote n'est pas ouvert");
      if (Date.now() > new Date(db.game.vote_ends_at).getTime() + 10000) err("Le temps est écoulé : va voir le Gardien des Sceaux");
      cast(db, m, a.p_choices, false); return { ok: true };
    },
    cdc_claim_organizer: (db, a) => { if (String(a.p_code).toUpperCase() !== "TEST") err("Code du Gardien invalide"); db.devices[uid()] = { org: true }; return { ok: true }; },
    cdc_org_overview: db => {
      reqOrg(db);
      const voted = new Set(db.ballots.map(b => db.rights.find(r => r.id === b.right_id).voter_id));
      const voters = [...new Set(db.rights.map(r => r.voter_id))];
      return { server_now: new Date().toISOString(), game: db.game,
        characters: db.chars.map(c => ({ id: c.id, rank: c.rank, name: c.name, persona: c.persona || null, claimed: !!c.pin, locked: c.fails >= 5, test: !!c.test,
          devices: Object.values(db.devices).filter(d => d.character_id === c.id).length, desargente: c.desargente, charme_poste: c.charme_poste,
          voix: voix(db, c.id), goods: db.goods.filter(g => g.owner_id === c.id).length,
          rallie_par: (r => r ? { payeur_id: r.payeur_id, poste: r.poste } : null)(db.ral.find(r => r.rallie_id === c.id)),
          candidat: (db.cands.find(k => k.character_id === c.id) || {}).poste || null })),
        goods: db.goods.slice().sort((a, b) => a.name.localeCompare(b.name)), candidates: db.cands,
        vote: { rights: db.rights.length, voters: voters.length, voted: voted.size, missing: voters.filter(v => !voted.has(v)), rights_detail: db.rights, ballots: db.ballots },
        log: db.log.slice(0, 60) };
    },
    cdc_org_set_login_open: (db, a) => { reqOrg(db); db.game.login_open = !!a.p_open; log(db, a.p_open ? "connexion_ouverte" : "connexion_fermee"); },
    cdc_org_set_persona: (db, a) => { reqOrg(db); const c = db.chars.find(x => x.id === a.p_id); c.persona = (a.p_persona || "").trim().slice(0, 40) || null; log(db, "nom_personnage", { personnage: c.name, nom: c.persona }); },
    cdc_org_set_ended: (db, a) => { reqOrg(db); db.game.ended = !!a.p_ended; db.game.ended_at = a.p_ended ? (db.game.ended_at || new Date().toISOString()) : null; log(db, a.p_ended ? "partie_terminee" : "partie_rouverte"); },
    cdc_org_reset_game: (db) => { reqOrg(db); db.ballots = []; db.rights = []; db.ral = []; db.cands = []; Object.keys(db.devices).forEach(k => { if (!db.devices[k].org) delete db.devices[k]; }); db.goods.forEach(x => { if ("initial" in x) x.owner_id = x.initial; });
      db.chars.forEach(c => { c.pin = null; c.fails = 0; c.persona = null; c.desargente = false; c.charme_poste = null; c.test = false; });
      Object.assign(db.game, { vote_status: "ferme", login_open: false, started: false, ended: false, started_at: null, ended_at: null }); db.log = []; log(db, "remise_a_zero"); },
    cdc_org_set_started: (db, a) => { reqOrg(db); db.game.started_at = a.p_started ? ((db.game.started && db.game.started_at) || new Date().toISOString()) : null; if (!a.p_started) db.game.ended_at = null; db.game.started = !!a.p_started; log(db, a.p_started ? "partie_lancee" : "partie_en_attente"); },
    cdc_org_set_owner: (db, a) => { reqOrg(db); const g = db.goods.find(x => x.id === a.p_good); g.owner_id = a.p_owner; log(db, "bien", { bien: g.name, detenteur: a.p_owner ? db.chars.find(c => c.id === a.p_owner).name : "banque" }); },
    cdc_org_set_desargente: (db, a) => { reqOrg(db); db.chars.find(c => c.id === a.p_id).desargente = !!a.p_value; },
    cdc_org_set_charme: (db, a) => { reqOrg(db); db.chars.find(c => c.id === a.p_id).charme_poste = a.p_poste; },
    cdc_org_set_ralliement: (db, a) => {
      reqOrg(db);
      if (!a.p_payeur) { db.ral = db.ral.filter(r => r.rallie_id !== a.p_rallie); return; }
      if (db.ral.some(r => r.rallie_id === a.p_rallie)) err("Ce joueur a déjà été rallié : un seul contrat de ralliement par joueur");
      db.ral.push({ rallie_id: a.p_rallie, payeur_id: a.p_payeur, poste: a.p_poste }); log(db, "ralliement", { rallie: a.p_rallie, payeur: a.p_payeur, poste: a.p_poste });
    },
    cdc_org_set_candidate: (db, a) => { reqOrg(db); db.cands = db.cands.filter(k => k.character_id !== a.p_id); if (a.p_poste) db.cands.push({ character_id: a.p_id, poste: a.p_poste, caution_payee: true }); log(db, a.p_poste ? "candidature" : "candidature_retiree", { personnage: a.p_id, poste: a.p_poste }); },
    cdc_org_reset_pin: (db, a) => { reqOrg(db); const c = db.chars.find(x => x.id === a.p_id); c.pin = null; c.fails = 0; c.test = false; },
    cdc_org_set_test_players: (db, a) => { reqOrg(db); if (db.game.vote_status !== "ferme") throw new Error("Vote en cours : attends sa clôture");
      const ids = a.p_ids || []; if (ids.length > 5) throw new Error("5 joueurs test au maximum");
      db.chars.forEach(c => { if (c.test && !ids.includes(c.id)) { c.pin = null; c.test = false; } });
      db.chars.forEach(c => { if (ids.includes(c.id) && !c.test && !c.pin) { c.pin = "test-" + Math.random(); c.test = true; } });
      const n = db.chars.filter(c => c.test).length; log(db, "joueurs_test", { nombre: n }); return n; },
    cdc_org_open_vote: (db, a) => {
      reqOrg(db);
      if (db.game.vote_status !== "ferme") err("Le vote a déjà été ouvert");
      db.rights = [];
      for (const c of db.chars.filter(x => !x.desargente)) for (const p of P) {
        if (!candsJson(db, p).length) continue;
        const r = db.ral.find(x => x.rallie_id === c.id);
        const payeur = r && db.chars.find(x => x.id === r.payeur_id);
        db.rights.push({ id: db.nr++, for_id: c.id, voter_id: r && r.poste === p && !payeur.desargente ? r.payeur_id : c.id, poste: p, voix: voix(db, c.id) * (c.charme_poste === p ? 2 : 1) });
      }
      Object.assign(db.game, { vote_status: "ouvert", vote_seconds: a.p_seconds, vote_ends_at: new Date(Date.now() + a.p_seconds * 1000).toISOString() });
      log(db, "vote_ouvert", { secondes: a.p_seconds, droits: db.rights.length });
      return { rights: db.rights.length };
    },
    cdc_org_cast_vote: (db, a) => { reqOrg(db); if (db.game.vote_status !== "ouvert") err("Le vote n'est pas ouvert"); cast(db, a.p_voter, a.p_choices, true); return { ok: true }; },
    cdc_org_close_vote: db => { reqOrg(db); db.game.vote_status = "clos"; log(db, "vote_clos"); },
    cdc_org_extend_vote: (db, a) => { reqOrg(db); db.game.vote_ends_at = new Date(Math.max(Date.now(), new Date(db.game.vote_ends_at).getTime()) + a.p_seconds * 1000).toISOString(); },
    cdc_org_reset_vote: db => { reqOrg(db); db.rights = []; db.ballots = []; Object.assign(db.game, { vote_status: "ferme", vote_ends_at: null }); },
    cdc_org_import: (db, a) => { reqOrg(db); return { characters: a.p_characters.length, goods: a.p_goods.length, unknown_owners: [] }; }
  };
  window.CDC.rpc = async function (name, args) {
    await new Promise(r => setTimeout(r, 120));
    const db = load();
    const fn = F[name] || err("Fonction inconnue : " + name);
    const res = fn(db, args || {});
    save(db);
    return res === undefined ? null : JSON.parse(JSON.stringify(res));
  };
  window.supabase = window.supabase || {};
  window.CDC_MOCK = { reset: () => localStorage.removeItem(KEY), load, save };
})();
