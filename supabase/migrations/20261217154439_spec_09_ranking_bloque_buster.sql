-- SPEC 09: BLOQUE BUSTER pasa a ser un juego real y activa su ranking.
update public.games set has_leaderboard = true where id = 'bloque-buster';
