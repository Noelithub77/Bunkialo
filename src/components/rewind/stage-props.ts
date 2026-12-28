import type { Scene } from "./scenes/pen";

export interface StageProps {
  scene: Scene;
  /** The scene that breaks into dots to make this one. */
  before: Scene | null;
  width: number;
  height: number;
  /** Space kept free above the scene and below it, where the words go. */
  top: number;
  words: number;
}
