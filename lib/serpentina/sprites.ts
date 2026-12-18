// Frutas de la fila central de /games/serpentina/fruits.png (3790 x 442 px).
// Coordenadas tomadas de references/sources-assets/snake-assets/sprites.js.
export type SpriteRect = { x: number; y: number; w: number; h: number };
const ROW_Y = 136;
const ROW_H = 160;
const fruit = (x: number, w: number): SpriteRect => ({ x, y: ROW_Y, w, h: ROW_H });
export const FRUIT_SPRITES: readonly SpriteRect[] = [
  fruit(34, 110), // banana
  fruit(186, 150), // orange
  fruit(378, 110), // grape
  fruit(540, 130), // garlic
  fruit(712, 130), // eggplant
  fruit(894, 110), // strawberry
  fruit(1066, 110), // cherry
  fruit(1228, 130), // carrot
  fruit(1400, 130), // mushroom
  fruit(1582, 110), // broccoli
  fruit(1734, 150), // watermelon
  fruit(1906, 150), // pepper
  fruit(2068, 170), // kiwi
  fruit(2250, 140), // lemon
  fruit(2432, 130), // peach
  fruit(2604, 130), // peanut
  fruit(2786, 110), // apple
  fruit(2948, 130), // tomato
  fruit(3110, 150), // berries
  fruit(3302, 110), // grapes2
  fruit(3454, 150), // pineapple
  fruit(3637, 130), // melon
];
