import { NextRequest, NextResponse } from "next/server";

export type MediaKind = "photo" | "video" | "audio";

export type MediaItem = {
  id: string;
  kind: MediaKind;
  title: string;
  thumbnail?: string;
  src: string;
  width?: number;
  height?: number;
  duration?: number;
  credit: string;
};

type Page = { items: MediaItem[]; nextPage: number | null };

const PER_PAGE = 24;
const AUDIO_PER_PAGE = 20;
const PHOTO_SIZE = 1280;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const kind = (searchParams.get("kind") ?? "photo") as MediaKind;
  const query = searchParams.get("query")?.trim() ?? "";
  const page = Number(searchParams.get("page") ?? 1);

  try {
    const result = kind === "audio" ? await openverseAudio(query, page) : await pexels(kind, query, page);
    return NextResponse.json(result);
  } catch (error) {
    const status = error instanceof MediaError ? error.status : 502;
    return NextResponse.json({ error: (error as Error).message }, { status });
  }
}

class MediaError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const fetchJSON = async (url: string, headers: HeadersInit, service: string) => {
  const response = await fetch(url, { headers, next: { revalidate: 3600 } });
  if (!response.ok) throw new MediaError(`${service} replied ${response.status}.`, 502);
  return response.json();
};

const pexels = async (kind: "photo" | "video", query: string, page: number): Promise<Page> => {
  const key = process.env.PEXELS_API_KEY;
  if (!key) throw new MediaError("Add PEXELS_API_KEY to .env.local to browse Pexels.", 503);

  const base = kind === "video" ? "https://api.pexels.com/videos" : "https://api.pexels.com/v1";
  const path = query
    ? `search?query=${encodeURIComponent(query)}&orientation=landscape&`
    : `${kind === "video" ? "popular" : "curated"}?`;
  const data = await fetchJSON(`${base}/${path}per_page=${PER_PAGE}&page=${page}`, { Authorization: key }, "Pexels");

  const items: MediaItem[] =
    kind === "video"
      ? data.videos.map((video: PexelsVideo) => {
          const file = pickVideoFile(video.video_files);
          return {
            id: `pexels-video-${video.id}`,
            kind: "video",
            title: `Video by ${video.user.name}`,
            thumbnail: video.image,
            src: file.link,
            width: file.width,
            height: file.height,
            duration: video.duration,
            credit: `Video by ${video.user.name} on Pexels`,
          };
        })
      : data.photos.map((photo: PexelsPhoto) => ({
          id: `pexels-photo-${photo.id}`,
          kind: "photo",
          title: photo.alt || `Photo by ${photo.photographer}`,
          thumbnail: photo.src.medium,
          src: `${photo.src.original}?auto=compress&cs=tinysrgb&w=${PHOTO_SIZE}`,
          width: photo.width,
          height: photo.height,
          credit: `Photo by ${photo.photographer} on Pexels`,
        }));

  return { items, nextPage: data.next_page ? page + 1 : null };
};

const openverseAudio = async (query: string, page: number): Promise<Page> => {
  const params = new URLSearchParams({ q: query || "music", page: String(page), page_size: String(AUDIO_PER_PAGE) });
  const data = await fetchJSON(
    `https://api.openverse.org/v1/audio/?${params}`,
    { Accept: "application/json" },
    "Openverse",
  );

  const items: MediaItem[] = data.results.map((audio: OpenverseAudio) => ({
    id: `openverse-${audio.id}`,
    kind: "audio",
    title: audio.title,
    thumbnail: audio.thumbnail ?? undefined,
    src: audio.url,
    duration: audio.duration ? Math.round(audio.duration / 100) / 10 : undefined,
    credit: `${audio.title} by ${audio.creator ?? "unknown"} (${audio.license.toUpperCase()}${audio.license_version ? ` ${audio.license_version}` : ""}) via Openverse`,
  }));

  return { items, nextPage: page < data.page_count ? page + 1 : null };
};

type PexelsPhoto = {
  id: number;
  width: number;
  height: number;
  alt: string;
  photographer: string;
  src: { original: string; medium: string };
};

type PexelsVideoFile = { link: string; width: number; height: number; file_type: string };

type PexelsVideo = {
  id: number;
  duration: number;
  image: string;
  user: { name: string };
  video_files: PexelsVideoFile[];
};

type OpenverseAudio = {
  id: string;
  title: string;
  creator?: string;
  url: string;
  thumbnail?: string | null;
  duration?: number;
  license: string;
  license_version?: string;
};

const pickVideoFile = (files: PexelsVideoFile[]) => {
  const mp4s = files.filter((file) => file.file_type === "video/mp4" && file.width <= 1280);
  return mp4s.sort((a, b) => b.width - a.width)[0] ?? files[0];
};
