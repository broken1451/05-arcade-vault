import { connection } from "next/server";
const TIMEOUT_MS = 5000;
export async function GET() {
  // Con Cache Components, evita que la ruta se prerenderice en el build.
  // Va fuera del try para no capturar la señal de interrupción de Next.js.
  await connection();
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      throw new Error("Faltan las variables de entorno de Supabase");
    }
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`Supabase respondió ${res.status}`);
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Comprobación de Supabase fallida:", error);
    return Response.json({ ok: false }, { status: 503 });
  }
}
