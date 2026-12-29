-- =====================================================================
-- Le Conseil de la Cité — compagnon de jeu, schéma Supabase v0.1
-- Projet Supabase dédié « conseil-de-la-cite ». Tables et fonctions préfixées
-- « cdc_ » (fonctions internes « cdc__ »).
-- Ré-exécutable : les tables existantes sont conservées, les fonctions
-- et les droits sont remplacés.
-- Supabase (extension safeupdate) refuse tout delete/update sans where via l'API :
-- toujours écrire « where true » quand on vise toutes les lignes.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

-- Une seule partie à la fois (id = 1).
create table if not exists public.cdc_game (
  id int primary key default 1 check (id = 1),
  login_open boolean not null default false,          -- connexion des joueurs ouverte au signal du Gardien
  vote_status text not null default 'ferme'
    check (vote_status in ('ferme', 'ouvert', 'clos')),
  vote_seconds int not null default 120 check (vote_seconds between 30 and 900),
  vote_opened_at timestamptz,
  vote_ends_at timestamptz,
  org_code text not null,
  updated_at timestamptz not null default now()
);
-- Ajouts (ré-exécutable sur une base existante).
alter table public.cdc_game add column if not exists started boolean not null default false;  -- partie lancée par le Gardien
alter table public.cdc_game add column if not exists ended boolean not null default false;    -- partie terminée par le Gardien
alter table public.cdc_game add column if not exists started_at timestamptz;  -- début réel de la partie (minuteur du Gardien)
alter table public.cdc_game add column if not exists ended_at timestamptz;    -- fin de la partie (minuteur figé)

-- Les personnages de la soirée (importés avant le jeu).
create table if not exists public.cdc_characters (
  id uuid primary key default gen_random_uuid(),
  rank int,
  name text not null unique check (length(trim(name)) between 1 and 60),
  pin_hash text,                                       -- code à 4 chiffres choisi par le joueur
  pin_failures int not null default 0,
  claimed_at timestamptz,
  desargente boolean not null default false,           -- assassiné : ne vote plus, plus candidat
  charme_poste text check (charme_poste in ('tresorier', 'commandant', 'ceremonies')),
  created_at timestamptz not null default now()
);
-- Nom de personnage facultatif choisi par le joueur (« Lady Margaret »), en plus du rôle.
alter table public.cdc_characters add column if not exists persona text check (persona is null or length(persona) between 1 and 40);
alter table public.cdc_characters add column if not exists test_player boolean not null default false;  -- joueur fictif du mode test

-- Lien entre une session anonyme Supabase (un téléphone ou l'ordinateur du Gardien) et un personnage.
create table if not exists public.cdc_devices (
  auth_uid uuid primary key,
  character_id uuid references public.cdc_characters(id) on delete cascade,
  is_organizer boolean not null default false,
  linked_at timestamptz not null default now()
);

-- Les biens (cartes titres de propriété) et leur détenteur, tenus par le Gardien seul.
create table if not exists public.cdc_goods (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  kind text not null default 'mineur' check (kind in ('mineur', 'notable', 'majeur')),
  influence int not null default 0 check (influence between 0 and 10),
  value_po int,
  owner_id uuid references public.cdc_characters(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Propriétaire à l'import : la remise à zéro rend chaque bien à son premier détenteur.
do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'cdc_goods' and column_name = 'initial_owner_id') then
    alter table public.cdc_goods add column initial_owner_id uuid references public.cdc_characters(id) on delete set null;
    update public.cdc_goods set initial_owner_id = owner_id where true;
  end if;
end $$;

-- Contrat de ralliement : un joueur ne peut être rallié qu'une fois.
create table if not exists public.cdc_ralliements (
  rallie_id uuid primary key references public.cdc_characters(id) on delete cascade,
  payeur_id uuid not null references public.cdc_characters(id) on delete cascade,
  poste text not null check (poste in ('tresorier', 'commandant', 'ceremonies')),
  created_at timestamptz not null default now(),
  check (rallie_id <> payeur_id)
);

-- Candidatures : un seul poste par candidat.
create table if not exists public.cdc_candidates (
  character_id uuid primary key references public.cdc_characters(id) on delete cascade,
  poste text not null check (poste in ('tresorier', 'commandant', 'ceremonies')),
  caution_payee boolean not null default true,
  created_at timestamptz not null default now()
);

-- Droits de vote figés à l'ouverture du vote : pour chaque joueur et chaque poste,
-- qui dépose le vote (lui-même, ou le payeur d'un ralliement) et avec combien de voix.
create table if not exists public.cdc_vote_rights (
  id bigint generated always as identity primary key,
  for_id uuid not null references public.cdc_characters(id) on delete cascade,
  voter_id uuid not null references public.cdc_characters(id) on delete cascade,
  poste text not null check (poste in ('tresorier', 'commandant', 'ceremonies')),
  voix int not null check (voix >= 1),
  unique (for_id, poste)
);

-- Bulletins : un par droit, définitif.
create table if not exists public.cdc_ballots (
  right_id bigint primary key references public.cdc_vote_rights(id) on delete cascade,
  candidate_id uuid not null references public.cdc_characters(id) on delete cascade,
  cast_at timestamptz not null default now(),
  cast_by_org boolean not null default false
);

create table if not exists public.cdc_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null,
  detail jsonb
);

insert into public.cdc_game(id, org_code)
values (1, upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8)))
on conflict (id) do nothing;

