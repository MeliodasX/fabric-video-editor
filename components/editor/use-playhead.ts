"use client";

import { useEffect, useReducer } from "react";
import { Playhead } from "@/lib/fabric/playhead";

export const usePlayhead = (playhead: Playhead | null) => {
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!playhead) return;
    return playhead.subscribe(refresh);
  }, [playhead]);

  return playhead;
};
