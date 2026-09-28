import { Canvas, FabricImage, FabricObject } from "fabric";
import { setLocked } from "@/lib/fabric/document";
import { prepareImage } from "@/lib/fabric/images";

const DUPLICATE_OFFSET = 24;

export const duplicateObject = async (canvas: Canvas, object: FabricObject) => {
  const clone = await object.clone();
  clone.set({ id: crypto.randomUUID(), left: object.left + DUPLICATE_OFFSET, top: object.top + DUPLICATE_OFFSET });
  if (clone.locked) setLocked(clone, true);
  if (clone instanceof FabricImage) prepareImage(clone);
  canvas.add(clone);
  canvas.setActiveObject(clone);
  canvas.requestRenderAll();
  return clone;
};

export const moveLayer = (canvas: Canvas, object: FabricObject, direction: "forward" | "backward") => {
  if (direction === "forward") canvas.bringObjectForward(object);
  else canvas.sendObjectBackwards(object);
  canvas.fire("object:modified", { target: object });
  canvas.requestRenderAll();
};