-- Aucune lecture ni écriture directe : tout passe par les fonctions ci-dessous.
do $$
declare t text;
begin
  foreach t in array array['cdc_game','cdc_characters','cdc_devices','cdc_goods','cdc_ralliements',
                           'cdc_candidates','cdc_vote_rights','cdc_ballots','cdc_log']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Outils internes
-- ---------------------------------------------------------------------

create or replace function public.cdc__my_character()
returns uuid language sql stable security definer
set search_path = public
as $$ select character_id from public.cdc_devices where auth_uid = auth.uid() $$;

create or replace function public.cdc__is_org()
returns boolean language sql stable security definer
set search_path = public
as $$ select coalesce((select is_organizer from public.cdc_devices where auth_uid = auth.uid()), false) $$;

create or replace function public.cdc__require_org()
returns void language plpgsql stable security definer
set search_path = public
as $$
begin
  if not public.cdc__is_org() then raise exception 'Accès réservé au Gardien des Sceaux'; end if;
end $$;

create or replace function public.cdc__log(p_kind text, p_detail jsonb default null)
returns void language sql security definer
set search_path = public
as $$ insert into public.cdc_log(kind, detail) values (p_kind, p_detail) $$;

create or replace function public.cdc__poste_ok(p text)
returns text language plpgsql immutable
as $$
begin
  if p is null or p not in ('tresorier', 'commandant', 'ceremonies') then
    raise exception 'Poste inconnu : %', coalesce(p, '(vide)');
  end if;
  return p;
end $$;

-- Voix d'un joueur maintenant : 1 + influence des biens qu'il détient (règle 4.2).
create or replace function public.cdc__voix(p_id uuid)
returns int language sql stable security definer
set search_path = public
as $$ select 1 + coalesce((select sum(influence) from public.cdc_goods where owner_id = p_id), 0)::int $$;

create or replace function public.cdc__require_no_vote()
returns void language plpgsql stable security definer
set search_path = public
as $$
begin
  if (select vote_status from public.cdc_game where id = 1) = 'ouvert' then
    raise exception 'Impossible pendant le vote';
  end if;
end $$;

-- Candidats retenus pour un poste : les candidats non désargentés.
create or replace function public.cdc__candidates_json(p_poste text)
returns json language sql stable security definer
set search_path = public
as $$
  select coalesce(json_agg(json_build_object('id', c.id, 'name', c.name, 'persona', c.persona) order by c.name), '[]'::json)
    from public.cdc_candidates k join public.cdc_characters c on c.id = k.character_id
   where k.poste = p_poste and not c.desargente
$$;

-- Enregistre les choix d'un votant (tous ses droits en une fois, définitif).
create or replace function public.cdc__cast(p_voter uuid, p_choices jsonb, p_by_org boolean)
returns int language plpgsql volatile security definer
set search_path = public
as $$
declare
  v_expected int;
  v_given int;
  r record;
  v_n int := 0;
