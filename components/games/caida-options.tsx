"use client";
import { useSyncExternalStore } from "react";
import { SCREEN_THEME_IDS, useMessages, useScreenTheme, useSkin } from "@/components/games/preferences";
import { getSound, serverSound, setVolume, subscribeSound, toggleMute, unlockAudio } from "@/lib/caida/audio";
import { CHALLENGES, getLevelStats, isUnlocked } from "@/lib/caida/challenges";
import { SKINS } from "@/lib/caida/skins";
import type { GameOptions } from "@/lib/engine";
import type { Messages } from "@/lib/i18n/dictionary";
type Challenge = GameOptions["challenge"];
interface CaidaOptionsProps {
  challenge: Challenge;
  onChallenge: (challenge: Challenge) => void;
  locked: boolean; // con la partida en marcha no se cambia de modo
}
// El foco se suelta para que las flechas y Espacio sigan siendo del juego.
const release = () => (document.activeElement as HTMLElement | null)?.blur();
export function CaidaOptions({ challenge, onChallenge, locked }: Readonly<CaidaOptionsProps>) {
  const t = useMessages();
  const text = (id: string) => t.caida.challenges[id as keyof Messages["caida"]["challenges"]];
  const [theme, setTheme] = useScreenTheme();
  const [skin, setSkin] = useSkin();
  const sound = useSyncExternalStore(subscribeSound, getSound, serverSound);
  const def = CHALLENGES.find((c) => c.id === challenge?.id);
  const stats = def && challenge ? getLevelStats(def.id, challenge.level) : null;
  return (
    <div className="game-options">
      <label>
        {t.options.mode}
        <select
          value={challenge?.id ?? ""}
          disabled={locked}
          onChange={(e) => {
            onChallenge(e.target.value ? { id: e.target.value, level: 0 } : null);
            release();
          }}
        >
          <option value="">{t.options.classic}</option>
          {CHALLENGES.map((c) => (
            <option key={c.id} value={c.id}>
              {t.options.challengePrefix(text(c.id).name)}
            </option>
          ))}
        </select>
      </label>
      {def && challenge && (
        <label>
          {t.options.level}
          <select
            value={challenge.level}
            disabled={locked}
            onChange={(e) => {
              onChallenge({ id: def.id, level: Number(e.target.value) });
              release();
            }}
          >
            {def.levels.map((_, i) => (
              <option key={i} value={i} disabled={!isUnlocked(def.id, i)}>
                {isUnlocked(def.id, i) ? "" : "🔒 "}
                {i + 1}: {text(def.id).levels[i]}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {t.options.skin}
        <select
          value={skin}
          onChange={(e) => {
            setSkin(e.target.value as typeof skin);
            release();
          }}
        >
          {Object.values(SKINS).map((s) => (
            <option key={s.id} value={s.id}>
              {t.skins[s.id]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t.options.theme}
        <select
          value={theme}
          onChange={(e) => {
            setTheme(e.target.value as typeof theme);
            release();
          }}
        >
          {SCREEN_THEME_IDS.map((id) => (
            <option key={id} value={id}>
              {t.themes[id]}
            </option>
          ))}
        </select>
      </label>
      <div className="sound">
        <button
          type="button"
          aria-pressed={sound.muted}
          onClick={() => {
            unlockAudio();
            toggleMute();
            release();
          }}
        >
          {sound.muted || sound.volume === 0 ? t.options.muted : t.options.sound}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          aria-label={t.options.volume}
          value={Math.round(sound.volume * 100)}
          onChange={(e) => {
            unlockAudio();
            setVolume(Number(e.target.value) / 100);
          }}
          onPointerUp={release}
        />
      </div>
      {def && (
        <p>
          {text(def.id).desc}
          {stats?.attempts ? t.options.record(stats.wins, stats.attempts, stats.bestText) : ""}
        </p>
      )}
    </div>
  );
}
