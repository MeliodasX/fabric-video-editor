"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Box,
  Clock,
  Copy,
  Image as ImageIcon,
  Italic,
  Shapes,
  Sparkles,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Upload,
} from "lucide-react";
import { FabricImage, FabricObject, Group, IText, Path, Shadow } from "fabric";
import { Button, Field, Rail, RailItem, Section, Select } from "@/components/editor/ui";
import { Session } from "@/components/editor/session";
import { AudioTrack } from "@/lib/fabric/audio";
import { VideoClip } from "@/lib/fabric/video";
import { Animation, DEFAULT_ANIMATION_DURATION } from "@/lib/fabric/animations";
import { EFFECTS } from "@/lib/fabric/effects";
import { isMedia, Media, objectType, setLocked, withBaseValues } from "@/lib/fabric/document";
import { duplicateObject, moveLayer } from "@/lib/fabric/objects";
import { replaceImageSource } from "@/lib/fabric/images";
import { setActiveTextFont, updateActiveText } from "@/lib/fabric/text";
import { uploadFile } from "@/lib/media";
import { clamp } from "@/lib/utils";

const MIN_DURATION = 0.1;
const DEFAULT_STROKE = "#111111";
const DEFAULT_SHADOW = { color: "#000000", blur: 8, offsetX: 4, offsetY: 4 };

const ALIGNMENTS = [
  { value: "left", label: "Align left", icon: AlignLeft },
  { value: "center", label: "Align centre", icon: AlignCenter },
  { value: "right", label: "Align right", icon: AlignRight },
] as const;

const FONTS = [{ family: "Arial" }, { family: "Georgia" }, { family: "Pacifico", url: "/fonts/Pacifico-Regular.ttf" }];

type Editable = Partial<
  Pick<Media, "start" | "duration" | "trimStart" | "entrance" | "exit"> &
    Pick<AudioTrack, "volume" | "fadeIn" | "fadeOut"> &
    Pick<VideoClip, "muted">
>;

type SectionId = "timing" | "object" | "animation" | "text" | "shape" | "image";

const RAIL: Array<RailItem<SectionId>> = [
  { id: "timing", label: "Timing", icon: Clock },
  { id: "object", label: "Object", icon: Box },
  { id: "animation", label: "Animation", icon: Sparkles },
  { id: "text", label: "Text", icon: Type },
  { id: "shape", label: "Shape", icon: Shapes },
  { id: "image", label: "Image", icon: ImageIcon },
];

const LABELS: Record<string, string> = {
  VideoClip: "Video clip",
  AudioTrack: "Audio track",
  IText: "Text",
  Image: "Image",
  Path: "Shape",
  Group: "Shape",
};

const Inspector = ({
  session,
  object,
  onDelete,
}: {
  session: Session | null;
  object: FabricObject | null;
  onDelete: () => void;
}) => {
  "use no memo";

  const [active, setActive] = useState<SectionId | null>("timing");

  useEffect(() => {
    setActive((current) => (current === null ? null : "timing"));
  }, [object]);

  const track = object instanceof AudioTrack ? object : null;
  const text = object instanceof IText ? object : null;
  const image = object instanceof FabricImage && !(object instanceof VideoClip) ? object : null;
  const shape = object instanceof Path || object instanceof Group ? object : null;

  const available: SectionId[] = [
    ...(object ? (["timing"] as const) : []),
    ...(object && !track ? (["object", "animation"] as const) : []),
    ...(text ? (["text"] as const) : []),
    ...(shape ? (["shape"] as const) : []),
    ...(image ? (["image"] as const) : []),
  ];
  const shown = active && available.includes(active) ? active : null;

  return (
    <aside className="border-line flex min-h-0 border-l">
      {session && object && shown && (
        <div className="border-line bg-panel flex min-h-0 w-72 flex-col overflow-y-auto border-r">
          <div className="border-line flex items-center justify-between gap-2 border-b p-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">{LABELS[objectType(object)] ?? objectType(object)}</h2>
              {object.credit && <p className="text-ink-muted truncate text-xs">{object.credit}</p>}
            </div>
            <Button variant="ghost" title="Delete" onClick={onDelete}>
              <Trash2 size={16} />
            </Button>
          </div>
          {shown === "timing" && (
            <>
              <Timing session={session} object={object} />
              {(object instanceof AudioTrack || object instanceof VideoClip) && (
                <Sound session={session} sound={object} />
              )}
            </>
          )}
          {shown === "object" && <ObjectSection session={session} object={object} />}
          {shown === "animation" && <AnimationSection session={session} object={object} />}
          {shown === "text" && text && <TextSection session={session} text={text} />}
          {shown === "shape" && shape && <ShapeSection session={session} shape={shape} />}
          {shown === "image" && image && <ImageSection image={image} />}
        </div>
      )}
      <Rail
        label="Inspector"
        items={RAIL.map((item) => ({ ...item, disabled: !session || !available.includes(item.id) }))}
        active={shown}
        onChange={setActive}
      />
    </aside>
  );
};