begin
  select count(*) into v_expected from public.cdc_vote_rights where voter_id = p_voter;
  if v_expected = 0 then raise exception 'Ce joueur n''a pas de vote à déposer'; end if;
  if exists (select 1 from public.cdc_ballots b join public.cdc_vote_rights vr on vr.id = b.right_id
              where vr.voter_id = p_voter) then
    raise exception 'Vote déjà enregistré';
  end if;
  if p_choices is null or jsonb_typeof(p_choices) <> 'array' then raise exception 'Vote incomplet'; end if;
  select count(distinct (e->>'right_id')) into v_given from jsonb_array_elements(p_choices) e;
  if v_given <> v_expected or jsonb_array_length(p_choices) <> v_expected then
    raise exception 'Choisis un candidat dans chaque section';
  end if;
  for r in
    select vr.id, vr.poste, (e->>'candidate_id')::uuid as cand
      from jsonb_array_elements(p_choices) e
      left join public.cdc_vote_rights vr on vr.id = (e->>'right_id')::bigint and vr.voter_id = p_voter
  loop
    if r.id is null then raise exception 'Section de vote invalide'; end if;
    if not exists (select 1 from public.cdc_candidates k join public.cdc_characters c on c.id = k.character_id
                    where k.character_id = r.cand and k.poste = r.poste and not c.desargente) then
      raise exception 'Candidat invalide pour ce poste';
    end if;
    insert into public.cdc_ballots(right_id, candidate_id, cast_by_org) values (r.id, r.cand, p_by_org);
    v_n := v_n + 1;
  end loop;
  perform public.cdc__log(case when p_by_org then 'vote_saisi_mj' else 'vote' end,
                          jsonb_build_object('votant', p_voter));
  return v_n;
end $$;

-- ---------------------------------------------------------------------
-- Côté joueur
-- ---------------------------------------------------------------------

-- Liste des personnages pour se connecter (nom et « déjà pris » seulement).
create or replace function public.cdc_list_characters()
returns json language sql stable security definer
set search_path = public
as $$
  select json_build_object(
    'login_open', (select login_open from public.cdc_game where id = 1),
    'characters', coalesce((select json_agg(json_build_object('id', id, 'name', name, 'persona', persona, 'claimed', pin_hash is not null)
                                            order by name) from public.cdc_characters), '[]'::json))
$$;

-- Première connexion : le joueur choisit son code. Ensuite : il le retape sur un autre téléphone.
drop function if exists public.cdc_login(uuid, text);
create or replace function public.cdc_login(p_character uuid, p_pin text, p_persona text default null)
returns json language plpgsql volatile security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  c public.cdc_characters;
  v_first boolean := false;
begin
  if v_uid is null then raise exception 'Session requise'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then raise exception 'Le code doit faire 4 chiffres'; end if;
  select * into c from public.cdc_characters where id = p_character for update;
  if not found then raise exception 'Personnage introuvable'; end if;
  if c.pin_failures >= 5 then
    raise exception 'Trop d''essais : va voir le Gardien des Sceaux avec ta fiche';
  end if;
  if c.pin_hash is null then
    if not (select login_open from public.cdc_game where id = 1) then
      raise exception 'La connexion n''est pas encore ouverte : attends le signal du Gardien';
    end if;
    update public.cdc_characters
       set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 6)), claimed_at = now(), pin_failures = 0,
           persona = coalesce(nullif(left(regexp_replace(trim(coalesce(p_persona, '')), '\s+', ' ', 'g'), 40), ''), persona)
     where id = c.id;
    v_first := true;
  elsif c.pin_hash <> extensions.crypt(p_pin, c.pin_hash) then
    update public.cdc_characters set pin_failures = pin_failures + 1 where id = c.id;
    perform public.cdc__log('code_faux', jsonb_build_object('personnage', c.name));
    return json_build_object('ok', false, 'error', 'Code incorrect',
                             'left', greatest(0, 4 - c.pin_failures));
  else
    update public.cdc_characters set pin_failures = 0 where id = c.id;
  end if;
  insert into public.cdc_devices(auth_uid, character_id, is_organizer) values (v_uid, c.id, false)
  on conflict (auth_uid) do update set character_id = excluded.character_id, linked_at = now();
  perform public.cdc__log(case when v_first then 'premiere_connexion' else 'connexion' end,
                          jsonb_build_object('personnage', c.name));
  return json_build_object('ok', true, 'first', v_first, 'name', c.name);
end $$;

create or replace function public.cdc_logout()
returns void language sql volatile security definer
set search_path = public
as $$ update public.cdc_devices set character_id = null where auth_uid = auth.uid() $$;

-- État du joueur : qui il est et, pendant le vote, ses sections. Jamais de résultats ni de voix.
create or replace function public.cdc_get_my_state()
returns json language plpgsql stable security definer
set search_path = public
as $$
declare
  g public.cdc_game;
  v_me uuid := public.cdc__my_character();
  c public.cdc_characters;
  v_sections json;
  v_done boolean;
