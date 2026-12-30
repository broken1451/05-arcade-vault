import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { updateSession } from "@/lib/supabase/proxy";
// Rutas que solo tienen sentido con la sesión iniciada (spec 21) y la de jugar,
// reservada a cuentas registradas. El resto es público.
const PRIVATE_PATHS = ["/auth/nombre", "/auth/nueva-clave"];
const PLAY_PATH = /^\/games\/[^/]+\/jugar$/;
export async function proxy(request: NextRequest) {
  const { response, signedIn } = await updateSession(request);
  // En minúsculas porque Next sirve igual `/Auth/Nombre`.
  const path = request.nextUrl.pathname.toLowerCase().replace(/\/$/, "");
  let target: string | null = null;
  if (signedIn === false && PRIVATE_PATHS.includes(path)) target = "/auth";
  // Tras entrar, `next` devuelve al juego que se quería abrir.
  if (signedIn === false && PLAY_PATH.test(path)) {
    target = `/auth?next=${encodeURIComponent(request.nextUrl.pathname)}`;
  }
  // Con sesión, `/auth` no llega a cargarse. Solo al abrir la página: si se
  // redirigiera también la precarga de un enlace, Next la guardaría y, tras
  // cerrar sesión, ese enlace seguiría sin llevar a `/auth`.
  if (
    signedIn &&
    path === "/auth" &&
    request.headers.get("sec-fetch-dest") === "document"
  ) {
    target = safeNext(request.nextUrl.searchParams.get("next"));
  }
  if (!target) return response;
  const redirect = NextResponse.redirect(new URL(target, request.url));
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
