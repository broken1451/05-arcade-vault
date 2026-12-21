"use client";
// Selector ligero de skin para juegos sin `extras`; reutiliza el estilo de `.game-options`.
interface SkinPickerProps {
  value: string;
  options: readonly { id: string; name: string }[];
  onChange: (id: string) => void;
}
export function SkinPicker({
  value,
  options,
  onChange,
}: Readonly<SkinPickerProps>) {
  return (
    <div className="game-options">
      <label>
        Skin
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
              {s.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
