-- SPEC 07: CAÍDA pasa a ser un juego real y activa su ranking.
update public.games set has_leaderboard = true where id = 'caida';
