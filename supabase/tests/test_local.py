"""Test local du schéma, sur un Postgres jetable (paquet pgserver), sans toucher à Supabase.

Usage : python supabase/tests/test_local.py   (avec pgserver et psycopg installés)
Simule Supabase : rôle « authenticated », auth.uid() lu dans les claims JWT de la session.
"""
import json
import pathlib
import sys
import tempfile
import uuid

import pgserver
import psycopg

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCHEMA = (ROOT / "supabase" / "schema.sql").read_text(encoding="utf-8").replace(
    "create extension if not exists pgcrypto with schema extensions;", "")

PREAMBLE = """
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;
create schema if not exists extensions;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid $$;
-- pgcrypto n'est pas livré avec pgserver : doublures en SQL pur (tests uniquement).
create or replace function extensions.gen_salt(text, int default 6) returns text language sql volatile as
$$ select 's' || md5(random()::text) $$;
create or replace function extensions.crypt(pw text, salt text) returns text language sql immutable as
$$ select left(salt, 33) || '$' || md5(left(salt, 33) || pw) $$;
create or replace function extensions.gen_random_bytes(int) returns bytea language sql volatile as
$$ select decode(md5(random()::text), 'hex') $$;
grant usage on schema auth, extensions, public to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
"""

ok = 0
fail = 0


def check(label, cond):
    global ok, fail
    if cond:
        ok += 1
        print("  ok  ", label)
    else:
        fail += 1
        print("  ÉCHEC", label)


