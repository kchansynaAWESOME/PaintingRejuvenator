/**
 * Turning images (gallery files, user uploads, masks) into pixel data.
 *
 * Images are scaled down to MAX_DIMENSION on their long side: plenty for a
 * screen, and it keeps each pipeline run well under a second.
 */

export const MAX_DIMENSION = 1600;

/**
 * Uses load/error events rather than img.decode(): decode() can stay pending
 * while the page is not being rendered (e.g. opened in a background tab).
 * @returns {Promise<HTMLImageElement>}
 */
export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${url}`));
    img.src = url;
  });
}

/** @returns {Promise<HTMLImageElement>} */
export async function loadImageFromFile(file) {
  if (!file.type.startsWith('image/')) throw new Error(`${file.name} is not an image.`);
  const url = URL.createObjectURL(file);
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Fits width x height inside maxDimension, keeping the aspect ratio. */
export function fitSize(width, height, maxDimension = MAX_DIMENSION) {
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Draws an image (or canvas) at the given size and returns its pixels.
 * @param {CanvasImageSource & { naturalWidth?: number, width: number, height: number }} source
 * @returns {ImageData}
 */
export function rasterize(source, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

/** Image -> ImageData, downscaled to MAX_DIMENSION. */
export function imageToImageData(img) {
  const { width, height } = fitSize(img.naturalWidth || img.width, img.naturalHeight || img.height);
  return rasterize(img, width, height);
}

/**
 * Loads a greyscale mask (white = pigment present) at the given size.
 * @returns {Promise<Uint8ClampedArray>} one byte per pixel
 */
export async function loadMask(url, width, height) {
  const img = await loadImage(url);
  const rgba = rasterize(img, width, height).data;
  const mask = new Uint8ClampedArray(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4];
  return mask;
}
