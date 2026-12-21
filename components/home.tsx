"use client";
import Link from "next/link";
import { Suspense, use } from "react";
import { useMessages } from "@/components/games/preferences";
import { useReveal } from "@/components/use-reveal";
import { formatNumber, localizeGame } from "@/lib/i18n/dictionary";
import type { Game, NeonColor } from "@/lib/games";
type IconKind = "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";
const FEATURES: { i: IconKind; c: NeonColor }[] = [
  { i: "GAMEPAD", c: "cyan" },
  { i: "FREE", c: "yellow" },
  { i: "TROPHY", c: "magenta" },
  { i: "ROCKET", c: "green" },
];
const RECENT_SCORES = [
  { p: "NEONFOX",  g: "Caída",       s: 184220, m: 2,  c: "magenta" },
  { p: "PX_KAI",   g: "Glotón",      s: 96400,  m: 5,  c: "yellow" },
  { p: "Z3R0COOL", g: "Invasores",   s: 54190,  m: 8,  c: "green" },
  { p: "VAULT_07", g: "Asteroides",  s: 41200,  m: 12, c: "cyan" },
  { p: "GLITCHA",  g: "Bloque Buster", s: 28450,  m: 18, c: "cyan" },
  { p: "ARKADYA",  g: "Serpentina",  s: 7820,   m: 24, c: "green" },
  { p: "CYBER_LU", g: "Ranaria",     s: 18900,  m: 31, c: "yellow" },
];
const TOP_PLAYERS = [
  { r: 1, p: "NEONFOX",  s: 312840 },
  { r: 2, p: "PX_KAI",   s: 248110 },
  { r: 3, p: "M00NRYU",  s: 196720 },
  { r: 4, p: "VAULT_07", s: 154300 },
  { r: 5, p: "GLITCHA",  s: 138900 },
];
function FloatingSilhouettes() {
  // Decorative pixel silhouettes of classic arcade shapes
  return (
    <div className="home-silos" aria-hidden="true">
      <svg className="silo s1" viewBox="0 0 40 32"><g fill="#00f5ff">
        <rect x="6" y="4" width="4" height="4"/><rect x="30" y="4" width="4" height="4"/>
        <rect x="2" y="8" width="36" height="4"/>
        <rect x="2" y="12" width="4" height="4"/><rect x="14" y="12" width="4" height="4"/><rect x="22" y="12" width="4" height="4"/><rect x="34" y="12" width="4" height="4"/>
        <rect x="2" y="16" width="36" height="4"/>
        <rect x="6" y="20" width="4" height="4"/><rect x="30" y="20" width="4" height="4"/>
      </g></svg>
      <svg className="silo s2" viewBox="0 0 32 32"><g fill="#ff006e">
        <rect x="8" y="0" width="16" height="4"/>
        <rect x="4" y="4" width="24" height="4"/>
        <rect x="0" y="8" width="32" height="12"/>
        <rect x="0" y="20" width="6" height="6"/><rect x="10" y="20" width="4" height="6"/><rect x="18" y="20" width="4" height="6"/><rect x="26" y="20" width="6" height="6"/>
      </g></svg>
      <svg className="silo s3" viewBox="0 0 32 32"><g fill="#f5ff00">
        <rect x="10" y="0" width="12" height="4"/>
        <rect x="6" y="4" width="20" height="4"/>
        <rect x="4" y="8" width="6" height="6"/><rect x="22" y="8" width="6" height="6"/>
        <rect x="2" y="14" width="28" height="10"/>
        <rect x="6" y="24" width="4" height="4"/><rect x="14" y="24" width="4" height="4"/><rect x="22" y="24" width="4" height="4"/>
      </g></svg>
      <svg className="silo s4" viewBox="0 0 24 24"><g fill="#00ff88">
        <rect x="10" y="0" width="4" height="24"/>
        <rect x="0" y="10" width="24" height="4"/>
        <rect x="6" y="6" width="12" height="12" fill="none" stroke="#00ff88" strokeWidth="2"/>
      </g></svg>
      {/* s5: UFO / platillo */}
      <svg className="silo s5" viewBox="0 0 36 24"><g fill="#aa00ff">
        <rect x="14" y="2" width="8" height="4"/>
        <rect x="10" y="6" width="16" height="4"/>
        <rect x="4" y="10" width="28" height="4"/>
        <rect x="0" y="14" width="36" height="4"/>
        <rect x="6" y="18" width="4" height="2"/><rect x="16" y="18" width="4" height="2"/><rect x="26" y="18" width="4" height="2"/>
      </g></svg>
      {/* s6: Moneda */}
      <svg className="silo s6" viewBox="0 0 20 20"><g fill="#ffcf3a">
        <rect x="6" y="0" width="8" height="2"/>
        <rect x="2" y="2" width="16" height="2"/>
        <rect x="0" y="4" width="20" height="12"/>
        <rect x="2" y="16" width="16" height="2"/>
        <rect x="6" y="18" width="8" height="2"/>
        <rect x="8" y="4" width="4" height="12" fill="#0a0a0f"/>
      </g></svg>
      {/* s7: Corazón pixel */}
      <svg className="silo s7" viewBox="0 0 24 22"><g fill="#ff3060">
        <rect x="2" y="2" width="6" height="2"/><rect x="16" y="2" width="6" height="2"/>
        <rect x="0" y="4" width="10" height="4"/><rect x="14" y="4" width="10" height="4"/>
        <rect x="0" y="8" width="24" height="4"/>
        <rect x="2" y="12" width="20" height="2"/>
        <rect x="4" y="14" width="16" height="2"/>
        <rect x="6" y="16" width="12" height="2"/>
        <rect x="8" y="18" width="8" height="2"/>
        <rect x="10" y="20" width="4" height="2"/>
      </g></svg>
      {/* s8: D-pad */}
      <svg className="silo s8" viewBox="0 0 24 24"><g fill="#00d4ff">
        <rect x="8" y="2" width="8" height="6"/>
        <rect x="2" y="8" width="20" height="8"/>
        <rect x="8" y="16" width="8" height="6"/>
        <rect x="11" y="6" width="2" height="2" fill="#0a0a0f"/>
        <rect x="11" y="16" width="2" height="2" fill="#0a0a0f"/>
        <rect x="4" y="11" width="2" height="2" fill="#0a0a0f"/>
        <rect x="18" y="11" width="2" height="2" fill="#0a0a0f"/>
      </g></svg>
    </div>
  );
}
function MiniCard({ game: raw }: { game: Game }) {
  const game = localizeGame(raw, useMessages());
  return (
    <Link href={`/games/${game.id}`} className="mini-card">
      <div className="mini-cover">
        <div className={"cover-bg " + game.cover}></div>
      </div>
      <div className="mini-meta">
        <div className="mini-title">{game.title}</div>
        <div className="mini-cat">{game.cat}</div>
      </div>
    </Link>
  );
}
function GamesRail({ games }: { games: Promise<Game[]> }) {
  return use(games)
    .slice(0, 6)
    .map((g) => <MiniCard key={g.id} game={g} />);
}
function FeatureIcon({ kind }: { kind: IconKind }) {
  // Pixel-style 12x12 SVG icons drawn from rects, glow per parent color
  const C = "currentColor";
  if (kind === "GAMEPAD") return (
    <svg className="ft-icon" viewBox="0 0 16 16"><g fill={C}>
      <rect x="2" y="6" width="12" height="6"/>
      <rect x="0" y="8" width="2" height="4"/><rect x="14" y="8" width="2" height="4"/>
      <rect x="3" y="8" width="2" height="2"/><rect x="2" y="9" width="4" height="0.5"/>
      <rect x="11" y="7" width="1.5" height="1.5"/><rect x="11" y="10" width="1.5" height="1.5"/>
    </g></svg>
  );
  if (kind === "FREE") return (
    <svg className="ft-icon" viewBox="0 0 16 16"><g fill={C}>
      <rect x="3" y="3" width="10" height="10" fill="none" stroke={C} strokeWidth="1.5"/>
      <rect x="5" y="6" width="1.5" height="4"/><rect x="5" y="6" width="4" height="1.5"/><rect x="5" y="8" width="3" height="1"/>
      <rect x="10" y="6" width="1.5" height="4"/>
    </g></svg>
  );
  if (kind === "TROPHY") return (
    <svg className="ft-icon" viewBox="0 0 16 16"><g fill={C}>
      <rect x="3" y="2" width="10" height="2"/>
      <rect x="3" y="2" width="2" height="6"/><rect x="11" y="2" width="2" height="6"/>
      <rect x="5" y="8" width="6" height="2"/>
      <rect x="7" y="10" width="2" height="3"/>
      <rect x="5" y="13" width="6" height="1.5"/>
      <rect x="1" y="3" width="2" height="3"/><rect x="13" y="3" width="2" height="3"/>
    </g></svg>
  );
  if (kind === "ROCKET") return (
    <svg className="ft-icon" viewBox="0 0 16 16"><g fill={C}>
      <rect x="7" y="1" width="2" height="2"/>
      <rect x="6" y="3" width="4" height="2"/>
      <rect x="5" y="5" width="6" height="6"/>
      <rect x="4" y="11" width="2" height="2"/><rect x="10" y="11" width="2" height="2"/>
      <rect x="7" y="6" width="2" height="2" fill="#0a0a0f"/>
      <rect x="6" y="13" width="1" height="2"/><rect x="9" y="13" width="1" height="2"/>
    </g></svg>
  );
  return null;
}
export function Home({ games }: { games: Promise<Game[]> }) {
  const rootRef = useReveal();
  const m = useMessages();
  const t = m.home;
  return (
    <div ref={rootRef} className="home fade-in">
      {/* HERO */}
      <section className="home-hero">
        <FloatingSilhouettes />
        <div className="home-hero-inner">
          <div className="hero-eyebrow pixel neon-yellow">{t.eyebrow}<span className="blink">_</span></div>
          <h1 className="home-title">
            <span className="line-1">{t.title[0]}</span>
            <span className="line-2">{t.title[1]}</span>
            <span className="line-3">{t.title[2]}</span>
          </h1>
          <p className="home-sub">
            {t.sub[0]}<br/>
            {t.sub[1]}
          </p>
          <div className="home-ctas">
            <Link className="btn xl pulse" href="/games">{t.explore}</Link>
            <Link className="btn xl magenta" href="/auth">{t.createAccount}</Link>
          </div>
          <div className="hero-scroll" aria-hidden="true">
            <span>{t.scroll}</span>
            <span className="arrow">▼</span>
          </div>
        </div>
      </section>
      {/* WHY */}
      <section className="home-section reveal">
        <div className="section-head">
          <div className="kicker pixel neon-magenta">{"// 01"}</div>
          <h2 className="section-title">{t.whyTitle}</h2>
          <div className="section-rule"></div>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f, i) => (
            <div key={f.i} className={"feature-card " + f.c} style={{ transitionDelay: (i * 80) + "ms" }}>
              <FeatureIcon kind={f.i} />
              <div className="ft-title pixel">{t.features[i].t}</div>
              <div className="ft-desc">{t.features[i].d}</div>
            </div>
          ))}
        </div>
      </section>
      {/* GAMES PREVIEW */}
      <section className="home-section reveal">
        <div className="section-head">
          <div className="kicker pixel neon-cyan">{"// 02"}</div>
          <h2 className="section-title">{t.gamesTitle}</h2>
          <div className="section-rule"></div>
        </div>
        <div className="mini-rail">
          <Suspense
            fallback={
              <div className="mono mini-rail-loading" role="status">
                {m.states.loadingGames}<span className="blink">_</span>
              </div>
            }
          >
            <GamesRail games={games} />
          </Suspense>
        </div>
        <div style={{ textAlign: "center", marginTop: 24 }}>
          <Link className="btn lg" href="/games">{t.viewAll}</Link>
        </div>
      </section>
      {/* STATS */}
      <section className="home-stats reveal">
        <div className="stats-inner">
          {t.stats.map((st, i) => (
            <div key={st.u} className="stat-block" style={{ transitionDelay: (i * 90) + "ms" }}>
              <div className="stat-n neon-yellow">{st.n}</div>
              <div className="stat-u pixel">{st.u}</div>
              <div className="stat-s">{st.s}</div>
            </div>
          ))}
        </div>
      </section>
      {/* RECENT ACTIVITY / LEADERBOARD */}
      <section className="home-section reveal">
        <div className="section-head">
          <div className="kicker pixel neon-yellow">{"// 03"}</div>
          <h2 className="section-title">{t.liveTitle}</h2>
          <div className="section-rule"></div>
        </div>
        <div className="activity-grid">
          <div className="activity-card">
            <div className="ac-head">
              <div className="ac-title pixel">{t.latestScores}</div>
            </div>
            <div className="ticker">
              {RECENT_SCORES.map((r, i) => (
                <div key={r.p} className="tick-row" style={{ animationDelay: (i * 60) + "ms" }}>
                  <span className={"tk-p neon-" + r.c}>{r.p}</span>
                  <span className="tk-mid">▸ {r.g}</span>
                  <span className="tk-s">+{formatNumber(r.s, m.numberLocale)}</span>
                  <span className="tk-t">{t.minutesAgo(r.m)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="activity-card">
            <div className="ac-head">
              <div className="ac-title pixel neon-magenta">{t.topToday}</div>
              <Link className="lb-link" href="/salon">{t.viewHall}</Link>
            </div>
            <div className="top-list">
              {TOP_PLAYERS.map((r, i) => (
                <div key={r.p} className={"top-row" + (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")}>
                  <span className="tp-rk">#{String(r.r).padStart(2, "0")}</span>
                  <span className="tp-bar"><span className="tp-fill" style={{ width: (100 - i * 16) + "%" }}></span></span>
                  <span className="tp-p">{r.p}</span>
                  <span className="tp-s">{formatNumber(r.s, m.numberLocale)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      {/* PRICING */}
      <section className="home-section reveal">
        <div className="section-head">
          <div className="kicker pixel neon-green">{"// 04"}</div>
          <h2 className="section-title">{t.pricingTitle}</h2>
          <div className="section-rule"></div>
        </div>
        <div className="pricing-grid">
          <div className="price-card">
            <div className="pc-label pixel">{t.planLabel}</div>
            <div className="pc-name pixel">{t.planName}</div>
            <div className="pc-amount">
              <span className="pc-amount-n">$0</span>
              <span className="pc-amount-u">{t.planPer}</span>
            </div>
            <div className="pc-tag">{t.planTag}</div>
            <ul className="pc-list">
              {t.planList.map((li) => (
                <li key={li}>{li}</li>
              ))
              }
            </ul>
            <Link className="btn xl pulse" style={{ width: "100%" }} href="/auth">{t.startFree}</Link>
            <div className="pc-foot">{t.planFoot}</div>
            <div className="pc-stamp pixel">{t.stamp[0]}<br/>{t.stamp[1]}</div>
          </div>
          <div className="pricing-faq">
            {t.faqs.map((f) => (
              <div key={f.q} className="faq-item">
                <div className="faq-q pixel">{f.q}</div>
                <div className="faq-a">{f.a}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* FINAL CTA */}
      <section className="home-final reveal">
        <h2 className="final-title pixel">{t.readyTitle}</h2>
        <Link className="btn xl pulse final-cta" href="/games">{t.insertCoin}</Link>
        <div className="final-tag">{t.finalTag}</div>
      </section>
    </div>
  );
}
