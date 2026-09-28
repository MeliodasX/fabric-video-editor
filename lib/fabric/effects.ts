import { FabricObject, Rect } from "fabric";
import { gsap } from "gsap";

type Vars = Record<string, number>;

type Frame = { width: number; height: number };

type Hidden = (object: FabricObject, frame: Frame) => Vars;

export type Effect = {
  label: string;
  in: (timeline: gsap.core.Timeline, object: FabricObject, frame: Frame, at: number, duration: number) => void;
  out: (timeline: gsap.core.Timeline, object: FabricObject, frame: Frame, at: number, duration: number) => void;
};

const tween = (
  timeline: gsap.core.Timeline,
  object: FabricObject,
  from: Vars,
  to: Vars,
  at: number,
  duration: number,
  ease: string,
) => {
  const vars = { ...to, duration, ease, immediateRender: false, onUpdate: () => object.setCoords() };
  timeline.fromTo(object, from, vars, at);
};

const current = (object: FabricObject, keys: string[]): Vars =>
  Object.fromEntries(keys.map((key) => [key, object.get(key) as number]));

const preset = (label: string, hidden: Hidden, easeIn: string, easeOut: string): Effect => ({
  label,
  in: (timeline, object, frame, at, duration) => {
    const from = hidden(object, frame);
    tween(timeline, object, from, current(object, Object.keys(from)), at, duration, easeIn);
  },
  out: (timeline, object, frame, at, duration) => {
    const to = hidden(object, frame);
    tween(timeline, object, current(object, Object.keys(to)), to, at, duration, easeOut);
  },
});

const offscreen =
  (dx: -1 | 0 | 1, dy: -1 | 0 | 1): Hidden =>
  (object, frame) => {
    const { width, height } = object.getBoundingRect();
    const vars: Vars = {};
    if (dx) vars.left = dx < 0 ? -width / 2 : frame.width + width / 2;
    if (dy) vars.top = dy < 0 ? -height / 2 : frame.height + height / 2;
    return vars;
  };

const tiny: Hidden = () => ({ scaleX: 0.01, scaleY: 0.01 });

const spun: Hidden = (object) => ({ angle: object.angle - 360, scaleX: 0.01, scaleY: 0.01 });

const slide = (label: string, dx: -1 | 0 | 1, dy: -1 | 0 | 1) =>
  preset(label, offscreen(dx, dy), "power2.out", "power2.in");

const repeat = (label: string, to: gsap.TweenVars): Effect => {
  const attach = (timeline: gsap.core.Timeline, object: FabricObject, at: number, duration: number) => {
    const vars = {
      ...to,
      duration: duration / 4,
      repeat: 3,
      yoyo: true,
      ease: "sine.inOut",
      immediateRender: false,
      onUpdate: () => object.setCoords(),
    };
    timeline.to(object, vars, at);
  };

  return {
    label,
    in: (timeline, object, _frame, at, duration) => attach(timeline, object, at, duration),
    out: (timeline, object, _frame, at, duration) => attach(timeline, object, at, duration),
  };
};

const wipe = (label: string, axis: "x" | "y", fromEnd = false): Effect => {
  const attach = (
    timeline: gsap.core.Timeline,
    object: FabricObject,
    from: number,
    to: number,
    at: number,
    duration: number,
  ) => {
    const progress = { value: from };
    const clip = new Rect({ absolutePositioned: true });

    const update = () => {
      const p = progress.value;
      if (p >= 1) {
        object.clipPath = undefined;
        return;
      }
      const bounds = object.getBoundingRect();
      const width = axis === "x" ? bounds.width * p : bounds.width;
      const height = axis === "y" ? bounds.height * p : bounds.height;
      const left = fromEnd && axis === "x" ? bounds.left + bounds.width - width / 2 : bounds.left + width / 2;
      const top = fromEnd && axis === "y" ? bounds.top + bounds.height - height / 2 : bounds.top + height / 2;
      clip.set({ left, top, width, height });
      object.clipPath = clip;
      object.dirty = true;
    };

    const vars = { value: to, duration, ease: "none", immediateRender: false, onUpdate: update };
    timeline.fromTo(progress, { value: from }, vars, at);
  };

  return {
    label,
    in: (timeline, object, _frame, at, duration) => attach(timeline, object, 0, 1, at, duration),
    out: (timeline, object, _frame, at, duration) => attach(timeline, object, 1, 0, at, duration),
  };
};

export const EFFECTS: Record<string, Effect> = {
  fade: preset("Fade", () => ({ opacity: 0 }), "none", "none"),
  slideLeft: slide("Slide from left", -1, 0),
  slideRight: slide("Slide from right", 1, 0),
  slideUp: slide("Slide from top", 0, -1),
  slideDown: slide("Slide from bottom", 0, 1),
  slideUpLeft: slide("Slide from top left", -1, -1),
  slideUpRight: slide("Slide from top right", 1, -1),
  slideDownLeft: slide("Slide from bottom left", -1, 1),
  slideDownRight: slide("Slide from bottom right", 1, 1),
  scale: preset("Scale", tiny, "power2.out", "power2.in"),
  pop: preset("Pop", tiny, "back.out(1.7)", "back.in(1.7)"),
  spin: preset("Spin", spun, "power2.out", "power2.in"),
  pulse: repeat("Pulse", { opacity: 0.3 }),
  grow: repeat("Grow", { scaleX: "*=1.2", scaleY: "*=1.2" }),
  wipeAcross: wipe("Wipe from left", "x"),
  wipeBack: wipe("Wipe from right", "x", true),
  wipeDown: wipe("Wipe from top", "y"),
  wipeUp: wipe("Wipe from bottom", "y", true),
};
