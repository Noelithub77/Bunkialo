/** Cards the phone pins on its own while the app is closed. Times are epoch milliseconds. */
export type LiveCardKind = "morning" | "class" | "walk" | "meal" | "deadline";

/** A drawing made of SVG paths and labels, painted into a notification picture. */
export interface LivePicture {
  width: number;
  height: number;
  /** A photo shipped with the native module, drawn behind everything. */
  photo?: string;
  shapes: { d: string; fill?: string; stroke?: string; width?: number; dash?: number }[];
  /** Labels get a dark edge so they read over a drawing, unless they are plain. */
  labels: { x: number; y: number; text: string; size: number; color: string; align?: "left" | "center" | "right"; plain?: boolean }[];
}

export interface LiveCard {
  id: string;
  kind: LiveCardKind;
  /** When the card appears, when it starts counting to its end, and when it goes away. */
  from: number;
  start: number;
  end: number;
  title: string;
  text: string;
  /** Replaces the text while the picture is open. */
  detail?: string;
  /** Short times shown beside the app name before and after the start. */
  before: string;
  during: string;
  color: string;
  link: string;
  action?: string;
  picture?: LivePicture;
  /** A saved photo beside the text. */
  photo?: string;
  /** Moments to ask the LMS again whether the work is still due. */
  checks?: number[];
}
