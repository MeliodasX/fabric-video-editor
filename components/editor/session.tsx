import { Canvas } from "fabric";
import { History } from "@/lib/fabric/history";
import { Playhead } from "@/lib/fabric/playhead";

export type Session = {
  canvas: Canvas;
  history: History;
  playhead: Playhead;
};
