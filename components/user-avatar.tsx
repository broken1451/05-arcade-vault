"use client";
import { useState } from "react";
import type { User } from "@/lib/session";
const COLORS = ["cyan", "magenta", "yellow", "green", "orange", "violet"];
// Avatar de la cuenta: la foto de Google o GitHub y, si no hay o no carga,
// un marciano de píxeles que siempre es el mismo para cada nombre.
export function UserAvatar({ user }: { user: User }) {
  // La URL que falló: si cambia la foto, se vuelve a intentar.
  const [broken, setBroken] = useState<string | null>(null);
  const photo = user.avatarUrl !== broken ? user.avatarUrl : null;
  return (
    <span className="avatar" aria-hidden="true">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(photo)}
        />
      ) : (
        <PixelFace name={user.name} />
      )}
    </span>
  );
}
// Rejilla de 5x5 simétrica: 3 columnas salen del nombre y las otras 2 las reflejan.
function PixelFace({ name }: { name: string }) {
  let hash = 2166136261;
  for (const char of name) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  }
  const cells = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      const bit = y * 3 + Math.min(x, 4 - x);
      if ((hash >>> bit) & 1) {
        cells.push(
          <rect key={bit + "-" + x} x={x} y={y} width="1" height="1" />,
        );
      }
    }
  }
  return (
    <svg
      viewBox="-0.5 -0.5 6 6"
      shapeRendering="crispEdges"
      style={{ fill: `var(--${COLORS[(hash >>> 24) % COLORS.length]})` }}
    >
      {cells}
    </svg>
  );
}
