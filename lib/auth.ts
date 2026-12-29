// Reglas de las cuentas, compartidas por el navegador y el servidor.
import type { Messages } from "@/lib/i18n/dictionary";
export const NAME_MAX = 10;
export const PASSWORD_MIN = 8;
export const DEFAULT_NEXT = "/home";
export const NEW_PASSWORD_PATH = "/auth/nueva-clave";
// La base de datos aplica la misma regla en `profiles.name`.
const NAME_REGEX = /^[A-ZÑ0-9_-]{3,10}$/;
const RESERVED_NAMES = ["GUEST", "INVITADO"];
export const isValidName = (name: string) =>
  NAME_REGEX.test(name) && !RESERVED_NAMES.includes(name);
// Las letras y los símbolos son los que cuenta Supabase Auth, que exige lo
// mismo: Ñ, las tildes y el espacio valen, pero no cumplen ningún requisito.
const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=\[\]{};'\\:"|<>?,./`~]).{8,}$/;
export const isValidPassword = (password: string) =>
  PASSWORD_REGEX.test(password);
// Solo rutas internas. Los navegadores ignoran tabuladores y saltos de línea
// dentro de una URL, así que "/\t/dominio" saldría de la app.
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return DEFAULT_NEXT;
  if (next[1] === "/" || next[1] === "\\") return DEFAULT_NEXT;
  if (/[\u0000-\u001f]/.test(next)) return DEFAULT_NEXT;
  // "/.//dominio" se convierte en "//dominio" al resolver la ruta.
  if (new URL(next, "http://localhost").pathname.startsWith("//")) {
    return DEFAULT_NEXT;
  }
  return next;
}
export type AuthErrorKey = keyof Messages["auth"]["errors"];
const ERROR_KEYS: Record<string, AuthErrorKey> = {
  invalid_credentials: "credentials",
  email_not_confirmed: "unconfirmed",
  weak_password: "passwordWeak",
  same_password: "samePassword",
  over_request_rate_limit: "rateLimit",
  over_email_send_rate_limit: "rateLimit",
  email_address_not_authorized: "emailSend",
  email_address_invalid: "emailSend",
};
// Traduce un error de Supabase Auth a una clave de `auth.errors`.
export function authErrorKey(error: {
  code?: string;
  status?: number;
}): AuthErrorKey {
  const key = error.code ? ERROR_KEYS[error.code] : undefined;
  if (key) return key;
  return error.status === 429 ? "rateLimit" : "generic";
}
