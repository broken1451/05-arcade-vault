import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
export function proxy(request: NextRequest) {
  return updateSession(request);
}
export const config = {
  matcher: [
    // Todo salvo estáticos, imágenes, favicon y las rutas de salud.
    "/((?!_next/static|_next/image|favicon.ico|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
