"use client";

import { useState } from "react";
import { ChevronDown, Download, FilePlus, FolderOpen, Frame, Pause, Play, Redo2, Save, Undo2 } from "lucide-react";
import { Button, formatTime, Popover, useClickOutside } from "@/components/editor/ui";
import { Session } from "@/components/editor/session";
import DocumentPanel from "@/components/editor/document-panel";
import { usePlayhead } from "@/components/editor/use-playhead";

export type Render = { id: number; size: string; length: number; progress: number; url?: string; error?: string };

type Props = {
  session: Session | null;
  length: number;
  renders: Render[];
  onSave: () => void;
  onLoad: () => void;
  onNew: () => void;
  onExport: () => void;
};

const TopBar = ({ session, length, renders, onSave, onLoad, onNew, onExport }: Props) => {
  "use no memo";

  const history = session?.history;

  return (
    <header className="border-line bg-panel grid grid-cols-[1fr_auto_1fr] items-center border-b px-3">
      <div className="flex items-center gap-1">
        <span className="mr-3 flex items-center gap-2 text-sm font-semibold">
          <span className="bg-accent inline-block h-2.5 w-2.5 rounded-full" />
          Fabric Video Editor
        </span>
        <Button variant="ghost" title="New document" onClick={onNew} disabled={!session}>
          <FilePlus size={16} /> New
        </Button>
        <Button variant="ghost" title="Open saved document" onClick={onLoad} disabled={!session}>
          <FolderOpen size={16} /> Open
        </Button>
        <Button variant="ghost" title="Save document" onClick={onSave} disabled={!session}>
          <Save size={16} /> Save
        </Button>
        {session && <DocumentMenu session={session} />}
      </div>

      <Transport session={session} length={length} />

      <div className="flex items-center justify-end gap-1">
        <Button variant="ghost" title="Undo" onClick={() => history?.undo()} disabled={!history?.canUndo()}>
          <Undo2 size={16} />
        </Button>
        <Button variant="ghost" title="Redo" onClick={() => history?.redo()} disabled={!history?.canRedo()}>
          <Redo2 size={16} />
        </Button>
        <ExportMenu renders={renders} disabled={!session || length === 0} onExport={onExport} />
      </div>
    </header>
  );
};

const DocumentMenu = ({ session }: { session: Session }) => {
  "use no memo";

  const [open, setOpen] = useState(false);
  const menu = useClickOutside(open, () => setOpen(false));
  const { canvas } = session;

  return (
    <div ref={menu} className="relative ml-2">
      <Button variant="ghost" title="Document size" onClick={() => setOpen((value) => !value)}>
        <Frame size={16} />
        <span className="tabular-nums">
          {canvas.width} × {canvas.height}
        </span>
        <ChevronDown size={14} />
      </Button>
      {open && (
        <Popover align="left">
          <DocumentPanel session={session} />
        </Popover>
      )}
    </div>
  );
};

const ExportMenu = ({
  renders,
  disabled,
  onExport,
}: {
  renders: Render[];
  disabled: boolean;
  onExport: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const menu = useClickOutside(open, () => setOpen(false));

  return (
    <div ref={menu} className="relative ml-2 flex">
      <Button
        variant="primary"
        className="rounded-r-none"
        disabled={disabled}
        onClick={() => {
          onExport();
          setOpen(true);
        }}
      >
        <Download size={16} /> Export MP4
      </Button>
      <Button
        variant="primary"
        className="border-accent-ink/20 rounded-l-none border-l px-1.5"
        title="Renders from this session"
        disabled={renders.length === 0}
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronDown size={16} />
        {renders.length > 0 && <span className="text-xs tabular-nums">{renders.length}</span>}
      </Button>
      {open && (
        <Popover align="right">
          <p className="border-line text-ink-muted border-b px-3 py-2 text-xs">Renders from this session</p>
          <ul className="max-h-96 overflow-y-auto">
            {renders.map((render) => (
              <li key={render.id} className="border-line flex items-center gap-3 border-b px-3 py-2 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between text-sm">
                    <span className="tabular-nums">{new Date(render.id).toLocaleTimeString()}</span>
                    <span className="text-ink-faint text-xs tabular-nums">
                      {render.size}, {formatTime(render.length)}
                    </span>
                  </p>
                  {render.error ? (
                    <p className="text-danger mt-1 text-xs break-words">{render.error}</p>
                  ) : render.url ? (
                    <p className="text-ink-muted mt-1 text-xs">Ready to download</p>
                  ) : (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="bg-raised h-1 flex-1 overflow-hidden rounded-full">
                        <div
                          className="bg-accent h-full transition-[width]"
                          style={{ width: `${render.progress * 100}%` }}
                        />
                      </div>
                      <span className="text-ink-muted w-24 text-right text-xs tabular-nums">
                        {render.progress === 0 ? "Waiting" : `Rendering ${Math.round(render.progress * 100)}%`}
                      </span>
                    </div>
                  )}
                </div>
                {render.url && (
                  <a
                    className="bg-accent text-accent-ink focus-visible:ring-accent inline-flex h-8 shrink-0 items-center rounded-md px-2 hover:brightness-95 focus-visible:ring-2 focus-visible:outline-none"
                    title="Download MP4"
                    aria-label="Download MP4"
                    href={render.url}
                  >
                    <Download size={16} />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Popover>
      )}
    </div>
  );
};

const Transport = ({ session, length }: { session: Session | null; length: number }) => {
  "use no memo";

  const playhead = usePlayhead(session?.playhead ?? null);

  return (
    <div className="flex items-center gap-3">
      <Button
        title={playhead?.playing ? "Pause" : "Play"}
        onClick={() => playhead?.toggle()}
        disabled={!playhead || length === 0}
      >
        {playhead?.playing ? <Pause size={16} /> : <Play size={16} />}
      </Button>
      <span className="w-36 text-center text-sm tabular-nums">
        {formatTime(playhead?.time ?? 0)}
        <span className="text-ink-faint"> / {formatTime(length)}</span>
      </span>
    </div>
  );
};

export default TopBar;
