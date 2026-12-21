"use client";
import { useMessages } from "@/components/games/preferences";
export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useMessages().states;
  return (
    <div className="av-state fade-in" role="alert">
      <div className="pixel neon-magenta av-state-title">{t.lostSignal}</div>
      <p>{t.loadError}</p>
      <button type="button" className="btn lg" onClick={() => retry()}>
        {t.retry}
      </button>
    </div>
  );
}
