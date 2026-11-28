-- Données fictives. Deux utilisateurs pour pouvoir vérifier RLS à la main.
--   alice@example.com / password123
--   bob@example.com   / password123
-- Les dates sont relatives à current_date, donc le seed reste valable demain.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
  u.email, extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'alice@example.com'),
  ('b0000000-0000-0000-0000-000000000002'::uuid, 'bob@example.com')
) as u (id, email);

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data,
  last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email),
  now(), now(), now()
from auth.users
where email in ('alice@example.com', 'bob@example.com');

insert into public.accounts (id, user_id, username) values
  -- Alice : un compte par cas à couvrir.
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'cafe_lumiere'),      -- croissance régulière
  ('a1000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'atelier_nord'),      -- en baisse
  ('a1000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'boulangerie_paul'),  -- J-7 et J-8 manquants
  ('a1000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'studio_pilates'),    -- 3 jours d'historique
  ('a1000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 'fleurs_et_co'),      -- aucune stat
  ('a1000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000001', 'nouveau_compte'),    -- parti de 0 follower
  ('a1000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000001', 'salon_ines'),        -- synchro arrêtée depuis 5 jours
  ('a1000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000001', 'garage_du_port'),    -- trou de 15 jours
  -- Bob : ne doit jamais apparaître chez Alice.
  ('b1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'librairie_bob');

-- cafe_lumiere : 30 jours, +40 followers par jour. 5000 aujourd'hui, 4720 à J-7.
insert into public.daily_stats (account_id, date, followers, posts)
select 'a1000000-0000-0000-0000-000000000001', current_date - d, 5000 - 40 * d, 120 - d / 3
from generate_series(0, 29) as d;

-- atelier_nord : -15 par jour. 2000 aujourd'hui, 2105 à J-7.
insert into public.daily_stats (account_id, date, followers, posts)
select 'a1000000-0000-0000-0000-000000000002', current_date - d, 2000 + 15 * d, 80
from generate_series(0, 29) as d;

-- boulangerie_paul : +10 par jour, mais J-7 et J-8 absents. Base attendue : J-9 (810).
insert into public.daily_stats (account_id, date, followers, posts)
select 'a1000000-0000-0000-0000-000000000003', current_date - d, 900 - 10 * d, 45
from generate_series(0, 29) as d
where d not in (7, 8);

-- studio_pilates : compte ajouté il y a 3 jours.
insert into public.daily_stats (account_id, date, followers, posts)
select 'a1000000-0000-0000-0000-000000000004', current_date - d, 300 - 5 * d, 12
from generate_series(0, 2) as d;

-- nouveau_compte : 0 follower à J-7, 50 aujourd'hui.
insert into public.daily_stats (account_id, date, followers, posts) values
  ('a1000000-0000-0000-0000-000000000006', current_date - 7, 0, 0),
  ('a1000000-0000-0000-0000-000000000006', current_date, 50, 3);

-- salon_ines : +20 par jour, dernière stat il y a 5 jours (1500). Base : J-12 (1360).
insert into public.daily_stats (account_id, date, followers, posts)
select 'a1000000-0000-0000-0000-000000000007', current_date - d, 1600 - 20 * d, 60
from generate_series(5, 29) as d;

-- garage_du_port : une stat aujourd'hui, la précédente il y a 15 jours.
insert into public.daily_stats (account_id, date, followers, posts) values
  ('a1000000-0000-0000-0000-000000000008', current_date - 15, 400, 20),
  ('a1000000-0000-0000-0000-000000000008', current_date, 460, 22);

-- librairie_bob : 30 jours, +100 par jour.
insert into public.daily_stats (account_id, date, followers, posts)
select 'b1000000-0000-0000-0000-000000000001', current_date - d, 9000 - 100 * d, 200
from generate_series(0, 29) as d;