const modify = (session: Session, object: FabricObject, props: Record<string, unknown>) => {
  withBaseValues(session.canvas, () => object.set(props));
  session.canvas.fire("object:modified", { target: object });
};

const Timing = ({ session, object }: { session: Session; object: FabricObject }) => {
  "use no memo";

  const media = isMedia(object) ? object : null;
  const maxDuration = media ? media.mediaDuration - media.trimStart : Infinity;
  const update = (props: Editable) => modify(session, object, props);

  const setTrimStart = (value: number) => {
    if (!media) return;
    const trimStart = clamp(value, 0, media.mediaDuration - MIN_DURATION);
    update({ trimStart, duration: Math.min(media.duration, media.mediaDuration - trimStart) });
  };

  return (
    <Section title="Timing">
      <Field label="Start" value={object.start} min={0} onChange={(value) => update({ start: Math.max(0, value) })} />
      <Field
        label="Duration"
        value={object.duration}
        min={MIN_DURATION}
        max={maxDuration}
        onChange={(value) => update({ duration: clamp(value, MIN_DURATION, maxDuration) })}
      />
      {media && (
        <Field
          label="Trim in"
          value={media.trimStart}
          min={0}
          max={media.mediaDuration - MIN_DURATION}
          onChange={setTrimStart}
        />
      )}
      {media && <p className="text-ink-faint text-xs">Source is {media.mediaDuration.toFixed(1)} s long.</p>}
    </Section>
  );
};

const Sound = ({ session, sound }: { session: Session; sound: AudioTrack | VideoClip }) => {
  "use no memo";

  const track = sound instanceof AudioTrack ? sound : null;
  const update = (props: Editable) => modify(session, sound, props);

  return (
    <Section title="Sound">
      <label className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={sound.volume}
          onChange={(event) => update({ volume: Number(event.target.value) })}
        />
      </label>
      {sound instanceof VideoClip && (
        <label className="flex items-center justify-between gap-2 text-sm">
          <span className="text-ink-muted">Mute</span>
          <input type="checkbox" checked={sound.muted} onChange={(event) => update({ muted: event.target.checked })} />
        </label>
      )}
      {track && (
        <>
          <Field
            label="Fade in"
            value={track.fadeIn}
            min={0}
            max={track.duration}
            onChange={(value) => update({ fadeIn: clamp(value, 0, track.duration) })}
          />
          <Field
            label="Fade out"
            value={track.fadeOut}
            min={0}
            max={track.duration}
            onChange={(value) => update({ fadeOut: clamp(value, 0, track.duration) })}
          />
          <p className="text-ink-faint text-xs">Fades follow an equal-power curve, in the editor and in the export.</p>
        </>
      )}
    </Section>
  );
};

const ObjectSection = ({ session, object }: { session: Session; object: FabricObject }) => {
  "use no memo";

  const { canvas } = session;

  return (
    <Section title="Object">
      <label className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Opacity</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={object.opacity}
          onChange={(event) => modify(session, object, { opacity: Number(event.target.value) })}
        />
      </label>
      <label className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Locked on the stage</span>
        <input
          type="checkbox"
          checked={!!object.locked}
          onChange={(event) => {
            setLocked(object, event.target.checked);
            canvas.fire("object:modified", { target: object });
            canvas.requestRenderAll();
          }}
        />
      </label>
      <div className="flex gap-1">
        <Button onClick={() => duplicateObject(canvas, object)}>
          <Copy size={16} /> Duplicate
        </Button>
        <Button title="Bring forward" onClick={() => moveLayer(canvas, object, "forward")}>
          <ArrowUp size={16} />
        </Button>
        <Button title="Send backward" onClick={() => moveLayer(canvas, object, "backward")}>
          <ArrowDown size={16} />
        </Button>
      </div>
      <p className="text-ink-faint text-xs">Layers can also be dragged up and down on the timeline.</p>
    </Section>
  );
};

