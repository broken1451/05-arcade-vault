export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type NeonColor = "cyan" | "magenta" | "green" | "yellow";
export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: NeonColor;
  hasLeaderboard: boolean;
  best: number | null; // null: sin puntuaciones
  plays: number;
}
export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // ISO (created_at); se formatea en el cliente según el idioma
}
export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const;
