-- Vérifie RLS et les cas limites sur les données du seed.
-- Lancer après `supabase db reset` : npm run test:db
-- Tout tourne dans une transaction annulée à la fin. Le premier assert qui
-- échoue arrête le script avec une erreur.

\set ON_ERROR_STOP on
begin;

-- Se mettre dans la peau d'Alice, comme le fait PostgREST avec son JWT.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';

do $$
declare
  r record;
begin
  -- RLS
  assert (select count(*) from accounts) = 8,
    'Alice doit voir ses 8 comptes et pas celui de Bob';
  assert not exists (select 1 from accounts where username = 'librairie_bob'),
    'Alice ne doit pas voir le compte de Bob';
  assert not exists (
    select 1 from daily_stats where account_id = 'b1000000-0000-0000-0000-000000000001'
  ), 'Alice ne doit pas voir les stats de Bob';
  assert (select count(*) from account_growth) = 8,
    'La vue doit respecter RLS (security_invoker)';

  -- Cas nominal
  select * into r from account_growth where username = 'cafe_lumiere';
  assert r.followers = 5000 and r.delta_7d = 280 and r.delta_7d_pct = 5.9,
    format('cafe_lumiere : %s', r);

  -- Baisse
  select * into r from account_growth where username = 'atelier_nord';
  assert r.delta_7d = -105 and r.delta_7d_pct = -5.0, format('atelier_nord : %s', r);

  -- J-7 et J-8 manquants : on retombe sur J-9
  select * into r from account_growth where username = 'boulangerie_paul';
  assert r.baseline_date = current_date - 9 and r.delta_7d = 90,
    format('boulangerie_paul : %s', r);

  -- Moins de 7 jours d'historique : followers connus, pas de variation
  select * into r from account_growth where username = 'studio_pilates';
  assert r.followers = 300 and r.delta_7d is null and r.delta_7d_pct is null,
    format('studio_pilates : %s', r);

  -- Aucune stat : le compte est quand même listé
  select * into r from account_growth where username = 'fleurs_et_co';
  assert found and r.followers is null and r.last_stat_date is null and r.delta_7d is null,
    format('fleurs_et_co : %s', r);

  -- Parti de 0 : variation en nombre, pas de pourcentage (pas de division par zéro)
  select * into r from account_growth where username = 'nouveau_compte';
  assert r.delta_7d = 50 and r.delta_7d_pct is null, format('nouveau_compte : %s', r);

  -- Synchro en retard : la référence est la dernière stat, pas aujourd'hui
  select * into r from account_growth where username = 'salon_ines';
  assert r.days_since_last_stat = 5 and r.followers = 1500 and r.delta_7d = 140,
    format('salon_ines : %s', r);

  -- Trou trop grand (15 jours) : pas de variation
  select * into r from account_growth where username = 'garage_du_port';
  assert r.followers = 460 and r.delta_7d is null, format('garage_du_port : %s', r);
end $$;

-- Le client ne peut pas écrire.
do $$
begin
  begin
    insert into accounts (user_id, username)
    values ('a0000000-0000-0000-0000-000000000001', 'pirate');
    raise exception 'insert accepté alors qu''il devrait être refusé';
  exception when insufficient_privilege then null;
  end;

  begin
    update daily_stats set followers = 999999;
    raise exception 'update accepté alors qu''il devrait être refusé';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Bob ne voit que son compte.
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000002","role":"authenticated"}';
do $$
begin
  assert (select array_agg(username) from account_growth) = array['librairie_bob'],
    'Bob ne doit voir que librairie_bob';
end $$;

-- Un visiteur non connecté n'a accès à rien.
set local role anon;
set local request.jwt.claims = '';
do $$
begin
  begin
    perform 1 from accounts;
    raise exception 'anon peut lire accounts';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
\echo 'OK : RLS et cas limites'