def main():
    tmp = tempfile.mkdtemp(prefix="cdc_pg_")
    srv = pgserver.get_server(tmp, cleanup_mode="stop")
    uri = srv.get_uri()
    with psycopg.connect(uri, autocommit=True) as admin:
        admin.execute(PREAMBLE)
        admin.execute(SCHEMA)
        admin.execute(SCHEMA)  # ré-exécutable
        org_code = admin.execute("select org_code from cdc_game").fetchone()[0]
    print("Schéma installé deux fois sans erreur.")
    # Supabase (safeupdate) refuse delete/update sans where : contrôle statique du schéma.
    import re as _re
    _nus = [" ".join(m.group(0).split())[:60] for m in _re.finditer(r"\b(delete\s+from|update)\s+public\.\w+[^;]*;", SCHEMA, _re.I | _re.S)
            if not _re.search(r"\bwhere\b", m.group(0), _re.I)]
    check("aucun delete/update sans where (safeupdate de Supabase)", not _nus)
    if _nus: print("   ", _nus)

    def session(uid):
        conn = psycopg.connect(uri, autocommit=True)
        conn.execute("set role authenticated")
        conn.execute("select set_config('request.jwt.claims', %s, false)", (json.dumps({"sub": str(uid)}),))
        return conn

    def rpc(conn, fn, *args):
        ph = ", ".join(["%s"] * len(args))
        row = conn.execute(f"select public.{fn}({ph})", args).fetchone()
        return row[0] if row else None

    def err(conn, fn, *args):
        try:
            rpc(conn, fn, *args)
            return None
        except psycopg.Error as e:
            return e.diag.message_primary or str(e)

    org = session(uuid.uuid4())
    check("code Gardien faux refusé", err(org, "cdc_claim_organizer", "XXXX") is not None)
    rpc(org, "cdc_claim_organizer", org_code.lower())
    check("Gardien connecté : vue d'ensemble accessible", err(org, "cdc_org_overview") is None)
    try:
        org.execute("select * from cdc_ballots")
        check("table bulletins illisible en direct", False)
    except psycopg.Error:
        check("table bulletins illisible en direct", True)

    chars = [{"rank": i + 1, "name": n} for i, n in enumerate(["Aldric", "Berthe", "Cyprien", "Dame Odile", "Ernest", "Fanchon"])]
    goods = [
        {"name": "Manoir des Saules", "kind": "majeur", "value_po": 12, "owner": "Aldric"},
        {"name": "Boutique du drapier", "kind": "notable", "value_po": 6, "owner": "Aldric"},
        {"name": "Troupeau", "kind": "Notable", "value_po": 5, "owner": "Cyprien"},
        {"name": "Bijou", "kind": "mineur", "value_po": 3, "owner": "Inconnu"},
    ]
    res = rpc(org, "cdc_org_import", json.dumps(chars), json.dumps(goods), True)
    check("import : 6 personnages, 4 biens", res["characters"] == 6 and res["goods"] == 4)
    check("import : détenteur inconnu signalé", res["unknown_owners"] == ["Inconnu"])
    ov = rpc(org, "cdc_org_overview")
    by = {c["name"]: c for c in ov["characters"]}
    ids = {n: c["id"] for n, c in by.items()}
    check("voix Aldric = 1 + 2 + 1 = 4", by["Aldric"]["voix"] == 4)
    check("voix Cyprien = 2 (type en majuscule accepté)", by["Cyprien"]["voix"] == 2)

    # Connexion des joueurs
    pa = session(uuid.uuid4())
    lst = rpc(pa, "cdc_list_characters")
    check("liste des personnages visible avant connexion", len(lst["characters"]) == 6 and not lst["login_open"])
    check("connexion fermée avant le signal", "pas encore ouverte" in (err(pa, "cdc_login", ids["Aldric"], "1234") or ""))
    rpc(org, "cdc_org_set_login_open", True)
    check("code à 3 chiffres refusé", err(pa, "cdc_login", ids["Aldric"], "123") is not None)
    r = rpc(pa, "cdc_login", ids["Aldric"], "1234", "  Lady   Margaret ")
    check("première connexion Aldric", r["ok"] and r["first"])
    check("nom de personnage enregistré (espaces nettoyés)", rpc(pa, "cdc_get_my_state")["me"]["persona"] == "Lady Margaret")
    intrus = session(uuid.uuid4())
    r = rpc(intrus, "cdc_login", ids["Aldric"], "0000")
    check("mauvais code refusé", r["ok"] is False)
    pa2 = session(uuid.uuid4())
    check("Aldric sur un 2e téléphone avec son code", rpc(pa2, "cdc_login", ids["Aldric"], "1234")["ok"])
    # Berthe se connecte, puis un intrus épuise ses essais
    pb = session(uuid.uuid4())
    rpc(pb, "cdc_login", ids["Berthe"], "2222")
    for _ in range(5):
        rpc(intrus, "cdc_login", ids["Berthe"], "9999")
    check("blocage après 5 essais", "Trop d" in (err(pb, "cdc_login", ids["Berthe"], "2222") or ""))
    rpc(org, "cdc_org_reset_pin", ids["Berthe"])
    check("après remise à zéro, Berthe choisit un nouveau code", rpc(pb, "cdc_login", ids["Berthe"], "3333")["first"])
    check("joueur sans accès Gardien", "Gardien" in (err(pb, "cdc_org_overview") or ""))
    check("joueur ne peut pas changer un nom", err(pb, "cdc_org_set_persona", ids["Berthe"], "X") is not None)
    rpc(org, "cdc_org_set_persona", ids["Berthe"], "Dame Berthe")
    check("Gardien fixe un nom", rpc(pb, "cdc_get_my_state")["me"]["persona"] == "Dame Berthe")
    rpc(org, "cdc_org_set_persona", ids["Berthe"], "")
    check("Gardien efface un nom", rpc(pb, "cdc_get_my_state")["me"]["persona"] is None)
    check("joueur ne peut pas déplacer un bien", err(pb, "cdc_org_set_owner", ov["goods"][0]["id"], ids["Berthe"]) is not None)
    pc = session(uuid.uuid4()); rpc(pc, "cdc_login", ids["Cyprien"], "4444")
    pd = session(uuid.uuid4()); rpc(pd, "cdc_login", ids["Dame Odile"], "5555")
    pe = session(uuid.uuid4()); rpc(pe, "cdc_login", ids["Ernest"], "6666")

    # Déroulé de la partie
    rpc(org, "cdc_org_set_ralliement", ids["Berthe"], ids["Aldric"], "tresorier")
    check("un joueur n'est rallié qu'une fois",
          "déjà été rallié" in (err(org, "cdc_org_set_ralliement", ids["Berthe"], ids["Ernest"], "commandant") or ""))
    rpc(org, "cdc_org_set_charme", ids["Cyprien"], "commandant")
    rpc(org, "cdc_org_set_desargente", ids["Dame Odile"], True)
    for n, p in [("Ernest", "tresorier"), ("Fanchon", "tresorier"), ("Cyprien", "ceremonies"),
                 ("Dame Odile", "tresorier"), ("Berthe", "commandant")]:
        rpc(org, "cdc_org_set_candidate", ids[n], p)
    manoir = next(g["id"] for g in ov["goods"] if g["name"] == "Manoir des Saules")
    rpc(org, "cdc_org_set_owner", manoir, ids["Ernest"])  # vente : le manoir passe à Ernest
    ov = rpc(org, "cdc_org_overview")
    by = {c["name"]: c for c in ov["characters"]}
    check("vente : Aldric 2 voix, Ernest 3 voix", by["Aldric"]["voix"] == 2 and by["Ernest"]["voix"] == 3)

    st = rpc(pa, "cdc_get_my_state")
    check("avant le vote : pas de sections", st["vote"]["status"] == "ferme")
    check("partie pas lancée : écran d'attente", st["started"] is False)
    check("avant le vote : liste des candidats fournie au joueur", set(st.get("candidates") or {}) == {"tresorier", "commandant", "ceremonies"})
    check("joueur ne peut pas lancer la partie", err(pb, "cdc_org_set_started", True) is not None)
    rpc(org, "cdc_org_set_started", True)
    g1 = rpc(org, "cdc_org_overview")["game"]
    rpc(org, "cdc_org_set_started", True)
    g2 = rpc(org, "cdc_org_overview")["game"]
    check("minuteur : départ noté au lancement et gardé si on relance", g1["started_at"] is not None and g2["started_at"] == g1["started_at"])
    check("partie lancée par le Gardien", rpc(pa, "cdc_get_my_state")["started"] is True)
    opened = rpc(org, "cdc_org_open_vote", 120)
    check("vote ouvert : 5 votants (Odile désargentée exclue)", opened["voters"] == 5)
    check("désargenté : plus de changement de statut pendant le vote",
          err(org, "cdc_org_set_desargente", ids["Ernest"], True) is not None)

    st = rpc(pa, "cdc_get_my_state")
    secs = st["vote"]["sections"]
    check("Aldric : 3 sections + 1 déléguée", len(secs) == 4)
    deleg = [s for s in secs if s["for_name"]]
    check("section déléguée : trésorier pour Berthe", len(deleg) == 1 and deleg[0]["poste"] == "tresorier" and deleg[0]["for_name"] == "Berthe")
    tres = next(s for s in secs if s["poste"] == "tresorier" and not s["for_name"])
    check("candidat désargenté absent de la liste", sorted(c["name"] for c in tres["candidates"]) == ["Ernest", "Fanchon"])
    check("aucune voix ni résultat côté joueur", "voix" not in json.dumps(st) and "ballots" not in json.dumps(st))
    stb = rpc(pb, "cdc_get_my_state")
    check("Berthe (ralliée) : 2 sections seulement", sorted(s["poste"] for s in stb["vote"]["sections"]) == ["ceremonies", "commandant"])
    std = rpc(pd, "cdc_get_my_state")
    check("Odile désargentée : aucune section", std["vote"]["desargente"] and std["vote"]["sections"] == [])

    cand = lambda sec, name: next(c["id"] for c in sec["candidates"] if c["name"] == name)
    incomplete = [{"right_id": s["right_id"], "candidate_id": s["candidates"][0]["id"]} for s in secs[:3]]
    check("vote incomplet refusé", "chaque section" in (err(pa, "cdc_submit_vote", json.dumps(incomplete)) or ""))
    wrong = [{"right_id": s["right_id"], "candidate_id": ids["Dame Odile"]} for s in secs]
    check("candidat désargenté refusé", err(pa, "cdc_submit_vote", json.dumps(wrong)) is not None)
    choix = []
    for s in secs:
        if s["poste"] == "tresorier":
            choix.append({"right_id": s["right_id"], "candidate_id": cand(s, "Fanchon" if s["for_name"] else "Ernest")})
        else:
            choix.append({"right_id": s["right_id"], "candidate_id": s["candidates"][0]["id"]})
    check("vote d'Aldric enregistré", rpc(pa, "cdc_submit_vote", json.dumps(choix))["ok"])
    check("second envoi refusé", "déjà" in (err(pa2, "cdc_submit_vote", json.dumps(choix)) or ""))
    check("après envoi : vote terminé", rpc(pa2, "cdc_get_my_state")["vote"]["done"])

    # Plan B : le Gardien saisit le vote de Cyprien
    ov = rpc(org, "cdc_org_overview")
    rights_c = [r for r in ov["vote"]["rights_detail"] if r["voter_id"] == ids["Cyprien"]]
    check("Charme : Cyprien 2 voix doublées pour commandant",
          next(r["voix"] for r in rights_c if r["poste"] == "commandant") == 4)
    cands = {k["poste"]: [] for k in ov["candidates"]}
    for k in ov["candidates"]:
        if k["character_id"] != ids["Dame Odile"]:
            cands[k["poste"]].append(k["character_id"])
    rpc(org, "cdc_org_cast_vote", ids["Cyprien"],
        json.dumps([{"right_id": r["id"], "candidate_id": cands[r["poste"]][0]} for r in rights_c]))
    ov = rpc(org, "cdc_org_overview")
    check("suivi : 2 votants sur 5", ov["vote"]["voted"] == 2 and ov["vote"]["voters"] == 5)
    check("saisie Gardien marquée", sum(1 for b in ov["vote"]["ballots"] if b["by_org"]) == 3)

    # Chrono écoulé
    with psycopg.connect(uri, autocommit=True) as admin:
        admin.execute("update cdc_game set vote_ends_at = now() - interval '1 minute'")
    stb = rpc(pb, "cdc_get_my_state")
    late = [{"right_id": s["right_id"], "candidate_id": s["candidates"][0]["id"]} for s in stb["vote"]["sections"]]
    check("envoi après le chrono refusé", "écoulé" in (err(pb, "cdc_submit_vote", json.dumps(late)) or ""))
    rpc(org, "cdc_org_extend_vote", 30)
    check("après prolongation, Berthe vote", rpc(pb, "cdc_submit_vote", json.dumps(late))["ok"])
    rpc(org, "cdc_org_close_vote")
    ste = rpc(pe, "cdc_get_my_state")
    choix_e = [{"right_id": s["right_id"], "candidate_id": s["candidates"][0]["id"]} for s in ste["vote"]["sections"]]
    check("vote clos : envoi joueur refusé", err(pe, "cdc_submit_vote", json.dumps(choix_e)) is not None)

    # Total trésorier : Aldric 2 voix -> Ernest ; Aldric pour Berthe 1 voix -> Fanchon ; Cyprien 2 voix -> premier candidat
    ov = rpc(org, "cdc_org_overview")
    rights = {r["id"]: r for r in ov["vote"]["rights_detail"]}
    total = {}
    for b in ov["vote"]["ballots"]:
        r = rights[b["right_id"]]
        total.setdefault(r["poste"], {}).setdefault(b["candidate_id"], 0)
        total[r["poste"]][b["candidate_id"]] += r["voix"]
    check("décompte trésorier cohérent (5 voix au total)", sum(total["tresorier"].values()) == 5)

    rpc(org, "cdc_org_reset_vote")
    check("remise à zéro du vote", rpc(org, "cdc_org_overview")["vote"]["rights"] == 0)

    # Fin de partie
    check("joueur ne peut pas terminer la partie", err(pa, "cdc_org_set_ended", True) is not None)
    rpc(org, "cdc_org_set_ended", True)
    check("minuteur : figé à la fin de partie", rpc(org, "cdc_org_overview")["game"]["ended_at"] is not None)
    check("partie terminée vue du joueur", rpc(pa, "cdc_get_my_state")["ended"] is True)
    check("partie terminée vue sans connexion", rpc(session(uuid.uuid4()), "cdc_get_my_state")["ended"] is True)

    # Remise à zéro de la partie : biens rendus à leur détenteur de départ, tout le reste effacé
    ov = rpc(org, "cdc_org_overview")
    g0 = ov["goods"][0]
    autre = next(c["id"] for c in ov["characters"] if c["id"] != g0["owner_id"])
    rpc(org, "cdc_org_set_owner", g0["id"], autre)
    rpc(org, "cdc_org_set_candidate", ids["Aldric"], "tresorier")
    # Mode test : joueurs fictifs
    pris = next(c["id"] for c in ov["characters"] if c["claimed"])
    libres = [c["id"] for c in ov["characters"] if c["id"] != pris][-2:]
    for i in libres: rpc(org, "cdc_org_reset_pin", i)
    check("joueur ne peut pas créer de joueurs test", err(pa, "cdc_org_set_test_players", [libres[0]]) is not None)
    check("joueurs test : 5 au maximum", err(org, "cdc_org_set_test_players", [libres[0]] * 6) is not None)
    n = rpc(org, "cdc_org_set_test_players", libres + [pris])
    cs = {c["id"]: c for c in rpc(org, "cdc_org_overview")["characters"]}
    check("joueurs test : connectés et marqués, vrai joueur intact", n == 2 and all(cs[i]["claimed"] and cs[i]["test"] for i in libres) and not cs[pris]["test"])
    rpc(org, "cdc_org_set_test_players", libres[:1])
    cs = {c["id"]: c for c in rpc(org, "cdc_org_overview")["characters"]}
    check("joueurs test : sélection remplacée", cs[libres[0]]["test"] and not cs[libres[1]]["test"] and not cs[libres[1]]["claimed"])
    check("joueur ne peut pas remettre à zéro", err(pa, "cdc_org_reset_game") is not None)
    rpc(org, "cdc_org_reset_game")
    ov = rpc(org, "cdc_org_overview")
    g = ov["game"]
    check("remise à zéro : minuteur effacé", g["started_at"] is None and g["ended_at"] is None)
    check("remise à zéro : drapeaux baissés", not g["login_open"] and not g["started"] and not g["ended"] and g["vote_status"] == "ferme")
    check("remise à zéro : personnages et biens gardés", len(ov["characters"]) == 6 and len(ov["goods"]) == 4)
    check("remise à zéro : bien rendu à son détenteur", next(x for x in ov["goods"] if x["id"] == g0["id"])["owner_id"] == g0["owner_id"])
    check("remise à zéro : codes, noms, candidatures, ralliements effacés",
          not any(c["claimed"] or c["test"] or c["persona"] or c["candidat"] or c["rallie_par"] or c["desargente"] or c["charme_poste"] for c in ov["characters"]))
    check("remise à zéro : joueur déconnecté", rpc(pa, "cdc_get_my_state")["me"] is None)
    check("remise à zéro : Gardien toujours connecté, journal vidé", [l["kind"] for l in ov["log"]] == ["remise_a_zero"])

    print(f"\n{ok} vérifications réussies, {fail} en échec.")
    srv.cleanup()
    sys.exit(1 if fail else 0)


if __name__ == "__main__":
    main()
