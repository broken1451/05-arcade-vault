"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { AuthCard, NameField } from "@/components/auth-card";
import { useMessages } from "@/components/games/preferences";
import { isValidName, safeNext, type AuthErrorKey } from "@/lib/auth";
import { createProfile } from "@/lib/data/profiles";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
export function ChooseName() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const t = useMessages().auth;
  const { status, refresh, signOut } = useSession();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState<AuthErrorKey | null>(null);
  const [error, setError] = useState<AuthErrorKey | null>(null);
  // Al cerrar sesión aquí se sigue como invitado, no se vuelve a /auth.
  const leaving = useRef(false);
  useEffect(() => {
    if (status === "ready") router.replace(next);
    if (status === "guest") {
      router.replace(
        leaving.current ? next : `/auth?next=${encodeURIComponent(next)}`,
      );
    }
  }, [status, next, router]);
  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setNameError(null);
    if (!isValidName(name)) return setNameError("nameInvalid");
    setBusy(true);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return await refresh(); // caducó: pasa a invitado
      const result = await createProfile(supabase, data.session.user.id, name);
      if (result === "taken") setNameError("nameTaken");
      else if (result === "invalid") setNameError("nameInvalid");
      else await refresh();
    } catch (failure) {
      console.warn("No se pudo guardar el nombre", failure);
      setError("generic");
    } finally {
      setBusy(false);
    }
  };
  if (status !== "needs-name") return <div className="av-auth-wrap" />;
  return (
    <AuthCard>
      <h3 className="auth-title">{t.chooseNameTitle}</h3>
      <p className="auth-text">{t.chooseNameText}</p>
      <form onSubmit={submit}>
        <NameField
          value={name}
          onChange={setName}
          error={nameError ? t.errors[nameError] : undefined}
        />
        {error && (
          <div className="auth-alert" role="alert">
            {t.errors[error]}
          </div>
        )}
        <button className="btn lg auth-wide" type="submit" disabled={busy}>
          {busy ? t.sending : t.saveName}
        </button>
      </form>
      <button
        type="button"
        className="btn ghost auth-wide"
        onClick={() => {
          leaving.current = true;
          signOut();
        }}
      >
        {t.signOut}
      </button>
    </AuthCard>
  );
}
