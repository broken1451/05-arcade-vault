"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AccountCard, AccountMenu } from "@/components/account-menu";
import { LangSwitch } from "@/components/lang-switch";
import { useMessages } from "@/components/games/preferences";
import { useSession } from "@/lib/session";
export function Nav() {
  const pathname = usePathname();
  const t = useMessages().nav;
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const links = [
    { href: "/home", label: t.home, active: pathname === "/home" },
    { href: "/games", label: t.games, active: pathname.startsWith("/games") },
    { href: "/salon", label: t.hall, active: pathname.startsWith("/salon") },
    { href: "/about", label: t.about, active: pathname.startsWith("/about") },
  ];
  const isAuth = pathname.startsWith("/auth");
  const close = () => setOpen(false);
  // Para volver a la página de origen después de entrar.
  const signInHref = isAuth
    ? "/auth"
    : `/auth?next=${encodeURIComponent(pathname)}`;
  return (
    <>
      <nav className="av-nav">
        <Link href="/home" className="logo" onClick={close}>
          <div className="logo-mark"></div>
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={l.active ? "active" : ""}
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="spacer"></div>
        <div className="coin-counter">
          <span className="coin"></span>
          <span>{t.credits}</span>
        </div>
        <LangSwitch className="in-bar" />
        {user ? (
          // La clave cierra el desplegable al cambiar de página.
          <AccountMenu key={pathname} user={user} onSignOut={signOut} />
        ) : (
          <Link href={signInHref} className="btn auth-btn">
            {t.signIn}
          </Link>
        )}
        <button
          type="button"
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label={t.menu}
        >
          ≡
        </button>
      </nav>
      <div
        className={"av-mobile-backdrop" + (open ? " open" : "")}
        onClick={close}
      ></div>
      <aside
        className={"av-mobile-panel" + (open ? " open" : "")}
        inert={!open}
      >
        <div
          className="pixel neon-cyan"
          style={{ fontSize: 11, marginBottom: 16 }}
        >
          {t.menuTitle}
        </div>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={l.active ? "active" : ""}
            onClick={close}
          >
            {l.label}
          </Link>
        ))}
        {user ? (
          <div className="account-mobile">
            <AccountCard user={user} />
            <button
              type="button"
              className="btn magenta"
              onClick={() => {
                close();
                signOut();
              }}
            >
              {t.signOut}
            </button>
          </div>
        ) : (
          <Link
            href={signInHref}
            className={isAuth ? "active" : ""}
            onClick={close}
          >
            {t.signIn}
          </Link>
        )}
        <LangSwitch className="in-panel" />
        <div style={{ flex: 1 }}></div>
        <div
          className="pixel"
          style={{
            fontSize: 9,
            color: "var(--ink-faint)",
            letterSpacing: "0.16em",
          }}
        >
          {t.credits}
        </div>
      </aside>
    </>
  );
}
