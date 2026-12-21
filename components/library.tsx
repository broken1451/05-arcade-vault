"use client";
import { useMemo, useState } from "react";
import { CATS } from "@/lib/games";
import type { Category, Game } from "@/lib/games";
import { GameCard } from "@/components/game-card";
import { useMessages } from "@/components/games/preferences";
import { localizeGame } from "@/lib/i18n/dictionary";
type Filter = (typeof CATS)[number];
export function Library({ games }: { games: Game[] }) {
  const m = useMessages();
  const t = m.library;
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Filter>("TODOS");
  const filtered = useMemo(() => {
    const needle = q.toLowerCase();
    return games.filter(
      (g) =>
        (cat === "TODOS" || g.cat === (cat as Category)) &&
        (localizeGame(g, m).title.toLowerCase().includes(needle) || g.title.toLowerCase().includes(needle)),
    );
  }, [games, q, cat, m]);
  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">{t.title}</h1>
        <div className="sub">
          {t.sub} <span className="blink">_</span>
        </div>
      </section>
      <div className="av-filters">
        <div className="av-search">
          <span className="ico">⌕</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.searchPlaceholder}
          />
        </div>
        <div className="av-chips">
          {CATS.map((c) => (
            <button
              key={c}
              type="button"
              className={"chip" + (cat === c ? " active" : "")}
              onClick={() => setCat(c)}
            >
              {t.cats[c]}
            </button>
          ))}
        </div>
      </div>
      <div className="av-grid">
        {filtered.map((g) => (
          <GameCard key={g.id} game={g} />
        ))}
        {filtered.length === 0 && (
          <div
            style={{
              gridColumn: "1 / -1",
              textAlign: "center",
              padding: 80,
              color: "var(--ink-faint)",
            }}
          >
            <div className="pixel" style={{ fontSize: 14, color: "var(--magenta)", marginBottom: 12 }}>
              {t.noResults}
            </div>
            <div>{t.noResultsHint}</div>
          </div>
        )}
      </div>
    </div>
  );
}
