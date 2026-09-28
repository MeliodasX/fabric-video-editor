import { Canvas, FabricImage, FabricObject } from "fabric";
import { prepareImage } from "@/lib/fabric/images";
import { getLength } from "@/lib/fabric/motion";
import "@/lib/fabric/types";

export const DEFAULT_DURATION = 5;

export const DOCUMENT_PROPERTIES = ["id", "start", "duration", "entrance", "exit", "fontURL", "credit", "locked"];

export const registerDocumentProperties = () => {
  FabricObject.customProperties = DOCUMENT_PROPERTIES;
  Object.assign(FabricObject.ownDefaults, { start: 0, duration: DEFAULT_DURATION });
};

export const attachDocument = (canvas: Canvas) => {
  canvas.on("object:added", ({ target }) => {
    if (!target.id) target.id = crypto.randomUUID();
  });
};

export const objectType = (object: FabricObject) => (object.constructor as typeof FabricObject).type;

export const setLocked = (object: FabricObject, locked: boolean) => {
  object.set({
    locked,
    lockMovementX: locked,
    lockMovementY: locked,
    lockRotation: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    hasControls: !locked,
  });
};

export type Media = FabricObject & { trimStart: number; mediaDuration: number };

export const isMedia = (object: FabricObject): object is Media => "trimStart" in object && "mediaDuration" in object;

export const addToCanvas = (canvas: Canvas, object: FabricObject, index?: number) => {
  canvas.centerObject(object);
  if (index === undefined) canvas.add(object);
  else canvas.insertAt(index, object);
  canvas.setActiveObject(object);
  canvas.requestRenderAll();
  return object;
};

type SerializeGuard = () => () => void;

const serializeGuards = new WeakMap<Canvas, SerializeGuard>();

export const setSerializeGuard = (canvas: Canvas, guard: SerializeGuard | null) => {
  if (guard) serializeGuards.set(canvas, guard);
  else serializeGuards.delete(canvas);
};

export const withBaseValues = <T>(canvas: Canvas, run: () => T) => {
  const restore = serializeGuards.get(canvas)?.();
  try {
    return run();
  } finally {
    restore?.();
  }
};

export const serializeDocument = (canvas: Canvas) =>
  withBaseValues(canvas, () => JSON.stringify({ ...canvas.toObject(), width: canvas.width, height: canvas.height }));

export const loadDocument = async (canvas: Canvas, json: string) => {
  const { width, height, ...document } = JSON.parse(json);
  if (width && height) canvas.setDimensions({ width, height });
  await canvas.loadFromJSON(document, (_, instance) => {
    if (instance instanceof FabricImage) prepareImage(instance);
    if (instance instanceof FabricObject && instance.locked) setLocked(instance, true);
  });
  canvas.requestRenderAll();
};

export const SIZES = [
  { label: "Landscape 1080p", width: 1920, height: 1080 },
  { label: "Landscape 720p", width: 1280, height: 720 },
  { label: "Landscape 540p", width: 960, height: 540 },
  { label: "Square", width: 1080, height: 1080 },
  { label: "Portrait", width: 1080, height: 1920 },
];

export const resizeDocument = (canvas: Canvas, width: number, height: number) => {
  const ratioX = width / canvas.width;
  const ratioY = height / canvas.height;
  const scale = Math.min(ratioX, ratioY);

  withBaseValues(canvas, () => {
    for (const object of canvas.getObjects()) {
      object.set({
        left: object.left * ratioX,
        top: object.top * ratioY,
        scaleX: object.scaleX * scale,
        scaleY: object.scaleY * scale,
      });
      object.setCoords();
    }
  });

  canvas.setDimensions({ width, height });
  const [first] = canvas.getObjects();
  if (first) canvas.fire("object:modified", { target: first });
  canvas.requestRenderAll();
};

export const getDocumentDuration = (canvas: Canvas) => getLength(canvas.getObjects());

const STORAGE_KEY = "fabric-video-editor:document";

export const saveToStorage = (canvas: Canvas) => {
  localStorage.setItem(STORAGE_KEY, serializeDocument(canvas));
};

export const readFromStorage = () => localStorage.getItem(STORAGE_KEY);
