"use client";
import { useEffect, useRef, useState } from "react";
import { useMessages } from "@/components/games/preferences";
import { UserAvatar } from "@/components/user-avatar";
import type { User } from "@/lib/session";
// Desplegable de la cuenta en la barra. Se cierra con Esc, con un clic fuera o
// al salir de él con el tabulador.
export function AccountMenu({
  user,
  onSignOut,
}: {
  user: User;
  onSignOut: () => void;
}) {
  const t = useMessages().nav;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className="account-menu"
      onBlur={(e) => {
        // Sin destino (clic en una zona sin foco) ya lo cubre el pointerdown.
        const to = e.relatedTarget;
        if (to && !e.currentTarget.contains(to)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="btn ghost auth-btn account-trigger"
        aria-expanded={open}
        aria-controls="account-panel"
        aria-label={`${t.accountMenu}: ${user.name}`}
        onClick={() => setOpen((v) => !v)}
      >
        <UserAvatar user={user} />
        <span className="account-trigger-name">{user.name}</span>
        <span className="account-caret" aria-hidden="true">
          {open ? "▴" : "▾"}
        </span>
      </button>
      <div id="account-panel" className="account-panel" hidden={!open}>
        <AccountCard user={user} />
        <button type="button" className="btn magenta" onClick={onSignOut}>
          {t.signOut}
        </button>
      </div>
    </div>
  );
}
// Foto, nombre y correo: la usan el desplegable y el menú móvil.
export function AccountCard({ user }: { user: User }) {
  return (
    <div className="account-card">
      <UserAvatar user={user} />
      <div>
        <div className="account-name">{user.name}</div>
        <div className="account-email">{user.email}</div>
      </div>
    </div>
  );
}
