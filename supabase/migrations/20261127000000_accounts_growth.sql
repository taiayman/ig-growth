-- Comptes Instagram suivis + stats quotidiennes.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null,
  -- Sert aussi d'index sur user_id (première colonne), utilisé par les policies.
  unique (user_id, username)
);

create table public.daily_stats (
  account_id uuid not null references public.accounts (id) on delete cascade,
  date date not null,
  followers integer not null check (followers >= 0),
  posts integer not null check (posts >= 0),
  -- Une seule ligne par compte et par jour. L'index de la PK sert aussi
  -- à trouver "la dernière stat d'un compte" sans scan.
  primary key (account_id, date)
);

-- ---------------------------------------------------------------------------
-- Accès : lecture seule pour l'utilisateur connecté, sur ses propres lignes.
-- Les écritures viennent du job de synchro (service_role, qui passe outre RLS).
-- ---------------------------------------------------------------------------

alter table public.accounts enable row level security;
alter table public.daily_stats enable row level security;

-- Deuxième barrière en plus de RLS : même si une policy trop large est ajoutée
-- plus tard, le client ne peut pas écrire.
revoke all on public.accounts, public.daily_stats from anon, authenticated;
grant select on public.accounts, public.daily_stats to authenticated;

-- (select auth.uid()) : évalué une fois par requête au lieu d'une fois par ligne.
create policy "accounts_select_own"
  on public.accounts for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "daily_stats_select_own"
  on public.daily_stats for select
  to authenticated
  using (
    exists (
      select 1
      from public.accounts a
      where a.id = daily_stats.account_id
        and a.user_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- Variation sur 7 jours, une ligne par compte.
--
-- security_invoker : sans ça, une vue s'exécute avec les droits de son
-- propriétaire et ignore RLS. Tout le monde verrait tous les comptes.
--
-- Référence = dernière stat connue du compte (J), pas la date du jour : si la
-- synchro a un jour de retard, on ne veut pas afficher une variation fausse.
-- Base = stat de J-7. Si ce jour manque, on prend la stat la plus proche
-- avant, jusqu'à J-10. Au-delà, on n'affiche pas de variation plutôt qu'un
-- chiffre "7 jours" qui en couvre 20.
-- ---------------------------------------------------------------------------

create view public.account_growth
with (security_invoker = true) as
select
  a.id as account_id,
  a.username,
  cur.date as last_stat_date,
  -- Âge de la dernière stat, calculé ici pour n'avoir qu'une seule horloge.
  current_date - cur.date as days_since_last_stat,
  cur.followers,
  base.date as baseline_date,
  cur.followers - base.followers as delta_7d,
  -- nullif : un compte parti de 0 follower n'a pas de pourcentage.
  round(
    (cur.followers - base.followers) * 100.0 / nullif(base.followers, 0),
    1
  ) as delta_7d_pct
from public.accounts a
left join lateral (
  select s.date, s.followers
  from public.daily_stats s
  where s.account_id = a.id
  order by s.date desc
  limit 1
) cur on true
left join lateral (
  select s.date, s.followers
  from public.daily_stats s
  where s.account_id = a.id
    and s.date between cur.date - 10 and cur.date - 7
  order by s.date desc
  limit 1
) base on true;

revoke all on public.account_growth from anon, authenticated;
grant select on public.account_growth to authenticated;