const AnimationSection = ({ session, object }: { session: Session; object: FabricObject }) => {
  "use no memo";

  const update = (props: Editable) => modify(session, object, props);

  return (
    <Section title="Animation">
      <AnimationPicker
        label="In"
        value={object.entrance}
        max={object.duration}
        onChange={(entrance) => update({ entrance })}
      />
      <AnimationPicker label="Out" value={object.exit} max={object.duration} onChange={(exit) => update({ exit })} />
    </Section>
  );
};

const AnimationPicker = ({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: Animation | undefined;
  max: number;
  onChange: (value: Animation | undefined) => void;
}) => (
  <>
    <Select
      label={label}
      value={value?.effect ?? ""}
      options={[
        { value: "", label: "None" },
        ...Object.entries(EFFECTS).map(([name, effect]) => ({ value: name, label: effect.label })),
      ]}
      onChange={(effect) =>
        onChange(effect ? { effect, duration: value?.duration ?? DEFAULT_ANIMATION_DURATION } : undefined)
      }
    />
    {value && (
      <Field
        label={`${label} lasts`}
        value={value.duration}
        min={MIN_DURATION}
        max={max}
        onChange={(duration) => onChange({ ...value, duration: clamp(duration, MIN_DURATION, max) })}
      />
    )}
  </>
);

const TextSection = ({ session, text }: { session: Session; text: IText }) => {
  "use no memo";

  const { canvas } = session;

  return (
    <Section title="Text">
      <Select
        label="Font"
        value={text.fontFamily}
        options={FONTS.map((font) => ({ value: font.family, label: font.family }))}
        onChange={(family) => {
          const font = FONTS.find((it) => it.family === family);
          if (font) setActiveTextFont(canvas, font.family, font.url);
        }}
      />
      <Field
        label="Size"
        value={text.fontSize}
        min={8}
        max={400}
        step={1}
        onChange={(fontSize) => updateActiveText(canvas, { fontSize })}
      />
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Style</span>
        <div className="flex gap-1">
          <Button
            variant={text.fontWeight === "bold" ? "primary" : "default"}
            title="Bold"
            onClick={() => updateActiveText(canvas, { fontWeight: text.fontWeight === "bold" ? "normal" : "bold" })}
          >
            <Bold size={16} />
          </Button>
          <Button
            variant={text.fontStyle === "italic" ? "primary" : "default"}
            title="Italic"
            onClick={() => updateActiveText(canvas, { fontStyle: text.fontStyle === "italic" ? "normal" : "italic" })}
          >
            <Italic size={16} />
          </Button>
          <Button
            variant={text.underline ? "primary" : "default"}
            title="Underline"
            onClick={() => updateActiveText(canvas, { underline: !text.underline })}
          >
            <Underline size={16} />
          </Button>
          <Button
            variant={text.linethrough ? "primary" : "default"}
            title="Strikethrough"
            onClick={() => updateActiveText(canvas, { linethrough: !text.linethrough })}
          >
            <Strikethrough size={16} />
          </Button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Align</span>
        <div className="flex gap-1">
          {ALIGNMENTS.map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              variant={text.textAlign === value ? "primary" : "default"}
              title={label}
              onClick={() => updateActiveText(canvas, { textAlign: value })}
            >
              <Icon size={16} />
            </Button>
          ))}
        </div>
      </div>
      <Field
        label="Line height"
        value={text.lineHeight}
        min={0.5}
        max={3}
        onChange={(lineHeight) => updateActiveText(canvas, { lineHeight: clamp(lineHeight, 0.5, 3) })}
      />
      <label className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Colour</span>
        <input
          type="color"
          className="h-8 w-12 cursor-pointer rounded-md"
          value={typeof text.fill === "string" ? text.fill : "#111111"}
          onChange={(event) => updateActiveText(canvas, { fill: event.target.value })}
        />
      </label>
      <Stroke
        width={text.strokeWidth}
        color={typeof text.stroke === "string" ? text.stroke : DEFAULT_STROKE}
        onChange={(props) => updateActiveText(canvas, { ...props, paintFirst: "stroke" })}
      />
      <TextShadow text={text} onChange={(shadow) => updateActiveText(canvas, { shadow })} />
    </Section>
  );
};

