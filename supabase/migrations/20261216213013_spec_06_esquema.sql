-- SPEC 06: catálogo de juegos y puntuaciones.

create table public.games (
  id text primary key,
  title text not null,
  short text not null,
  long text not null,
  cat text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover text not null,
  color text not null check (color in ('cyan', 'magenta', 'green', 'yellow')),
  has_leaderboard boolean not null default false,
  sort_order integer not null
);

create table public.scores (
  id bigint generated always as identity primary key,
  game_id text not null references public.games (id),
  name text not null
    check (char_length(btrim(name, E' \t\n\r')) between 1 and 10),
  score integer not null check (score between 0 and 1000000),
  created_at timestamptz not null default now()
);

create index scores_ranking_idx
  on public.scores (game_id, score desc, created_at asc);

create view public.game_stats
with (security_invoker = true) as
select
  g.id as game_id,
  max(s.score) as best,
  count(s.id)::integer as plays
from public.games g
left join public.scores s on s.game_id = g.id
group by g.id;

alter table public.games enable row level security;
alter table public.scores enable row level security;

-- Permisos de tabla mínimos. Al conceder insert solo sobre estas columnas,
-- el cliente no puede fijar id ni created_at.
revoke all on public.games, public.scores, public.game_stats
  from anon, authenticated;
grant select on public.games, public.scores, public.game_stats
  to anon, authenticated;
grant insert (game_id, name, score) on public.scores to anon, authenticated;

create policy "games_lectura_publica"
  on public.games for select
  to anon, authenticated
  using (true);

create policy "scores_lectura_publica"
  on public.scores for select
  to anon, authenticated
  using (true);

create policy "scores_insercion_publica"
  on public.scores for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.games g
      where g.id = game_id and g.has_leaderboard
    )
  );
