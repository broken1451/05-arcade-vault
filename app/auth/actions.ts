"use server";
import { authErrorKey, type AuthErrorKey } from "@/lib/auth";
import { findProfileByName } from "@/lib/data/profiles";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
export type SignInResult = { ok: true } | { ok: false; error: AuthErrorKey };
const NO_ACCOUNT_ID = "00000000-0000-0000-0000-000000000000";
const NO_ACCOUNT_EMAIL = "nadie@example.invalid";
// Entrada con nombre de jugador. El correo se busca aquí y nunca se devuelve.
export async function signInWithName(
  name: string,
  password: string,
): Promise<SignInResult> {
  // La acción es un endpoint público: la entrada puede ser cualquier cosa.
  if (typeof name !== "string" || typeof password !== "string") {
    return { ok: false, error: "credentials" };
  }
  try {
    const admin = createAdminClient();
    const profile = await findProfileByName(admin, name);
    // Con un nombre inexistente se hacen las mismas llamadas, para que la
    // respuesta y lo que tarda no delaten si la cuenta existe.
    const { data } = await admin.auth.admin.getUserById(
      profile?.id ?? NO_ACCOUNT_ID,
    );
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: data.user?.email ?? NO_ACCOUNT_EMAIL,
      password,
    });
    if (!error) return { ok: true };
    const key = authErrorKey(error);
    return { ok: false, error: key === "unconfirmed" ? "credentials" : key };
  } catch (error) {
    console.error("[auth] Fallo al entrar con nombre", error);
    return { ok: false, error: "generic" };
  }
}
