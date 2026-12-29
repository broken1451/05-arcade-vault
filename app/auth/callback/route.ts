// Vuelta de Google o GitHub: cambia el `code` por una sesión.
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { destinationAfterSignIn } from "@/app/auth/destination";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  // Al cancelar, el proveedor vuelve sin `code` y con `error`.
  const code = params.get("code");
  const next = safeNext(params.get("next"));
  if (!code) redirect("/auth?error=oauth");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) redirect("/auth?error=oauth");
  redirect(await destinationAfterSignIn(supabase, data.user, next));
}