begin
  select * into g from public.cdc_game where id = 1;
  if v_me is null then
    return json_build_object('server_now', now(), 'login_open', g.login_open, 'started', g.started, 'ended', g.ended, 'me', null,
                             'vote', json_build_object('status', g.vote_status));
  end if;
  select * into c from public.cdc_characters where id = v_me;
  if g.vote_status = 'ferme' then
    return json_build_object('server_now', now(), 'login_open', g.login_open, 'started', g.started, 'ended', g.ended,
                             'me', json_build_object('id', c.id, 'name', c.name, 'persona', c.persona),
                             'vote', json_build_object('status', 'ferme'),
                             -- Candidats déclarés, pour les présenter avant le vote (jamais de voix).
                             'candidates', json_build_object('tresorier', public.cdc__candidates_json('tresorier'),
                                                             'commandant', public.cdc__candidates_json('commandant'),
                                                             'ceremonies', public.cdc__candidates_json('ceremonies')));
  end if;
  select coalesce(json_agg(json_build_object(
           'right_id', vr.id, 'poste', vr.poste,
           'for_name', case when vr.for_id <> v_me then coalesce(f.persona || ' · ', '') || f.name end,
           'candidates', public.cdc__candidates_json(vr.poste))
         order by array_position(array['tresorier','commandant','ceremonies'], vr.poste), vr.for_id <> v_me), '[]'::json)
    into v_sections
    from public.cdc_vote_rights vr join public.cdc_characters f on f.id = vr.for_id
   where vr.voter_id = v_me;
  select exists (select 1 from public.cdc_ballots b join public.cdc_vote_rights vr on vr.id = b.right_id
                  where vr.voter_id = v_me) into v_done;
  return json_build_object(
    'server_now', now(), 'login_open', g.login_open, 'started', g.started, 'ended', g.ended,
    'me', json_build_object('id', c.id, 'name', c.name, 'persona', c.persona),
    'vote', json_build_object('status', g.vote_status, 'ends_at', g.vote_ends_at,
                              'desargente', c.desargente, 'done', v_done,
                              'sections', case when v_done then '[]'::json else v_sections end));
end $$;

-- Envoi du vote par le joueur : une seule fois, pendant le chrono (10 s de tolérance réseau).
create or replace function public.cdc_submit_vote(p_choices jsonb)
returns json language plpgsql volatile security definer
set search_path = public
as $$
declare
  g public.cdc_game;
  v_me uuid := public.cdc__my_character();
begin
  if v_me is null then raise exception 'Connecte-toi d''abord'; end if;
  select * into g from public.cdc_game where id = 1;
  if g.vote_status <> 'ouvert' then raise exception 'Le vote n''est pas ouvert'; end if;
  if now() > g.vote_ends_at + interval '10 seconds' then
    raise exception 'Le temps est écoulé : va voir le Gardien des Sceaux';
  end if;
  perform pg_advisory_xact_lock(hashtext('cdc_vote_' || v_me::text));
  perform public.cdc__cast(v_me, p_choices, false);
  return json_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------
-- Côté Gardien des Sceaux
-- ---------------------------------------------------------------------

create or replace function public.cdc_claim_organizer(p_code text)
returns json language plpgsql volatile security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Session requise'; end if;
  if not exists (select 1 from public.cdc_game where id = 1 and org_code = upper(trim(coalesce(p_code, '')))) then
    raise exception 'Code du Gardien invalide';
  end if;
  insert into public.cdc_devices(auth_uid, is_organizer) values (v_uid, true)
  on conflict (auth_uid) do update set is_organizer = true, linked_at = now();
  perform public.cdc__log('gardien_connecte', null);
  return json_build_object('ok', true);
end $$;

