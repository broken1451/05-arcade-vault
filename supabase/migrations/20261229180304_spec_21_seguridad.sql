-- SPEC 21: rls_auto_enable() no se puede llamar desde la API.
-- La usa el event trigger ensure_rls, que se conserva. La función no está en
-- las migraciones, así que el revoke solo se ejecuta si existe.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable()
      from public, anon, authenticated;
  end if;
end
$$;
