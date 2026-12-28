// Copias en canvas auxiliares de lo que no cambia (con su brillo): se pinta una vez y se copia en cada fotograma.
export function createSprites() {
  const sprites = new Map<string, HTMLCanvasElement>();
  let drawnScale = 0;
  return {
    clear: () => sprites.clear(),
    // Copia en (x, y), esquina superior izquierda en unidades lógicas, el dibujo `key` de width×height.
    // `paint` dibuja en (0, 0) con la misma escala que `ctx`; `margin` deja sitio al brillo.
    // La clave debe incluir todo lo que cambia el dibujo salvo la escala, que vacía las copias.
    stamp(
      ctx: CanvasRenderingContext2D,
      key: string,
      x: number,
      y: number,
      width: number,
      height: number,
      margin: number,
      paint: (target: CanvasRenderingContext2D, scale: number) => void,
    ) {
      const view = ctx.getTransform();
      const scale = view.a;
      if (scale !== drawnScale) {
        sprites.clear();
        drawnScale = scale;
      }
      const pad = Math.ceil(margin * scale);
      let sprite = sprites.get(key);
      if (!sprite) {
        sprite = document.createElement("canvas");
        sprite.width = Math.ceil(width * scale) + pad * 2;
        sprite.height = Math.ceil(height * scale) + pad * 2;
        const target = sprite.getContext("2d");
        if (!target) return;
        target.setTransform(scale, 0, 0, scale, pad, pad);
        paint(target, scale);
        sprites.set(key, sprite);
      }
      // En píxeles reales enteros, para que la copia no salga borrosa.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(
        sprite,
        Math.round(view.e + x * scale) - pad,
        Math.round(view.f + y * scale) - pad,
      );
      ctx.setTransform(view);
    },
  };
}
