"use client";
import { useMessages } from "@/components/games/preferences";
export function Footer() {
  const t = useMessages().footer;
  return (
    <footer
      style={{
        borderTop: "1px solid var(--line)",
        padding: "20px 32px",
        textAlign: "center",
        color: "var(--ink-faint)",
        fontFamily: "var(--mono)",
        fontSize: 11,
        letterSpacing: "0.16em",
      }}
    >
      {t.text}
    </footer>
  );
}
