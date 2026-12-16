"use client";
import { useEffect, useEffectEvent } from "react";
const CONTROLS = [
  { keys: ["←", "→"], action: "Rotar" },
  { keys: ["↑"], action: "Propulsar" },
  { keys: ["Espacio"], action: "Disparar" },
  { keys: ["P", "Esc"], action: "Pausa" },
];
export function AsteroidsStart({ onStart }: Readonly<{ onStart: () => void }>) {
  const handleStart = useEffectEvent(onStart);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.matches("input, textarea, select")) return;
      e.preventDefault(); // ni desplaza la página ni pulsa el botón con el foco
      if (!e.repeat) handleStart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <div className="ast-start">
      <h2 className="neon-cyan">ASTEROIDES</h2>
      <dl>
        {CONTROLS.map(({ keys, action }) => (
          <div key={action}>
            <dt>
              {keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
      <p className="neon-yellow">PULSA ESPACIO PARA EMPEZAR</p>
    </div>
  );
}
