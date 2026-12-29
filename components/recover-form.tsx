"use client";
import Link from "next/link";
import { useState } from "react";
import type { SubmitEvent } from "react";
import { AuthCard, Field } from "@/components/auth-card";
import { useMessages } from "@/components/games/preferences";
import { authErrorKey, NEW_PASSWORD_PATH, type AuthErrorKey } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
export function RecoverForm() {
  const t = useMessages().auth;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error: failure } =
        await createClient().auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/confirm?next=${NEW_PASSWORD_PATH}`,
        });
      if (failure) setError(authErrorKey(failure));
      else setSent(true);
    } catch (failure) {
      console.warn("No se pudo pedir el enlace", failure);
      setError("generic");
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthCard>
      <h3 className="auth-title">{t.recoverTitle}</h3>
      {sent ? (
        <p className="auth-text" role="status">
          {t.recoverSent}
        </p>
      ) : (
        <>
          <p className="auth-text">{t.recoverText}</p>
          <form onSubmit={submit}>
            <Field
              id="auth-email"
              label={t.email}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="jugador@vault.gg"
            />
            {error && (
              <div className="auth-alert" role="alert">
                {t.errors[error]}
              </div>
            )}
            <button className="btn lg auth-wide" type="submit" disabled={busy}>
              {busy ? t.sending : t.sendLink}
            </button>
          </form>
        </>
      )}
      <Link href="/auth" className="btn ghost auth-wide">
        {t.back}
      </Link>
    </AuthCard>
  );
}
