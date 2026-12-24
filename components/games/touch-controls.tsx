"use client";
import { useEffect, useRef, type PointerEvent } from "react";
import { useMessages } from "@/components/games/preferences";
import type { TouchButton } from "@/components/games/registry";
// Cadencia parecida a la repetición de un teclado.
const REPEAT_DELAY = 170;
const REPEAT_INTERVAL = 50;
interface Press {
  code: string;
  element: HTMLElement;
  timer?: ReturnType<typeof setTimeout>;
}
// Triángulos del D-pad en un viewBox de 24x24.
const ARROWS = {
  up: "M12 4 L20 16 L4 16 Z",
  left: "M16 4 L16 20 L4 12 Z",
  right: "M8 4 L20 12 L8 20 Z",
  down: "M4 8 L20 8 L12 20 Z",
};
const DPAD = ["up", "left", "right", "down"] as const;
const send = (type: "keydown" | "keyup", code: string, repeat = false) =>
  window.dispatchEvent(
    new KeyboardEvent(type, {
      code,
      repeat,
      bubbles: true,
      cancelable: true,
    }),
  );
interface TouchControlsProps {
  buttons: TouchButton[];
  paused: boolean;
  onTogglePause: () => void;
}
export function TouchControls({
  buttons,
  paused,
  onTogglePause,
}: Readonly<TouchControlsProps>) {
  const t = useMessages();
  // Una pulsación por dedo (`pointerId`). Se lleva aquí porque los motores
  // pueden ignorar eventos en pausa y la tecla quedaría "pegada".
  const presses = useRef(new Map<number, Press>());
  const release = (pointerId: number) => {
    const press = presses.current.get(pointerId);
    if (!press) return;
    presses.current.delete(pointerId);
    clearTimeout(press.timer);
    // Con otro dedo en el mismo botón, la tecla sigue abajo.
    if ([...presses.current.values()].some((p) => p.code === press.code))
      return;
    delete press.element.dataset.held;
    send("keyup", press.code);
  };
  const releaseAll = () => {
    for (const pointerId of [...presses.current.keys()]) release(pointerId);
  };
  const press = (
    e: PointerEvent<HTMLButtonElement>,
    { code, repeat }: TouchButton,
  ) => {
    e.preventDefault(); // sin foco ni eventos de ratón emulados
    if (paused) return;
    const element = e.currentTarget;
    element.setPointerCapture(e.pointerId);
    element.dataset.held = "";
    const held = [...presses.current.values()].some((p) => p.code === code);
    const current: Press = { code, element };
    presses.current.set(e.pointerId, current);
    if (held) return;
    send("keydown", code);
    if (!repeat) return;
    const tick = () => {
      send("keydown", code, true);
      current.timer = setTimeout(tick, REPEAT_INTERVAL);
    };
    current.timer = setTimeout(tick, REPEAT_DELAY);
  };
  // Con el puntero capturado no llega `pointerleave` al salir del botón.
  const releaseOutside = (e: PointerEvent<HTMLButtonElement>) => {
    if (!presses.current.has(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX >= box.left &&
      e.clientX <= box.right &&
      e.clientY >= box.top &&
      e.clientY <= box.bottom;
    if (!inside) release(e.pointerId);
  };
  useEffect(() => {
    if (paused) releaseAll();
  });
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onVisibility);
      releaseAll();
    };
    // `releaseAll` solo lee el ref: vale la del primer render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Los huecos que el juego no usa se dibujan deshabilitados; `c` ni se dibuja.
  const slot = (area: TouchButton["area"]) => {
    const button = buttons.find((b) => b.area === area);
    const arrow = DPAD.find((direction) => direction === area);
    return (
      <button
        key={area}
        type="button"
        className="touch-btn"
        data-area={area}
        disabled={!button}
        aria-hidden={!button || undefined}
        aria-label={button && t.touch.buttons[button.labelKey]}
        onPointerDown={button && ((e) => press(e, button))}
        onPointerMove={releaseOutside}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onLostPointerCapture={(e) => release(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {arrow ? (
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22">
            <path d={ARROWS[arrow]} fill="currentColor" />
          </svg>
        ) : (
          <span aria-hidden="true">{area.toUpperCase()}</span>
        )}
      </button>
    );
  };
  return (
    <div className="touch-controls">
      <div className="touch-dpad">
        {DPAD.map(slot)}
        <span className="touch-hub" aria-hidden="true">
          <span className="touch-gem" />
        </span>
      </div>
      <div className="touch-actions">
        {buttons.some((b) => b.area === "c") && slot("c")}
        {slot("b")}
        {slot("a")}
      </div>
      {/* Con `pointerdown` responde aunque otro dedo siga en el mando. */}
      <button
        type="button"
        className="touch-pause"
        onPointerDown={(e) => {
          e.preventDefault();
          onTogglePause();
        }}
        // `detail` 0: activado sin puntero (lector de pantalla o teclado).
        onClick={(e) => e.detail === 0 && onTogglePause()}
      >
        {paused ? t.player.resume : t.player.pause}
      </button>
    </div>
  );
}
