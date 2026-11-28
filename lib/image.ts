"use client";

import { LIMITS } from "./limits";

/**
 * Resizes a photo in the browser (max 1280 px, JPEG) before it is sent, which
 * keeps uploads small and drops most metadata (such as location) from the file.
 */
export async function prepareImage(file: File): Promise<{ mimeType: "image/jpeg"; data: string } | null> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > LIMITS.maxImageBytesBeforeResize) return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
  if (data.length > LIMITS.maxImageBase64Chars) return null;
  return { mimeType: "image/jpeg", data };
}
