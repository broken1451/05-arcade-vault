-- SPEC 10: SERPENTINA pasa a ser un juego real y activa su ranking.
update public.games set has_leaderboard = true where id = 'serpentina';