create or replace function public.cdc_org_overview()
returns json language plpgsql stable security definer
set search_path = public
as $$
declare g public.cdc_game;
begin
  perform public.cdc__require_org();
  select * into g from public.cdc_game where id = 1;
  return json_build_object(
    'server_now', now(),
    'game', json_build_object('login_open', g.login_open, 'started', g.started, 'ended', g.ended, 'vote_status', g.vote_status,
                              'started_at', g.started_at, 'ended_at', g.ended_at,
                              'vote_seconds', g.vote_seconds, 'vote_opened_at', g.vote_opened_at,
                              'vote_ends_at', g.vote_ends_at),
    'characters', (
      select coalesce(json_agg(json_build_object(
               'id', c.id, 'rank', c.rank, 'name', c.name, 'persona', c.persona,
               'claimed', c.pin_hash is not null, 'locked', c.pin_failures >= 5, 'test', c.test_player,
               'devices', (select count(*) from public.cdc_devices d where d.character_id = c.id),
               'desargente', c.desargente, 'charme_poste', c.charme_poste,
               'voix', public.cdc__voix(c.id),
               'goods', (select count(*) from public.cdc_goods x where x.owner_id = c.id),
               'rallie_par', (select json_build_object('payeur_id', r.payeur_id, 'poste', r.poste)
                                from public.cdc_ralliements r where r.rallie_id = c.id),
               'candidat', (select k.poste from public.cdc_candidates k where k.character_id = c.id))
             order by c.rank nulls last, c.name), '[]'::json)
        from public.cdc_characters c),
    'goods', (
      select coalesce(json_agg(json_build_object('id', x.id, 'name', x.name, 'kind', x.kind,
               'influence', x.influence, 'value_po', x.value_po, 'owner_id', x.owner_id)
             order by x.name), '[]'::json)
        from public.cdc_goods x),
    'candidates', (
      select coalesce(json_agg(json_build_object('character_id', k.character_id, 'poste', k.poste,
               'caution_payee', k.caution_payee) order by k.created_at), '[]'::json)
        from public.cdc_candidates k),
    'vote', json_build_object(
      'rights', (select count(*) from public.cdc_vote_rights),
      'voters', (select count(distinct voter_id) from public.cdc_vote_rights),
      'voted', (select count(distinct vr.voter_id) from public.cdc_ballots b
                  join public.cdc_vote_rights vr on vr.id = b.right_id),
      'missing', (select coalesce(json_agg(distinct vr.voter_id), '[]'::json) from public.cdc_vote_rights vr
                   where not exists (select 1 from public.cdc_ballots b join public.cdc_vote_rights v2
                                       on v2.id = b.right_id where v2.voter_id = vr.voter_id)),
      'rights_detail', (select coalesce(json_agg(json_build_object('id', vr.id, 'voter_id', vr.voter_id,
                          'for_id', vr.for_id, 'poste', vr.poste, 'voix', vr.voix) order by vr.id), '[]'::json)
                          from public.cdc_vote_rights vr),
      'ballots', (select coalesce(json_agg(json_build_object('right_id', b.right_id, 'candidate_id', b.candidate_id,
                    'cast_at', b.cast_at, 'by_org', b.cast_by_org) order by b.cast_at), '[]'::json)
                    from public.cdc_ballots b)),
    'log', (select coalesce(json_agg(x order by x.id desc), '[]'::json)
              from (select id, at, kind, detail from public.cdc_log order by id desc limit 60) x));
end $$;

create or replace function public.cdc_org_set_login_open(p_open boolean)
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  update public.cdc_game set login_open = coalesce(p_open, false), updated_at = now() where id = 1;
  perform public.cdc__log(case when p_open then 'connexion_ouverte' else 'connexion_fermee' end, null);
end $$;

-- Lancement de la partie : les joueurs connectés quittent l'écran d'attente.
create or replace function public.cdc_org_set_started(p_started boolean)
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  -- Le minuteur part au lancement ; « Remettre en attente » le remet à zéro.
  update public.cdc_game set started = coalesce(p_started, false),
         started_at = case when coalesce(p_started, false) then coalesce(case when started then started_at end, now()) end,
         ended_at = case when coalesce(p_started, false) then ended_at end,
         updated_at = now() where id = 1;
  perform public.cdc__log(case when p_started then 'partie_lancee' else 'partie_en_attente' end, null);
end $$;

-- Fin de la partie : les joueurs voient l'écran de clôture.
create or replace function public.cdc_org_set_ended(p_ended boolean)
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  perform public.cdc__require_no_vote();
  update public.cdc_game set ended = coalesce(p_ended, false),
         ended_at = case when coalesce(p_ended, false) then coalesce(ended_at, now()) end, updated_at = now() where id = 1;
  perform public.cdc__log(case when p_ended then 'partie_terminee' else 'partie_rouverte' end, null);
end $$;

-- Remise à zéro (après un test) : mêmes personnages et mêmes biens qu'à l'import, tout le reste effacé :
-- codes, noms, téléphones des joueurs, candidatures, ralliements, Charme, désargentés, votes et journal.
create or replace function public.cdc_org_reset_game()
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  delete from public.cdc_ballots where true;
  delete from public.cdc_vote_rights where true;
  delete from public.cdc_ralliements where true;
  delete from public.cdc_candidates where true;
  delete from public.cdc_devices where not is_organizer;
  update public.cdc_characters set pin_hash = null, pin_failures = 0, claimed_at = null, persona = null,
                                   desargente = false, charme_poste = null, test_player = false where true;
  update public.cdc_goods set owner_id = initial_owner_id, updated_at = now() where owner_id is distinct from initial_owner_id;
  update public.cdc_game set vote_status = 'ferme', vote_opened_at = null, vote_ends_at = null,
                             login_open = false, started = false, ended = false, started_at = null, ended_at = null, updated_at = now() where id = 1;
  delete from public.cdc_log where true;
  perform public.cdc__log('remise_a_zero', null);
