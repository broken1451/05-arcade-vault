-- SPEC 20: cuentas de jugador.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null unique
    check (name ~ '^[A-ZÑ0-9_-]{3,10}$' and name not in ('GUEST', 'INVITADO')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert (id, name) on public.profiles to authenticated;

create policy "profiles_lectura_publica"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "profiles_insercion_propia"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

-- Sin permiso de insert sobre user_id: lo pone la base de datos y el
-- cliente no puede falsificarlo.
alter table public.scores
  add column user_id uuid default auth.uid()
    references public.profiles (id) on delete set null;

create index scores_user_idx on public.scores (user_id, game_id, score desc);

drop policy "scores_insercion_publica" on public.scores;

create policy "scores_insercion_invitado"
  on public.scores for insert
  to anon
  with check (
    user_id is null
    and exists (
      select 1 from public.games g
      where g.id = scores.game_id and g.has_leaderboard
    )
    and not exists (
      select 1 from public.profiles p
      where p.name = upper(btrim(scores.name, E' \t\n\r'))
    )
  );

create policy "scores_insercion_cuenta"
  on public.scores for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.games g
      where g.id = scores.game_id and g.has_leaderboard
    )
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.name = scores.name
    )
  );
