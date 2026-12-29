import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createProfile, getProfile } from "@/lib/data/profiles";
import type { Database } from "@/lib/supabase/types";
// Adónde ir con la sesión recién abierta: a `next` si la cuenta tiene nombre y,
// si no, a elegirlo. El nombre elegido al registrarse llega en `player_name`.
export async function destinationAfterSignIn(
  client: SupabaseClient<Database>,
  user: User,
  next: string,
): Promise<string> {
  const chooseName = `/auth/nombre?next=${encodeURIComponent(next)}`;
  try {
    if (await getProfile(client, user.id)) return next;
    const name: unknown = user.user_metadata.player_name;
    if (typeof name !== "string") return chooseName;
    const result = await createProfile(client, user.id, name);
    return result === "created" ? next : chooseName;
  } catch (error) {
    // La sesión ya está abierta: desde /auth/nombre se puede reintentar.
    console.error("No se pudo preparar el perfil", error);
    return chooseName;
  }
}