end $$;

-- Import de la préparation (Google Sheet ou fichier). p_replace = repartir de zéro.
-- p_characters : [{rank, name}] ; p_goods : [{name, kind, influence, value_po, owner}] (owner = nom du personnage).
create or replace function public.cdc_org_import(p_characters jsonb, p_goods jsonb, p_replace boolean)
returns json language plpgsql volatile security definer
set search_path = public
as $$
declare
  e jsonb;
  v_owner uuid;
  v_kind text;
  v_nc int := 0;
  v_ng int := 0;
  v_missing text[] := '{}';
begin
  perform public.cdc__require_org();
  perform public.cdc__require_no_vote();
  if p_replace then
    delete from public.cdc_ballots where true;
    delete from public.cdc_vote_rights where true;
    delete from public.cdc_goods where true;
    delete from public.cdc_characters where true;  -- appareils, ralliements, candidatures suivent (cascade)
    update public.cdc_game set vote_status = 'ferme', vote_opened_at = null, vote_ends_at = null,
                               login_open = false, started = false, ended = false, started_at = null, ended_at = null, updated_at = now() where id = 1;
  end if;
  for e in select * from jsonb_array_elements(coalesce(p_characters, '[]'::jsonb)) loop
    if coalesce(trim(e->>'name'), '') = '' then continue; end if;
    insert into public.cdc_characters(rank, name)
    values (nullif(e->>'rank', '')::int, trim(e->>'name'))
    on conflict (name) do update set rank = coalesce(excluded.rank, public.cdc_characters.rank);
    v_nc := v_nc + 1;
  end loop;
  for e in select * from jsonb_array_elements(coalesce(p_goods, '[]'::jsonb)) loop
    if coalesce(trim(e->>'name'), '') = '' then continue; end if;
    v_kind := lower(coalesce(nullif(trim(e->>'kind'), ''), 'mineur'));
    if v_kind not in ('mineur', 'notable', 'majeur') then v_kind := 'mineur'; end if;
    v_owner := null;
    if coalesce(trim(e->>'owner'), '') <> '' then
      select id into v_owner from public.cdc_characters where lower(name) = lower(trim(e->>'owner'));
      if v_owner is null then v_missing := v_missing || (trim(e->>'owner')); end if;
    end if;
    insert into public.cdc_goods(name, kind, influence, value_po, owner_id, initial_owner_id)
    values (trim(e->>'name'), v_kind,
            coalesce(nullif(e->>'influence', '')::int,
                     case v_kind when 'notable' then 1 when 'majeur' then 2 else 0 end),
            nullif(e->>'value_po', '')::int, v_owner, v_owner)
    on conflict (name) do update set kind = excluded.kind, influence = excluded.influence, value_po = excluded.value_po,
                                    owner_id = excluded.owner_id, initial_owner_id = excluded.owner_id, updated_at = now();
    v_ng := v_ng + 1;
  end loop;
  perform public.cdc__log('import', jsonb_build_object('personnages', v_nc, 'biens', v_ng, 'remplacement', p_replace));
  return json_build_object('characters', v_nc, 'goods', v_ng, 'unknown_owners', to_json(v_missing));
end $$;

create or replace function public.cdc_org_set_owner(p_good uuid, p_owner uuid)
returns void language plpgsql volatile security definer
set search_path = public
as $$
declare v_good text; v_name text;
begin
  perform public.cdc__require_org();
  update public.cdc_goods set owner_id = p_owner, updated_at = now() where id = p_good returning name into v_good;
  if v_good is null then raise exception 'Bien introuvable'; end if;
  select name into v_name from public.cdc_characters where id = p_owner;
  perform public.cdc__log('bien', jsonb_build_object('bien', v_good, 'detenteur', coalesce(v_name, 'banque')));
end $$;

create or replace function public.cdc_org_set_desargente(p_id uuid, p_value boolean)
returns void language plpgsql volatile security definer
set search_path = public
as $$
declare v_name text;
begin
  perform public.cdc__require_org();
  perform public.cdc__require_no_vote();
  update public.cdc_characters set desargente = coalesce(p_value, false) where id = p_id returning name into v_name;
  if v_name is null then raise exception 'Personnage introuvable'; end if;
  perform public.cdc__log(case when p_value then 'desargente' else 'desargente_annule' end,
                          jsonb_build_object('personnage', v_name));
end $$;

