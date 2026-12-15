// Compartido por cliente y servidor

export interface ContactInput {
  name: string;
  email: string;
  msg: string;
  website: string; // honeypot: una persona lo deja vacío
}

export type ContactResult = { ok: true } | { ok: false };

export const CONTACT_MAX = { name: 50, email: 254, msg: 2000 } as const;

// Una sola dirección: sin espacios, comas ni corchetes angulares
const EMAIL_PATTERN = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

function isFilled(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max && value.trim() !== "";
}

export function isValidContact({ name, email, msg }: ContactInput) {
  return (
    isFilled(name, CONTACT_MAX.name) &&
    isFilled(email, CONTACT_MAX.email) &&
    EMAIL_PATTERN.test(email.trim()) &&
    isFilled(msg, CONTACT_MAX.msg)
  );
}
