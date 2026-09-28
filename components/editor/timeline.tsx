"use client";

import { PointerEvent, useState } from "react";
import { FabricImage, FabricObject, IText } from "fabric";
import { Session } from "@/components/editor/session";
import { Note } from "@/components/editor/ui";
import { usePlayhead } from "@/components/editor/use-playhead";
import { Playhead } from "@/lib/fabric/playhead";
import { AudioTrack } from "@/lib/fabric/audio";
import { VideoClip } from "@/lib/fabric/video";
import { getDocumentDuration, isMedia } from "@/lib/fabric/document";
import { clamp } from "@/lib/utils";

type DragMode = "move" | "trim-start" | "trim-end";

type Drag = {
  object: FabricObject;
  mode: DragMode;
  originX: number;
  originY: number;
  row: number;
  start: number;
  duration: number;
  trimStart: number;
};

const LABEL_WIDTH = 160;
const ROW_HEIGHT = 36;
const RULER_HEIGHT = 24;
const MIN_DURATION = 0.1;
const SNAP_PIXELS = 8;

const colorFor = (object: FabricObject) => {
  if (object instanceof AudioTrack) return "bg-track-audio";
  if (object instanceof VideoClip) return "bg-track-video";
  if (object instanceof IText) return "bg-track-text";
  if (object instanceof FabricImage) return "bg-track-image";
  return "bg-track-shape";
};

const labelFor = (object: FabricObject) => {
  if (object instanceof IText) return object.text.slice(0, 20);
  if (object instanceof AudioTrack) return "Audio";
  if (object instanceof VideoClip) return "Video";
  if (object instanceof FabricImage) return "Image";
  return "Shape";
};

