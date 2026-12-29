// Destino de los enlaces de confirmación y de recuperación de contraseña.
// Con nuestras plantillas llega `token_hash`; con las de Supabase por defecto
// llega `code`, que solo se puede canjear en el navegador que pidió el correo.
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { destinationAfterSignIn } from "@/app/auth/destination";
import { NEW_PASSWORD_PATH, safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  const next = safeNext(params.get("next"));
  const hasToken = tokenHash && (type === "email" || type === "recovery");
  if (!code && !hasToken) redirect("/auth?error=link");
  const supabase = await createClient();
  const { data, error } = hasToken
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    : await supabase.auth.exchangeCodeForSession(code!);
  if (error || !data.user) redirect("/auth?error=link");
  // Al recuperar la contraseña se va directo a escribir la nueva.
  if (next === NEW_PASSWORD_PATH) redirect(next);
  redirect(await destinationAfterSignIn(supabase, data.user, next));
}
