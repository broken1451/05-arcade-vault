"use client";
import { useLang } from "@/components/games/preferences";
import { LANGS } from "@/lib/i18n/dictionary";
// Selector ES/EN: dos teclas, la activa brilla como el enlace activo de la cabecera.
export function LangSwitch({ className = "" }: Readonly<{ className?: string }>) {
  const [lang, setLang] = useLang();
  return (
    <div className={`lang-switch ${className}`.trim()} role="group" aria-label="Language / Idioma">
      {[...LANGS].reverse().map((id) => (
        <button
          key={id}
          type="button"
          lang={id}
          aria-pressed={lang === id}
          onClick={() => setLang(id)}
        >
          {id.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
