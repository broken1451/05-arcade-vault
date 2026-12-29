import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
// Rutas que solo tienen sentido con la sesión iniciada (spec 21). El resto es
// público: los invitados juegan y guardan puntuaciones.
const PRIVATE_PATHS = ["/auth/nombre", "/auth/nueva-clave"];
export async function proxy(request: NextRequest) {
  const { response, signedIn } = await updateSession(request);
  // En minúsculas porque Next sirve igual `/Auth/Nombre`.
  const path = request.nextUrl.pathname.toLowerCase().replace(/\/$/, "");
  if (signedIn !== false || !PRIVATE_PATHS.includes(path)) return response;
  const redirect = NextResponse.redirect(new URL("/auth", request.url));
  // Sin esto se perderían las cookies que `updateSession` haya refrescado o
  // borrado, junto con sus headers de caché.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  ["cache-control", "expires", "pragma"].forEach((name) => {
    const value = response.headers.get(name);
    if (value) redirect.headers.set(name, value);
  });
  return redirect;
}
export const config = {
  matcher: [
    // Todo salvo estáticos, imágenes, favicon y las rutas de salud.
    "/((?!_next/static|_next/image|favicon.ico|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
