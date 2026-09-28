import type { MediaItem, MediaKind } from "@/app/api/media/route";

export type { MediaItem, MediaKind };

export const searchMedia = async (kind: MediaKind, query: string, page = 1) => {
  const params = new URLSearchParams({ kind, query, page: String(page) });
  const response = await fetch(`/api/media?${params}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Search failed.");
  return data as { items: MediaItem[]; nextPage: number | null };
};

export const uploadFile = async (file: File) => {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch("/api/upload", { method: "POST", body: form });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Upload failed.");
  return data.url as string;
};