create or replace function public.cdc_org_set_charme(p_id uuid, p_poste text)
returns void language plpgsql volatile security definer
set search_path = public
as $$
declare v_name text;
begin
  perform public.cdc__require_org();
  perform public.cdc__require_no_vote();
  if p_poste is not null then perform public.cdc__poste_ok(p_poste); end if;
  update public.cdc_characters set charme_poste = p_poste where id = p_id returning name into v_name;
  if v_name is null then raise exception 'Personnage introuvable'; end if;
  perform public.cdc__log('charme', jsonb_build_object('personnage', v_name, 'poste', p_poste));
end $$;

-- Contrat de ralliement : p_payeur null = retirer le contrat.
create or replace function public.cdc_org_set_ralliement(p_rallie uuid, p_payeur uuid, p_poste text)
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  perform public.cdc__require_no_vote();
  if p_payeur is null then
    delete from public.cdc_ralliements where rallie_id = p_rallie;
    perform public.cdc__log('ralliement_retire', jsonb_build_object('rallie', p_rallie));
    return;
  end if;
  perform public.cdc__poste_ok(p_poste);
  if p_payeur = p_rallie then raise exception 'Un joueur ne peut pas se rallier lui-même'; end if;
  if exists (select 1 from public.cdc_ralliements where rallie_id = p_rallie) then
    raise exception 'Ce joueur a déjà été rallié : un seul contrat de ralliement par joueur';
  end if;
  insert into public.cdc_ralliements(rallie_id, payeur_id, poste) values (p_rallie, p_payeur, p_poste);
  perform public.cdc__log('ralliement', jsonb_build_object('rallie', p_rallie, 'payeur', p_payeur, 'poste', p_poste));
end $$;

-- Candidature (caution payée au Gardien). p_poste null = retirer la candidature.
create or replace function public.cdc_org_set_candidate(p_id uuid, p_poste text)
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  perform public.cdc__require_no_vote();
  if p_poste is null then
    delete from public.cdc_candidates where character_id = p_id;
    perform public.cdc__log('candidature_retiree', jsonb_build_object('personnage', p_id));
    return;
  end if;
  perform public.cdc__poste_ok(p_poste);
  insert into public.cdc_candidates(character_id, poste) values (p_id, p_poste)
  on conflict (character_id) do update set poste = excluded.poste;
  perform public.cdc__log('candidature', jsonb_build_object('personnage', p_id, 'poste', p_poste));
end $$;

-- Le Gardien corrige ou efface le nom de personnage d'un joueur (null ou vide = effacer).
create or replace function public.cdc_org_set_persona(p_id uuid, p_persona text)
returns void language plpgsql volatile security definer
set search_path = public
as $$
declare v_name text;
begin
  perform public.cdc__require_org();
  update public.cdc_characters
     set persona = nullif(left(regexp_replace(trim(coalesce(p_persona, '')), '\s+', ' ', 'g'), 40), '')
   where id = p_id returning name into v_name;
  if v_name is null then raise exception 'Personnage introuvable'; end if;
  perform public.cdc__log('nom_personnage', jsonb_build_object('personnage', v_name, 'nom', p_persona));
end $$;

create or replace function public.cdc_org_reset_pin(p_id uuid)
returns void language plpgsql volatile security definer
set search_path = public
as $$
declare v_name text;
begin
  perform public.cdc__require_org();
  update public.cdc_characters set pin_hash = null, pin_failures = 0, claimed_at = null, test_player = false
   where id = p_id returning name into v_name;
  if v_name is null then raise exception 'Personnage introuvable'; end if;
  delete from public.cdc_devices where character_id = p_id and not is_organizer;
  perform public.cdc__log('code_reinitialise', jsonb_build_object('personnage', v_name));
end $$;

-- Mode test : jusqu'à 5 joueurs fictifs « connectés », sans téléphone (code aléatoire, inutilisable).
-- Le Gardien gère ensuite leurs biens, candidatures et votes depuis sa page. Remplace la sélection précédente.
create or replace function public.cdc_org_set_test_players(p_ids uuid[])
returns int language plpgsql volatile security definer
set search_path = public
as $$
declare v_n int;
begin
  perform public.cdc__require_org();
  if (select vote_status from public.cdc_game where id = 1) <> 'ferme' then raise exception 'Vote en cours : attends sa clôture'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 5 then raise exception '5 joueurs test au maximum'; end if;
  update public.cdc_characters set pin_hash = null, pin_failures = 0, claimed_at = null, test_player = false
   where test_player and not (id = any(coalesce(p_ids, '{}')));
  update public.cdc_characters
     set pin_hash = extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf', 6)),
         pin_failures = 0, claimed_at = now(), test_player = true
   where id = any(coalesce(p_ids, '{}')) and not test_player and pin_hash is null;
  select count(*) into v_n from public.cdc_characters where test_player;
  perform public.cdc__log('joueurs_test', jsonb_build_object('nombre', v_n));
  return v_n;
