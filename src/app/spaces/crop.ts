/** Which part of a picture to keep, in percent of its size. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Plenty for a full-width tile, and within what phones' browsers can draw.
const MAX_SIDE = 2400;

/** The pixels of a picture to copy, and how big to draw them. */
export function cropSizes(region: Region, width: number, height: number) {
  const sx = Math.round((region.x / 100) * width);
  const sy = Math.round((region.y / 100) * height);
  const sw = Math.max(1, Math.min(width - sx, Math.round((region.width / 100) * width)));
  const sh = Math.max(1, Math.min(height - sy, Math.round((region.height / 100) * height)));
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  return { sx, sy, sw, sh, dw: Math.max(1, Math.round(sw * scale)), dh: Math.max(1, Math.round(sh * scale)) };
}

/**
 * Makes a new picture out of part of a loaded one. The rest really is gone
 * from it, so what's cropped out of a public page can't be downloaded.
 */
export function cropImage(image: HTMLImageElement, region: Region): Promise<Blob> {
  const { sx, sy, sw, sh, dw, dh } = cropSizes(region, image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  canvas.getContext('2d')?.drawImage(image, sx, sy, sw, sh, 0, 0, dw, dh);
  const type = image.src.endsWith('.jpg') ? 'image/jpeg' : image.src.endsWith('.webp') ? 'image/webp' : 'image/png';
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Couldn’t crop that picture'))), type, 0.92),
  );
}
