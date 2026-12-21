"use client";
import Link from "next/link";
import { useMessages } from "@/components/games/preferences";
export default function NotFound() {
  const m = useMessages();
  return (
    <div className="fade-in" style={{ textAlign: "center", padding: "120px 24px" }}>
      <div className="pixel neon-magenta" style={{ fontSize: 28, marginBottom: 16 }}>
        404
      </div>
      <div className="pixel neon-cyan" style={{ fontSize: 14, marginBottom: 12 }}>
        {m.states.notFoundTitle}
      </div>
      <p style={{ color: "var(--ink-faint)", marginBottom: 32 }}>
        {m.states.notFoundText}
      </p>
      <Link href="/games" className="btn">
        {m.player.backToVault}
      </Link>
    </div>
  );
}
