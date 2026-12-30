"use client";
import Image from "next/image";
import { useLayoutEffect, useState } from "react";
import { useMessages } from "@/components/games/preferences";
// El contador es el número de la Pokédex nacional.
const LAST_POKEMON = 1025;
const ARTWORK_URL =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";
// Se monta con `key={id}`: cada Pokémon empieza en "loading".
function PokemonArt({ id }: { id: number }) {
  const t = useMessages().pokemon;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  return (
    <>
      <Image
        className={status === "ready" ? "poke-art is-ready" : "poke-art"}
        src={`${ARTWORK_URL}/${id}.png`}
        alt={t.alt(id)}
        width={475}
        height={475}
        unoptimized
        loading="eager"
        onLoad={() => setStatus("ready")}
        onError={() => setStatus("error")}
      />
      {status === "loading" && <p>{t.loading}</p>}
      {status === "error" && <p role="alert">{t.error}</p>}
    </>
  );
}
export function PokemonCounter() {
  const t = useMessages().pokemon;
  const [count, setCount] = useState(0);
  // Next oculta la ruta sin desmontarla: al salir, el contador vuelve a cero.
  useLayoutEffect(() => () => setCount(0), []);
  return (
    <div className="poke">
      <h1 className="poke-title">{t.title}</h1>
      <div className="poke-screen">
        {count === 0 ? <p>{t.empty}</p> : <PokemonArt key={count} id={count} />}
      </div>
      <output className="poke-count" aria-label={t.counter}>
        {String(count).padStart(4, "0")}
      </output>
      <div className="poke-actions">
        <button
          type="button"
          className="btn yellow xl"
          disabled={count === LAST_POKEMON}
          onClick={() => setCount((n) => Math.min(n + 1, LAST_POKEMON))}
        >
          {t.add}
        </button>
        <button
          type="button"
          className="btn ghost"
          disabled={count === 0}
          onClick={() => setCount(0)}
        >
          {t.reset}
        </button>
      </div>
    </div>
  );
}
