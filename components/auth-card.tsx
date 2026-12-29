"use client";
import { Fragment, useLayoutEffect, useState } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { useMessages } from "@/components/games/preferences";
import { NAME_MAX } from "@/lib/auth";
// Al navegar fuera, Next oculta la pantalla sin desmontarla. Cambiar la clave
// vacía el formulario, para que no quede escrita una contraseña.
export function ResetOnHide({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((v) => v + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
export function AuthCard({ children }: { children: ReactNode }) {
  const t = useMessages().auth;
  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div className="mono auth-subtitle">{t.subtitle}</div>
        </div>
        {children}
      </div>
    </div>
  );
}
interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
}
export function Field({ id, label, hint, error, ...input }: FieldProps) {
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...input}
      />
      {note && (
        <div
          id={`${id}-note`}
          className={error ? "field-error" : "field-hint"}
          role={error ? "alert" : undefined}
        >
          {note}
        </div>
      )}
    </div>
  );
}
export function NameField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (name: string) => void;
  error?: string;
}) {
  const t = useMessages().auth;
  return (
    <Field
      id="auth-name"
      label={t.playerName}
      hint={t.nameHint}
      error={error}
      value={value}
      onChange={(e) => onChange(e.target.value.toUpperCase())}
      maxLength={NAME_MAX}
      autoComplete="username"
      autoCapitalize="characters"
      spellCheck={false}
      placeholder="PX_KAI"
    />
  );
}