const ShapeSection = ({ session, shape }: { session: Session; shape: Path | Group }) => {
  "use no memo";

  const sample = shape instanceof Group ? shape.getObjects()[0] : shape;

  const paint = (props: { fill?: string; stroke?: string; strokeWidth?: number }) => {
    const targets = shape instanceof Group ? shape.getObjects() : [shape];
    targets.forEach((target) => target.set(props));
    shape.set({ dirty: true });
    session.canvas.fire("object:modified", { target: shape });
    session.canvas.requestRenderAll();
  };

  return (
    <Section title="Shape">
      <label className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Fill</span>
        <input
          type="color"
          className="h-8 w-12 cursor-pointer rounded-md"
          value={typeof shape.fill === "string" && shape.fill.startsWith("#") ? shape.fill : "#cbcbcb"}
          onChange={(event) => paint({ fill: event.target.value })}
        />
      </label>
      <Stroke
        width={sample?.strokeWidth ?? 0}
        color={typeof sample?.stroke === "string" ? sample.stroke : DEFAULT_STROKE}
        onChange={paint}
      />
    </Section>
  );
};

const Stroke = ({
  width,
  color,
  onChange,
}: {
  width: number;
  color: string;
  onChange: (props: { strokeWidth?: number; stroke?: string }) => void;
}) => (
  <>
    <Field
      label="Stroke width"
      value={width}
      min={0}
      max={20}
      step={1}
      onChange={(strokeWidth) => onChange({ strokeWidth: clamp(strokeWidth, 0, 20), stroke: color })}
    />
    {width > 0 && (
      <label className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Stroke colour</span>
        <input
          type="color"
          className="h-8 w-12 cursor-pointer rounded-md"
          value={color}
          onChange={(event) => onChange({ stroke: event.target.value })}
        />
      </label>
    )}
  </>
);

const TextShadow = ({ text, onChange }: { text: IText; onChange: (shadow: Shadow | null) => void }) => {
  "use no memo";

  const shadow = text.shadow instanceof Shadow ? text.shadow : null;
  const update = (patch: Partial<typeof DEFAULT_SHADOW>) =>
    onChange(new Shadow({ ...DEFAULT_SHADOW, ...shadow?.toObject(), ...patch }));

  return (
    <>
      <label className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">Shadow</span>
        <input
          type="checkbox"
          checked={!!shadow}
          onChange={(event) => (event.target.checked ? update({}) : onChange(null))}
        />
      </label>
      {shadow && (
        <>
          <label className="flex items-center justify-between gap-2 text-sm">
            <span className="text-ink-muted">Shadow colour</span>
            <input
              type="color"
              className="h-8 w-12 cursor-pointer rounded-md"
              value={shadow.color}
              onChange={(event) => update({ color: event.target.value })}
            />
          </label>
          <Field label="Blur" value={shadow.blur} min={0} max={100} step={1} onChange={(blur) => update({ blur })} />
          <Field
            label="Offset X"
            value={shadow.offsetX}
            min={-100}
            max={100}
            step={1}
            onChange={(offsetX) => update({ offsetX })}
          />
          <Field
            label="Offset Y"
            value={shadow.offsetY}
            min={-100}
            max={100}
            step={1}
            onChange={(offsetY) => update({ offsetY })}
          />
        </>
      )}
    </>
  );
};

const ImageSection = ({ image }: { image: FabricImage }) => {
  const input = useRef<HTMLInputElement>(null);

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) replaceImageSource(image, await uploadFile(file));
  };

  return (
    <Section title="Image">
      <Button onClick={() => input.current?.click()}>
        <Upload size={16} /> Replace image
      </Button>
      <input ref={input} type="file" accept="image/*" hidden onChange={onChange} />
      <p className="text-ink-faint text-xs">Double-click the image on the stage to crop it.</p>
    </Section>
  );
};

export default Inspector;
