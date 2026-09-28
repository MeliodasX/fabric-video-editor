"use client";

import { useEffect, useReducer, useState } from "react";
import { Canvas, FabricObject, IText } from "fabric";
import Inspector from "@/components/editor/inspector";
import Library from "@/components/editor/library";
import { Session } from "@/components/editor/session";
import Stage, { STAGE_HEIGHT, STAGE_WIDTH } from "@/components/editor/stage";
import Timeline from "@/components/editor/timeline";
import TopBar, { Render } from "@/components/editor/top-bar";
import {
  attachDocument,
  getDocumentDuration,
  readFromStorage,
  registerDocumentProperties,
  saveToStorage,
} from "@/lib/fabric/document";
import { exportDocument } from "@/lib/fabric/export";
import { createHistory } from "@/lib/fabric/history";
import { createPlayhead } from "@/lib/fabric/playhead";

const isTyping = (canvas: Canvas, event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  const active = canvas.getActiveObject();
  return active instanceof IText && active.isEditing;
};

const Editor = () => {
  "use no memo";

  const [session, setSession] = useState<Session | null>(null);
  const [selected, setSelected] = useState<FabricObject | null>(null);
  const [renders, setRenders] = useState<Render[]>([]);
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    registerDocumentProperties();

    const canvas = new Canvas("canvas", {
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
      preserveObjectStacking: true,
    });
    attachDocument(canvas);

    const playhead = createPlayhead(canvas);
    const history = createHistory(canvas, () => {
      playhead.seek(playhead.time);
      refresh();
    });

    const onSelection = ({ selected }: { selected: FabricObject[] }) =>
      setSelected(selected.length === 1 ? selected[0] : null);
    canvas.on("selection:created", onSelection);
    canvas.on("selection:updated", onSelection);
    canvas.on("selection:cleared", () => setSelected(null));

    setSession({ canvas, history, playhead });

    return () => {
      playhead.dispose();
      history.dispose();
      canvas.dispose();
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const { canvas, history, playhead } = session;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(canvas, event)) return;
      const mod = event.ctrlKey || event.metaKey;

      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) history.redo();
        else history.undo();
      } else if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        history.redo();
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelection();
      } else if (event.key === " ") {
        event.preventDefault();
        playhead.toggle();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const deleteSelection = () => {
    if (!session) return;
    const { canvas, history } = session;
    const objects = canvas.getActiveObjects();
    if (objects.length === 0) return;
    history.transaction(() => {
      canvas.discardActiveObject();
      objects.forEach((object) => canvas.remove(object));
    });
    canvas.requestRenderAll();
    setSelected(null);
  };

  const onLoad = () => {
    const json = readFromStorage();
    if (!session || !json) return;
    session.playhead.pause();
    setSelected(null);
    session.history.load(json);
  };

  const onNew = () => {
    if (!session) return;
    session.playhead.pause();
    setSelected(null);
    session.history.transaction(() => session.canvas.clear());
    session.canvas.requestRenderAll();
  };

  const length = session ? getDocumentDuration(session.canvas) : 0;

  const onExport = async () => {
    if (!session) return;
    session.playhead.pause();
    const id = Date.now();
    const update = (patch: Partial<Render>) =>
      setRenders((current) => current.map((render) => (render.id === id ? { ...render, ...patch } : render)));
    setRenders((current) => [
      { id, size: `${session.canvas.width} x ${session.canvas.height}`, length, progress: 0 },
      ...current,
    ]);
    try {
      const url = await exportDocument(session.canvas, (progress) => update({ progress }));
      update({ progress: 1, url });
    } catch (error) {
      update({ error: (error as Error).message });
    }
  };

  return (
    <div className="bg-stage text-ink grid h-screen grid-rows-[48px_minmax(0,1fr)]">
      <TopBar
        session={session}
        length={length}
        renders={renders}
        onSave={() => session && saveToStorage(session.canvas)}
        onLoad={onLoad}
        onNew={onNew}
        onExport={onExport}
      />
      <div className="grid min-h-0 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_240px]">
        <div className="row-span-2 grid min-h-0">
          <Library session={session} />
        </div>
        <Stage canvas={session?.canvas ?? null} />
        <Inspector session={session} object={selected} onDelete={deleteSelection} />
        <div className="col-span-2 grid min-h-0 min-w-0">
          <Timeline session={session} />
        </div>
      </div>
    </div>
  );
};

export default Editor;