end $$;

-- Ouverture du vote : les droits sont figés (voix, ralliements, Charme, désargentés).
create or replace function public.cdc_org_open_vote(p_seconds int)
returns json language plpgsql volatile security definer
set search_path = public
as $$
declare
  g public.cdc_game;
  v_secs int;
begin
  perform public.cdc__require_org();
  select * into g from public.cdc_game where id = 1 for update;
  if g.vote_status <> 'ferme' then raise exception 'Le vote a déjà été ouvert : remets-le à zéro pour recommencer'; end if;
  v_secs := coalesce(p_seconds, g.vote_seconds);
  delete from public.cdc_vote_rights where true;
  insert into public.cdc_vote_rights(for_id, voter_id, poste, voix)
  select c.id,
         -- Vote délégué : le payeur vote à la place du rallié pour le poste du contrat,
         -- sauf s'il est désargenté (le rallié retrouve alors ce vote).
         case when r.poste = p.poste and not payeur.desargente then r.payeur_id else c.id end,
         p.poste,
         public.cdc__voix(c.id) * case when c.charme_poste = p.poste then 2 else 1 end
    from public.cdc_characters c
    cross join (values ('tresorier'), ('commandant'), ('ceremonies')) p(poste)
    left join public.cdc_ralliements r on r.rallie_id = c.id
    left join public.cdc_characters payeur on payeur.id = r.payeur_id
   where not c.desargente
     and exists (select 1 from public.cdc_candidates k join public.cdc_characters kc on kc.id = k.character_id
                  where k.poste = p.poste and not kc.desargente);
  update public.cdc_game
     set vote_status = 'ouvert', vote_seconds = v_secs, vote_opened_at = now(),
         vote_ends_at = now() + make_interval(secs => v_secs), updated_at = now()
   where id = 1;
  perform public.cdc__log('vote_ouvert', jsonb_build_object('secondes', v_secs,
                          'droits', (select count(*) from public.cdc_vote_rights)));
  return json_build_object('rights', (select count(*) from public.cdc_vote_rights),
                           'voters', (select count(distinct voter_id) from public.cdc_vote_rights));
end $$;

-- Plan B : le Gardien saisit le vote d'un joueur (tant que le vote n'est pas clos).
create or replace function public.cdc_org_cast_vote(p_voter uuid, p_choices jsonb)
returns json language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  if (select vote_status from public.cdc_game where id = 1) <> 'ouvert' then
    raise exception 'Le vote n''est pas ouvert';
  end if;
  perform pg_advisory_xact_lock(hashtext('cdc_vote_' || p_voter::text));
  perform public.cdc__cast(p_voter, p_choices, true);
  return json_build_object('ok', true);
end $$;

create or replace function public.cdc_org_close_vote()
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  update public.cdc_game set vote_status = 'clos', updated_at = now() where id = 1 and vote_status = 'ouvert';
  perform public.cdc__log('vote_clos', null);
end $$;

-- Prolonge le chrono (retard au lancement, coupure réseau).
create or replace function public.cdc_org_extend_vote(p_seconds int)
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  update public.cdc_game
     set vote_ends_at = greatest(vote_ends_at, now()) + make_interval(secs => greatest(10, least(coalesce(p_seconds, 30), 600))),
         updated_at = now()
   where id = 1 and vote_status = 'ouvert';
end $$;

-- Remet le vote à zéro (bulletins et droits effacés). Pour un test ou un nouveau tour.
create or replace function public.cdc_org_reset_vote()
returns void language plpgsql volatile security definer
set search_path = public
as $$
begin
  perform public.cdc__require_org();
  delete from public.cdc_ballots where true;
  delete from public.cdc_vote_rights where true;
  update public.cdc_game set vote_status = 'ferme', vote_opened_at = null, vote_ends_at = null, updated_at = now()
   where id = 1;
  perform public.cdc__log('vote_remis_a_zero', null);
end $$;

-- ---------------------------------------------------------------------
-- Droits d'exécution : les fonctions internes « cdc__ » sont fermées,
-- l'API « cdc_ » est ouverte aux sessions (anonymes) authentifiées.
-- ---------------------------------------------------------------------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname like 'cdc\_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname not like 'cdc\_\_%' then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
