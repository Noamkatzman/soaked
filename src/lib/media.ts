/** Client-side media prep for proof uploads: shrink photos, thumbnail videos, cap sizes. */

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 30;

export type PreparedMedia = { type: "photo" | "video"; blob: Blob; thumb: string; url: string };

export async function prepareMedia(file: File): Promise<PreparedMedia> {
  if (file.type.startsWith("image/")) {
    const blob = await compressImage(file, 1280, 0.8);
    const url = await blobToDataUrl(blob);
    return { type: "photo", blob, thumb: url, url };
  }
  if (file.type.startsWith("video/")) {
    if (file.size > MAX_VIDEO_BYTES) throw new Error("Video is over 50 MB. Trim it to the splash moment.");
    const url = URL.createObjectURL(file);
    const { thumb, duration } = await videoThumb(url);
    if (duration > MAX_VIDEO_SECONDS + 1) {
      URL.revokeObjectURL(url);
      throw new Error(`Keep proof clips under ${MAX_VIDEO_SECONDS} seconds.`);
    }
    return { type: "video", blob: file, thumb, url };
  }
  throw new Error("Use a photo or a video.");
}

async function compressImage(file: File, maxSide: number, quality: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't read that photo."))), "image/jpeg", quality));
}

function videoThumb(url: string): Promise<{ thumb: string; duration: number }> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "metadata";
    v.src = url;
    v.onloadeddata = () => { v.currentTime = Math.min(0.5, v.duration / 2); };
    v.onseeked = () => {
      const c = document.createElement("canvas");
      const scale = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
      c.width = Math.round(v.videoWidth * scale);
      c.height = Math.round(v.videoHeight * scale);
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      resolve({ thumb: c.toDataURL("image/jpeg", 0.7), duration: v.duration });
    };
    v.onerror = () => reject(new Error("Couldn't read that video."));
  });
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}
