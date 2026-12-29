"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitEvent } from "react";
import { AuthCard, Field } from "@/components/auth-card";
import { useMessages } from "@/components/games/preferences";
import {
  authErrorKey,
  DEFAULT_NEXT,
  isValidPassword,
  PASSWORD_MIN,
  type AuthErrorKey,
} from "@/lib/auth";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
export function NewPasswordForm() {
  const router = useRouter();
  const t = useMessages().auth;
  const { status, user } = useSession();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<AuthErrorKey | null>(null);
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setPasswordError(null);
    if (!isValidPassword(password)) return setPasswordError("passwordShort");
    setBusy(true);
    try {
      const { error: failure } = await createClient().auth.updateUser({
        password,
      });
      if (!failure) return router.replace(DEFAULT_NEXT);
      const key = authErrorKey(failure);
      if (key === "passwordShort" || key === "samePassword") {
        setPasswordError(key);
      } else setError(key);
    } catch (failure) {
      console.warn("No se pudo cambiar la contraseña", failure);
      setError("generic");
    }
    setBusy(false);
  };
  if (status === "loading") return <div className="av-auth-wrap" />;
  return (
    <AuthCard>
      <h3 className="auth-title">{t.newPasswordTitle}</h3>
      {status === "guest" ? (
        <>
          <p className="auth-text">{t.needLink}</p>
          <Link href="/auth/recuperar" className="btn lg auth-wide">
            {t.requestLink}
          </Link>
        </>
      ) : (
        <form onSubmit={submit}>
          {/* Para que el gestor de contraseñas actualice la cuenta correcta. */}
          {user && (
            <input
              type="email"
              autoComplete="username"
              value={user.email}
              readOnly
              hidden
            />
          )}
          <Field
            id="auth-password"
            label={t.newPassword}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={PASSWORD_MIN}
            hint={t.passwordHint}
            error={passwordError ? t.errors[passwordError] : undefined}
            placeholder="••••••••"
          />
          {error && (
            <div className="auth-alert" role="alert">
              {t.errors[error]}
            </div>
          )}
          <button className="btn lg auth-wide" type="submit" disabled={busy}>
            {busy ? t.sending : t.savePassword}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
