"use client";

import { useState } from "react";
import { Button, Field, Section, Select } from "@/components/editor/ui";
import { Session } from "@/components/editor/session";
import { resizeDocument, SIZES } from "@/lib/fabric/document";
import { clamp } from "@/lib/utils";

const MIN_SIDE = 320;
const MAX_SIDE = 3840;

const even = (value: number) => Math.round(clamp(value, MIN_SIDE, MAX_SIDE) / 2) * 2;

const DocumentPanel = ({ session }: { session: Session }) => {
  "use no memo";

  const { canvas, history } = session;
  const [custom, setCustom] = useState({ width: canvas.width, height: canvas.height });
  const preset = SIZES.find((size) => size.width === canvas.width && size.height === canvas.height);

  const resize = (width: number, height: number) => {
    if (width === canvas.width && height === canvas.height) return;
    session.playhead.pause();
    history.transaction(() => resizeDocument(canvas, width, height));
    setCustom({ width, height });
  };

  return (
    <Section title="Document">
      <Select
        label="Size"
        value={preset ? preset.label : "custom"}
        options={[
          ...SIZES.map((size) => ({ value: size.label, label: `${size.label} (${size.width} × ${size.height})` })),
          { value: "custom", label: "Custom" },
        ]}
        onChange={(label) => {
          const size = SIZES.find((it) => it.label === label);
          if (size) resize(size.width, size.height);
        }}
      />
      <Field
        label="Width"
        value={custom.width}
        min={MIN_SIDE}
        max={MAX_SIDE}
        step={2}
        onChange={(width) => setCustom({ ...custom, width: even(width) })}
      />
      <Field
        label="Height"
        value={custom.height}
        min={MIN_SIDE}
        max={MAX_SIDE}
        step={2}
        onChange={(height) => setCustom({ ...custom, height: even(height) })}
      />
      <Button
        onClick={() => resize(custom.width, custom.height)}
        disabled={custom.width === canvas.width && custom.height === canvas.height}
      >
        Apply size
      </Button>
      <p className="text-ink-faint text-xs">
        Everything on the stage scales with the document. The export uses this size.
      </p>
    </Section>
  );
};

export default DocumentPanel;
