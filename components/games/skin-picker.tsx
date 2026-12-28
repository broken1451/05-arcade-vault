"use client";
import { useMessages } from "@/components/games/preferences";
import type { Messages } from "@/lib/i18n/dictionary";
// Selector ligero de skin para juegos sin `extras`; reutiliza el estilo de `.game-options`.
interface SkinPickerProps {
  value: string;
  options: readonly { id: string }[];
  onChange: (id: string) => void;
}
export function SkinPicker({
  value,
  options,
  onChange,
}: Readonly<SkinPickerProps>) {
  const t = useMessages();
  return (
    <div className="game-options skin-picker">
      <label>
        {t.options.skin}
        <select
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            // El foco se suelta para que las flechas y Espacio sigan siendo del juego.
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {t.skins[s.id as keyof Messages["skins"]]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
