import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidName } from "@/lib/auth";
import type { Database } from "@/lib/supabase/types";
// Reciben el cliente para servir tanto en el servidor como en el navegador.
type Client = SupabaseClient<Database>;
export type CreateProfileResult = "created" | "taken" | "invalid";
export async function getProfile(
  client: Client,
  userId: string,
): Promise<{ id: string; name: string } | null> {
  const { data, error } = await client
    .from("profiles")
    .select("id, name")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
export async function findProfileByName(
  client: Client,
  name: string,
): Promise<{ id: string; name: string } | null> {
  const { data, error } = await client
    .from("profiles")
    .select("id, name")
    .eq("name", name.trim().toUpperCase())
    .maybeSingle();
  if (error) throw error;
  return data;
}
// El cliente debe tener la sesión de `userId`: la RLS solo permite el perfil propio.
export async function createProfile(
  client: Client,
  userId: string,
  name: string,
): Promise<CreateProfileResult> {
  if (!isValidName(name)) return "invalid";
  const { error } = await client.from("profiles").insert({ id: userId, name });
  if (!error) return "created";
  if (error.code === "23514") return "invalid";
  if (error.code !== "23505") throw error;
  // Clave repetida: o el nombre es de otra cuenta, o esta ya tenía perfil
  // (por ejemplo, al confirmar desde dos pestañas).
  return (await getProfile(client, userId)) ? "created" : "taken";
}
