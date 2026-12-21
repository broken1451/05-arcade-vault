"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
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
            <Link key={l.href} href={l.href} className={l.active ? "active" : ""}>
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
          <button type="button" className="btn ghost auth-btn" onClick={signOut}>
            {user.name} ▾
          </button>
        ) : (
          <Link href="/auth" className="btn auth-btn">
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
      <div className={"av-mobile-backdrop" + (open ? " open" : "")} onClick={close}></div>
      <aside className={"av-mobile-panel" + (open ? " open" : "")}>
        <div className="pixel neon-cyan" style={{ fontSize: 11, marginBottom: 16 }}>
          {t.menuTitle}
        </div>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={l.active ? "active" : ""} onClick={close}>
            {l.label}
          </Link>
        ))}
        <Link href="/auth" className={isAuth ? "active" : ""} onClick={close}>
          {user ? t.account : t.signIn}
        </Link>
        <LangSwitch className="in-panel" />
        <div style={{ flex: 1 }}></div>
        <div className="pixel" style={{ fontSize: 9, color: "var(--ink-faint)", letterSpacing: "0.16em" }}>
          {t.credits}
        </div>
      </aside>
    </>
  );
}
