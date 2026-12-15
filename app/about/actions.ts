"use server";

import { Resend } from "resend";
import { isValidContact, type ContactInput, type ContactResult } from "@/lib/contact";

const FROM = "Arcade Vault <onboarding@resend.dev>";

export async function sendContactMessage(input: ContactInput): Promise<ContactResult> {
  // La acción es un endpoint público: la entrada puede ser cualquier cosa
  if (input?.website) return { ok: true };

  if (!input || !isValidContact(input)) {
    console.error("[contacto] Entrada no válida");
    return { ok: false };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    console.error("[contacto] Falta RESEND_API_KEY o CONTACT_TO_EMAIL");
    return { ok: false };
  }

  const name = input.name.trim().replace(/\s+/g, " ");
  const email = input.email.trim();

  try {
    const { error } = await new Resend(apiKey).emails.send({
      from: FROM,
      to,
      replyTo: email,
      subject: `Arcade Vault · Mensaje de ${name}`,
      text: `Nombre: ${name}\nCorreo: ${email}\n\n${input.msg.trim()}`,
    });
    if (error) {
      console.error("[contacto] Resend rechazó el envío:", error);
      return { ok: false };
    }
    return { ok: true };
  } catch (error) {
    console.error("[contacto] Fallo al enviar:", error);
    return { ok: false };
  }
}
