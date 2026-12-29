"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { SubmitEvent } from "react";
import { signInWithName } from "@/app/auth/actions";
import { AuthCard, Field, NameField } from "@/components/auth-card";
import { useMessages } from "@/components/games/preferences";
import {
  authErrorKey,
  isValidName,
  isValidPassword,
  PASSWORD_MIN,
  safeNext,
  type AuthErrorKey,
} from "@/lib/auth";
import { findProfileByName } from "@/lib/data/profiles";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
const confirmUrl = (next: string) =>
  `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;
export function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const t = useMessages().auth;
  const { status, refresh } = useSession();
  const next = safeNext(params.get("next"));
  const linkError = params.get("error");
  const [tab, setTab] = useState<"in" | "up">("in");
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorKey | null>(
    linkError === "link" || linkError === "oauth" ? linkError : null,
  );
  const [nameError, setNameError] = useState<AuthErrorKey | null>(null);
  const [passwordError, setPasswordError] = useState<AuthErrorKey | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null); // "revisa tu correo"
  const [resent, setResent] = useState(false);
  // Con la sesión iniciada no hay nada que hacer aquí. Al abrir la página ya
  // redirige `proxy.ts`; esto cubre los enlaces internos y el propio acceso.
  useEffect(() => {
    if (status === "ready") router.replace(next);
    if (status === "needs-name") {
      router.replace(`/auth/nombre?next=${encodeURIComponent(next)}`);
    }
  }, [status, next, router]);
  const clearErrors = () => {
    setError(null);
    setNameError(null);
    setPasswordError(null);
    setResent(false);
  };
  // Desactiva los botones mientras dura el envío y recoge los fallos de red.
  const send = async (task: () => Promise<void>) => {
    clearErrors();
    setBusy(true);
    try {
      await task();
    } catch (failure) {
      console.warn("Fallo en el acceso", failure);
      setError("generic");
    } finally {
      setBusy(false);
    }
  };
  const signIn = async () => {
    const value = identifier.trim();
    if (value.includes("@")) {
      const { error: failure } = await createClient().auth.signInWithPassword({
        email: value,
        password,
      });
      if (failure) return setError(authErrorKey(failure));
    } else {
      const result = await signInWithName(value, password);
      if (!result.ok) return setError(result.error);
    }
    await refresh(); // el efecto de arriba se encarga de navegar
  };
  const signUp = async () => {
    if (!isValidName(name)) return setNameError("nameInvalid");
    if (!isValidPassword(password)) return setPasswordError("passwordWeak");
    const supabase = createClient();
    if (await findProfileByName(supabase, name)) {
      return setNameError("nameTaken");
    }
    const { error: failure } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: confirmUrl(next),
        data: { player_name: name },
      },
    });
    if (failure) return setError(authErrorKey(failure));
    setSentTo(email.trim());
  };
  const resend = async (to: string) => {
    const { error: failure } = await createClient().auth.resend({
      type: "signup",
      email: to,
      options: { emailRedirectTo: confirmUrl(next) },
    });
    if (failure) return setError(authErrorKey(failure));
    setResent(true);
  };
  // Sale de la app hacia el proveedor, que vuelve a /auth/callback.
  const signInWith = async (provider: "google" | "github") => {
    const { error: failure } = await createClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (failure) setError("oauth");
  };
  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    send(tab === "in" ? signIn : signUp);
  };
  const changeTab = (value: "in" | "up") => {
    setTab(value);
    setPassword("");
    clearErrors();
  };
  const alert = error && (
    <div className="auth-alert" role="alert">
      {t.errors[error]}
    </div>
  );
  const resendButton = (to: string) => (
    <>
      <button
        type="button"
        className="btn ghost auth-wide"
        disabled={busy}
        onClick={() => send(() => resend(to))}
      >
        {t.resend}
      </button>
      {resent && (
        <div className="auth-ok" role="status">
          {t.resent}
        </div>
      )}
    </>
  );
  // Sin formulario mientras se navega, para que no se vea un instante.
  if (status === "ready" || status === "needs-name") {
    return <div className="av-auth-wrap" />;
  }
  if (sentTo) {
    return (
      <AuthCard>
        <h3 className="auth-title">{t.checkEmailTitle}</h3>
        <p className="auth-text">{t.checkEmailText(sentTo)}</p>
        {alert}
        {resendButton(sentTo)}
        <button
          type="button"
          className="btn ghost auth-wide"
          onClick={() => {
            setSentTo(null);
            changeTab("in");
          }}
        >
          {t.back}
        </button>
      </AuthCard>
    );
  }
  return (
    <AuthCard>
      <div className="auth-tabs">
        {(["in", "up"] as const).map((id) => (
          <button
            key={id}
            type="button"
            className={tab === id ? "on" : ""}
            aria-pressed={tab === id}
            onClick={() => changeTab(id)}
          >
            {id === "in" ? t.signInTab : t.signUpTab}
          </button>
        ))}
      </div>
      <form onSubmit={submit}>
        {tab === "in" ? (
          <Field
            key="identifier"
            id="auth-identifier"
            label={t.identifier}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
        ) : (
          <div className="slide-in">
            <NameField
              value={name}
              onChange={setName}
              error={nameError ? t.errors[nameError] : undefined}
            />
            <Field
              id="auth-email"
              label={t.email}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="jugador@vault.gg"
            />
          </div>
        )}
        <Field
          key={tab}
          id="auth-password"
          label={t.password}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={tab === "in" ? "current-password" : "new-password"}
          minLength={tab === "up" ? PASSWORD_MIN : undefined}
          hint={tab === "up" ? t.passwordHint : undefined}
          error={passwordError ? t.errors[passwordError] : undefined}
          placeholder="••••••••"
        />
        {tab === "in" && (
          <Link href="/auth/recuperar" className="auth-link">
            {t.forgot}
          </Link>
        )}
        {alert}
        <button className="btn lg auth-wide" type="submit" disabled={busy}>
          {busy ? t.sending : tab === "in" ? t.enter : t.createAndPlay}
        </button>
      </form>
      {error === "unconfirmed" && resendButton(identifier.trim())}
      <button
        type="button"
        className="btn ghost auth-wide"
        onClick={() => router.push("/home")}
      >
        {t.guest}
      </button>
      <div className="auth-divider">{t.divider}</div>
      <div className="social">
        {(
          [
            ["google", "◆ GOOGLE"],
            ["github", "▣ GITHUB"],
          ] as const
        ).map(([provider, label]) => (
          <button
            key={provider}
            type="button"
            className="btn ghost"
            disabled={busy}
            onClick={() => send(() => signInWith(provider))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="auth-terms">{t.terms}</div>
    </AuthCard>
  );
}
