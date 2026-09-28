"use client";

import { ChangeEvent, FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Image as ImageIcon, Music, Search, Shapes, Type, Upload, Video } from "lucide-react";
import { Button, Note, Rail, RailItem } from "@/components/editor/ui";
import { Session } from "@/components/editor/session";
import { MediaItem, MediaKind, searchMedia, uploadFile } from "@/lib/media";
import { addImageFromURL } from "@/lib/fabric/images";
import { addVideoClip } from "@/lib/fabric/video";
import { addAudioTrack } from "@/lib/fabric/audio";
import { addText } from "@/lib/fabric/text";
import { addSVGViaURL } from "@/lib/fabric/svg";
import { SHAPES } from "@/lib/fabric/shapes";

type Tab = "photos" | "videos" | "audio" | "text" | "shapes";

const TABS: Array<RailItem<Tab>> = [
  { id: "photos", label: "Photos", icon: ImageIcon },
  { id: "videos", label: "Videos", icon: Video },
  { id: "audio", label: "Audio", icon: Music },
  { id: "text", label: "Text", icon: Type },
  { id: "shapes", label: "Shapes", icon: Shapes },
];

const SAMPLE_AUDIO = { label: "Beep track, 10 s", src: "/audio/beeps-10s.mp3" };

const Library = ({ session }: { session: Session | null }) => {
  "use no memo";

  const [tab, setTab] = useState<Tab | null>("photos");
  const canvas = session?.canvas ?? null;

  return (
    <aside className="border-line flex min-h-0 border-r">
      <Rail label="Library" items={TABS} active={tab} onChange={setTab} />
      {tab && (
        <div className="border-line bg-panel flex min-h-0 w-[300px] flex-col border-l">
          {tab === "photos" && (
            <MediaSearch
              kind="photo"
              placeholder="Search Pexels photos"
              disabled={!canvas}
              onPick={(item) => canvas && addImageFromURL(canvas, item.src, item.credit)}
            >
              <UploadButton
                accept="image/*"
                disabled={!canvas}
                onUpload={(url) => canvas && addImageFromURL(canvas, url)}
              >
                <Upload size={16} /> Upload image
              </UploadButton>
            </MediaSearch>
          )}
          {tab === "videos" && (
            <MediaSearch
              kind="video"
              placeholder="Search Pexels videos"
              disabled={!canvas}
              onPick={(item) => canvas && addVideoClip(canvas, item.src, item.credit)}
            >
              <UploadButton accept="video/*" disabled={!canvas} onUpload={(url) => canvas && addVideoClip(canvas, url)}>
                <Upload size={16} /> Upload video
              </UploadButton>
            </MediaSearch>
          )}
          {tab === "audio" && (
            <MediaSearch
              kind="audio"
              placeholder="Search Openverse audio"
              disabled={!canvas}
              onPick={(item) => canvas && addAudioTrack(canvas, item.src, item.credit)}
            >
              <Button disabled={!canvas} onClick={() => canvas && addAudioTrack(canvas, SAMPLE_AUDIO.src)}>
                <Music size={16} /> {SAMPLE_AUDIO.label}
              </Button>
              <UploadButton
                accept="audio/*"
                disabled={!canvas}
                onUpload={(url) => canvas && addAudioTrack(canvas, url)}
              >
                <Upload size={16} /> Upload audio
              </UploadButton>
            </MediaSearch>
          )}
          {tab === "text" && (
            <div className="flex flex-col gap-2 p-3">
              <Button disabled={!canvas} onClick={() => canvas && addText(canvas)}>
                <Type size={16} /> Add text
              </Button>
              <Note>Double-click text on the stage to edit it. Fonts and styles live in the inspector.</Note>
            </div>
          )}
          {tab === "shapes" && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="border-line flex flex-col gap-2 border-b p-3">
                <UploadButton
                  accept=".svg,image/svg+xml"
                  disabled={!canvas}
                  onUpload={(url) => canvas && addSVGViaURL(canvas, url)}
                >
                  <Upload size={16} /> Upload SVG
                </UploadButton>
              </div>
              <div className="grid grid-cols-3 gap-2 overflow-y-auto p-3">
                {SHAPES.map((item) => (
                  <button
                    key={item.file}
                    type="button"
                    title={item.name}
                    disabled={!canvas}
                    className="bg-raised hover:bg-line focus-visible:ring-accent relative aspect-square rounded-md p-3 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
                    onClick={() => canvas && addSVGViaURL(canvas, item.file)}
                  >
                    <Image src={item.file} alt={item.name} fill unoptimized className="object-contain p-3" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};

const MediaSearch = ({
  kind,
  placeholder,
  disabled,
  onPick,
  children,
}: {
  kind: MediaKind;
  placeholder: string;
  disabled: boolean;
  onPick: (item: MediaItem) => void;
  children: ReactNode;
}) => {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [status, setStatus] = useState<{ loading: boolean; error?: string }>({ loading: false });
  const [searched, setSearched] = useState("");
  const sentinel = useRef<HTMLDivElement>(null);

  const load = async (term: string, page: number) => {
    setStatus({ loading: true });
    try {
      const result = await searchMedia(kind, term, page);
      setItems((current) => {
        if (page === 1) return result.items;
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...result.items.filter((item) => !seen.has(item.id))];
      });
      setNextPage(result.nextPage);
      setSearched(term);
      setStatus({ loading: false });
    } catch (error) {
      setStatus({ loading: false, error: (error as Error).message });
    }
  };

  useEffect(() => {
    load("", 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || !nextPage || status.loading) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) load(searched, nextPage);
    });
    observer.observe(element);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextPage, status.loading, searched]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    load(query, 1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-line flex flex-col gap-2 border-b p-3">
        <form onSubmit={onSubmit} className="flex gap-2">
          <input
            className="border-line bg-stage text-ink placeholder:text-ink-faint focus:border-accent h-8 min-w-0 flex-1 rounded-md border px-2 text-sm focus:outline-none"
            placeholder={placeholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button onClick={() => load(query, 1)} disabled={status.loading} title="Search">
            <Search size={16} />
          </Button>
        </form>
        {children}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {status.error && <p className="text-danger pb-3 text-sm">{status.error}</p>}
        {!status.error && items.length === 0 && !status.loading && <Note>Nothing here yet. Try another search.</Note>}

        {kind === "audio" ? (
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  title={item.credit}
                  disabled={disabled}
                  className="hover:bg-raised focus-visible:ring-accent flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
                  onClick={() => onPick(item)}
                >
                  <Music size={16} className="text-ink-muted shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  {item.duration !== undefined && (
                    <span className="text-ink-faint text-xs tabular-nums">{Math.round(item.duration)}s</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.credit}
                disabled={disabled}
                className="group bg-raised focus-visible:ring-accent relative aspect-video overflow-hidden rounded-md focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
                onClick={() => onPick(item)}
              >
                {item.thumbnail && (
                  <Image
                    src={item.thumbnail}
                    alt=""
                    fill
                    unoptimized
                    className="object-cover transition-opacity group-hover:opacity-80"
                  />
                )}
                {item.duration !== undefined && (
                  <span className="bg-stage/80 text-ink absolute right-1 bottom-1 rounded px-1 text-xs tabular-nums">
                    {Math.round(item.duration)}s
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <div ref={sentinel} className="h-px" />
        {status.loading && <p className="text-ink-muted py-3 text-center text-sm">Loading</p>}
        {items.length > 0 && !nextPage && !status.loading && (
          <p className="text-ink-faint py-3 text-center text-xs">That is everything for this search.</p>
        )}
        {items.length > 0 && (
          <p className="text-ink-faint pb-1 text-center text-xs">
            {kind === "audio"
              ? "Creative Commons audio via Openverse. Credits stay with each item."
              : "Media from Pexels. Credits stay with each item."}
          </p>
        )}
      </div>
    </div>
  );
};

const UploadButton = ({
  accept,
  disabled,
  onUpload,
  children,
}: {
  accept: string;
  disabled: boolean;
  onUpload: (url: string) => void;
  children: ReactNode;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      onUpload(await uploadFile(file));
      setError(null);
    } catch (failure) {
      setError((failure as Error).message);
    }
  };

  return (
    <>
      <Button disabled={disabled} onClick={() => input.current?.click()}>
        {children}
      </Button>
      <input ref={input} type="file" accept={accept} hidden onChange={onChange} />
      {error && <p className="text-danger text-sm">{error}</p>}
    </>
  );
};

export default Library;
