import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
// Sin cookies ni sesión: para leer datos públicos en el servidor sin volver
// la página dependiente de cada petición.
export function createPublicClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