const Timeline = ({ session }: { session: Session | null }) => {
  "use no memo";

  const [pixelsPerSecond, setPixelsPerSecond] = useState(80);
  const [drag, setDrag] = useState<Drag | null>(null);

  if (!session) return <div className="border-line bg-panel border-t" />;

  const { canvas, playhead } = session;
  const objects = [...canvas.getObjects()].reverse();
  const length = getDocumentDuration(canvas);
  const width = Math.max(length + 2, 10) * pixelsPerSecond;
  const active = canvas.getActiveObject();

  const toSeconds = (pixels: number) => pixels / pixelsPerSecond;
  const toPixels = (seconds: number) => seconds * pixelsPerSecond;

  const snapTargets = (except: FabricObject) => {
    const targets = [0, playhead.time];
    for (const object of canvas.getObjects()) {
      if (object === except) continue;
      targets.push(object.start, object.start + object.duration);
    }
    return targets;
  };

  const snap = (value: number, targets: number[]) => {
    const tolerance = toSeconds(SNAP_PIXELS);
    for (const target of targets) {
      if (Math.abs(value - target) <= tolerance) return target;
    }
    return value;
  };

  const startDrag = (event: PointerEvent, object: FabricObject, mode: DragMode) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    canvas.setActiveObject(object);
    canvas.requestRenderAll();
    setDrag({
      object,
      mode,
      originX: event.clientX,
      originY: event.clientY,
      row: objects.indexOf(object),
      start: object.start,
      duration: object.duration,
      trimStart: isMedia(object) ? object.trimStart : 0,
    });
  };

  const moveDrag = (event: PointerEvent) => {
    if (!drag) return;
    const { object, mode } = drag;
    const delta = toSeconds(event.clientX - drag.originX);
    const targets = snapTargets(object);
    const media = isMedia(object) ? object : null;

    if (mode === "move") {
      const end = drag.start + drag.duration;
      const snappedStart = snap(drag.start + delta, targets);
      const snappedEnd = snap(end + delta, targets);
      const start = snappedStart !== drag.start + delta ? snappedStart : snappedEnd - drag.duration;
      object.set({ start: Math.max(0, start) });

      const row = clamp(drag.row + Math.round((event.clientY - drag.originY) / ROW_HEIGHT), 0, objects.length - 1);
      const index = objects.length - 1 - row;
      if (canvas.getObjects().indexOf(object) !== index) {
        canvas.moveObjectTo(object, index);
        canvas.requestRenderAll();
      }
    } else if (mode === "trim-end") {
      const maxDuration = media ? media.mediaDuration - media.trimStart : Infinity;
      const end = snap(drag.start + drag.duration + delta, targets);
      object.set({ duration: clamp(end - drag.start, MIN_DURATION, maxDuration) });
    } else {
      const minStart = Math.max(0, drag.start - drag.trimStart);
      const maxStart = drag.start + drag.duration - MIN_DURATION;
      const start = clamp(snap(drag.start + delta, targets), minStart, maxStart);
      const shift = start - drag.start;
      object.set({ start, duration: drag.duration - shift });
      if (media) media.set({ trimStart: drag.trimStart + shift });
    }

    playhead.apply();
    setDrag({ ...drag });
  };

  const endDrag = () => {
    if (!drag) return;
    canvas.fire("object:modified", { target: drag.object });
    setDrag(null);
  };

  const scrubTo = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    playhead.seek(toSeconds(event.clientX - rect.left));
  };

  const startScrub = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    playhead.pause();
    scrubTo(event);
  };

  const moveScrub = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons === 1) scrubTo(event);
  };

  const ticks = Array.from({ length: Math.floor(width / pixelsPerSecond) + 1 }, (_, second) => second);

  return (
    <div className="border-line bg-panel flex min-h-0 min-w-0 flex-col overflow-hidden border-t">
      <div className="border-line flex items-center justify-between border-b px-3 py-1.5">
        <h2 className="text-sm font-semibold">Timeline</h2>
        <label className="text-ink-muted flex items-center gap-2 text-xs">
          Zoom
          <input
            type="range"
            min={20}
            max={200}
            value={pixelsPerSecond}
            onChange={(event) => setPixelsPerSecond(Number(event.target.value))}
          />
        </label>
      </div>

      {objects.length === 0 ? (
        <Note>Add a photo, a video clip or some text from the library to start the timeline.</Note>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="min-w-full" style={{ width: LABEL_WIDTH + width }}>
            <div className="sticky top-0 z-20 flex" style={{ height: RULER_HEIGHT }}>
              <div
                className="border-line bg-panel sticky left-0 z-10 shrink-0 border-r border-b"
                style={{ width: LABEL_WIDTH }}
              />
              <div
                className="border-line bg-panel relative grow cursor-col-resize border-b select-none"
                onPointerDown={startScrub}
                onPointerMove={moveScrub}
              >
                {ticks.map((second) => (
                  <span
                    key={second}
                    className="border-line text-ink-faint absolute top-0 bottom-0 border-l pl-1 text-xs tabular-nums"
                    style={{ left: toPixels(second) }}
                  >
                    {second}s
                  </span>
                ))}
                <PlayheadMarker playhead={playhead} pixelsPerSecond={pixelsPerSecond} />
              </div>
            </div>

            {objects.map((object) => {
              const entrance = object.entrance ? Math.min(object.entrance.duration, object.duration) : 0;
              const exit = object.exit ? Math.min(object.exit.duration, object.duration - entrance) : 0;
              return (
                <div key={object.id} className="flex" style={{ height: ROW_HEIGHT }}>
                  <div
                    className={`border-line/60 bg-panel sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r border-b px-3 text-sm ${
                      active === object ? "text-ink" : "text-ink-muted"
                    }`}
                    style={{ width: LABEL_WIDTH }}
                  >
                    <span className={`inline-block h-2 w-2 shrink-0 rounded-sm ${colorFor(object)}`} />
                    <span className="truncate">{labelFor(object)}</span>
                  </div>
                  <div className="border-line/60 relative grow border-b">
                    <div
                      className={`text-stage absolute top-1.5 bottom-1.5 cursor-grab rounded-sm select-none ${colorFor(object)} ${
                        active === object ? "ring-accent ring-2" : ""
                      }`}
                      style={{ left: toPixels(object.start), width: Math.max(toPixels(object.duration), 4) }}
                      onPointerDown={(event) => startDrag(event, object, "move")}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                    >
                      {entrance > 0 && (
                        <div
                          className="absolute top-0 bottom-0 left-0 rounded-l-sm bg-white/35"
                          style={{ width: toPixels(entrance) }}
                        />
                      )}
                      {exit > 0 && (
                        <div
                          className="absolute top-0 right-0 bottom-0 rounded-r-sm bg-black/30"
                          style={{ width: toPixels(exit) }}
                        />
                      )}
                      <span className="absolute inset-0 truncate px-2 text-xs leading-6 font-medium tabular-nums">
                        {object.duration.toFixed(1)} s
                      </span>
                      <div
                        className="absolute top-0 bottom-0 left-0 w-2 cursor-ew-resize"
                        onPointerDown={(event) => startDrag(event, object, "trim-start")}
                      />
                      <div
                        className="absolute top-0 right-0 bottom-0 w-2 cursor-ew-resize"
                        onPointerDown={(event) => startDrag(event, object, "trim-end")}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const PlayheadMarker = ({ playhead, pixelsPerSecond }: { playhead: Playhead; pixelsPerSecond: number }) => {
  "use no memo";

  const live = usePlayhead(playhead);

  return (
    <div
      className="bg-accent pointer-events-none absolute top-0 h-screen w-px"
      style={{ left: (live?.time ?? 0) * pixelsPerSecond }}
    >
      <span className="border-t-accent absolute top-0 -left-1.5 h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent" />
    </div>
  );
};

export default Timeline;
