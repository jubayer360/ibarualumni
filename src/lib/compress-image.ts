/** Hard ceiling for any profile photo. The real output is usually 30–80 KB. */
const PHOTO_MAX_BYTES = 900 * 1024;
/** Above this we trade a little JPEG quality for size before touching dimensions. */
const PHOTO_SOFT_BYTES = 120 * 1024;
/**
 * Photos render at most 80 CSS px square (object-cover). 512 px on the long edge keeps the
 * cropped square at 288 px or more for anything up to 16:9, which stays sharp on 3x screens.
 */
const PHOTO_MAX_EDGE = 512;
const PHOTO_QUALITY = 0.8;
const PHOTO_MIN_QUALITY = 0.6;
const PHOTO_MIN_EDGE = 256;

/** The company-logos bucket rejects files over 100 KB. */
const LOGO_MAX_BYTES = 95 * 1024;
/** Logos render at most 96 CSS px inside a padded tile; 320 px covers 3x screens. */
const LOGO_MAX_EDGE = 320;
const LOGO_MIN_EDGE = 64;
/** Rejects decompression bombs before they reach a canvas (about a 10000 x 10000 photo). */
const MAX_PIXELS = 100_000_000;

const NOT_AN_IMAGE = 'This file is not an image we can read. Try a JPG or PNG.';

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

function loadWithImageElement(file: Blob): Promise<Decoded> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      let width = image.naturalWidth;
      let height = image.naturalHeight;
      if (file.type === 'image/svg+xml') {
        // Vectors render sharp at any size; an SVG without width/height may report 0 x 0.
        const scale = width > 0 && height > 0 ? LOGO_MAX_EDGE / Math.max(width, height) : 0;
        width = scale ? Math.round(width * scale) : LOGO_MAX_EDGE;
        height = scale ? Math.round(height * scale) : LOGO_MAX_EDGE;
      }
      resolve({ source: image, width, height, release: () => URL.revokeObjectURL(url) });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(NOT_AN_IMAGE));
    };
    image.src = url;
  });
}

async function isSvg(file: Blob) {
  const head = (await file.slice(0, 1024).text()).trimStart().toLowerCase();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

/**
 * Proves the file is an image by decoding its bytes; the name, extension and reported type are
 * ignored. EXIF rotation is applied. Falls back to <img> for formats only it can read (HEIC on
 * Safari, SVG). Whatever decodes is later re-encoded, so only clean image bytes are uploaded.
 */
async function decode(file: Blob): Promise<Decoded> {
  let image: Decoded;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    image = { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  } catch {
    // <img> sniffs the bytes, except SVG which it only renders when labelled as SVG.
    const typed = (await isSvg(file)) ? new Blob([file], { type: 'image/svg+xml' }) : file;
    image = await loadWithImageElement(typed);
  }
  if (!image.width || !image.height || image.width * image.height > MAX_PIXELS) {
    image.release();
    throw new Error(image.width && image.height ? 'This image is too large. Try a smaller picture.' : NOT_AN_IMAGE);
  }
  return image;
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not prepare the image.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  return { canvas, context };
}

/**
 * Downscales in halving steps before the final size. A single large jump (e.g. 4000 px → 512 px)
 * skips most source pixels in some browsers and leaves the result jagged.
 */
function resize(image: Decoded, width: number, height: number, background?: string): HTMLCanvasElement {
  let source: CanvasImageSource = image.source;
  let sourceWidth = image.width;
  let sourceHeight = image.height;

  while (sourceWidth / 2 >= width && sourceHeight / 2 >= height) {
    const stepWidth = Math.round(sourceWidth / 2);
    const stepHeight = Math.round(sourceHeight / 2);
    const { canvas, context } = makeCanvas(stepWidth, stepHeight);
    context.drawImage(source, 0, 0, stepWidth, stepHeight);
    source = canvas;
    sourceWidth = stepWidth;
    sourceHeight = stepHeight;
  }

  const { canvas, context } = makeCanvas(width, height);
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not prepare the image.'))),
      type,
      quality,
    );
  });
}

function fit(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Resizes any photo to 512 px on the long edge and saves it as a JPEG, always under 900 KB
 * (typically 30–80 KB). Re-encoding also strips EXIF data such as GPS location.
 */
export async function compressProfilePhoto(file: File): Promise<Blob> {
  const image = await decode(file);
  try {
    let { width, height } = fit(image.width, image.height, PHOTO_MAX_EDGE);
    let quality = PHOTO_QUALITY;
    // Transparent PNGs would otherwise turn black in JPEG.
    let canvas = resize(image, width, height, '#ffffff');
    let blob = await encode(canvas, 'image/jpeg', quality);

    while (blob.size > PHOTO_SOFT_BYTES && quality > PHOTO_MIN_QUALITY) {
      quality = Math.round((quality - 0.1) * 100) / 100;
      blob = await encode(canvas, 'image/jpeg', quality);
    }
    while (blob.size > PHOTO_MAX_BYTES && Math.max(width, height) > PHOTO_MIN_EDGE) {
      ({ width, height } = fit(width, height, Math.max(width, height) * 0.75));
      canvas = resize(image, width, height, '#ffffff');
      blob = await encode(canvas, 'image/jpeg', quality);
    }

    if (blob.size > PHOTO_MAX_BYTES) {
      throw new Error('Could not prepare the photo. Try a different picture.');
    }
    return blob;
  } finally {
    image.release();
  }
}

/**
 * Shrinks a company logo to 320 px on the long edge and returns it as a data URL under 95 KB.
 * Keeps transparency (WebP where the browser can encode it, PNG otherwise). SVGs are rasterized
 * too, so no script-capable file ever lands in the public bucket.
 */
export async function compressLogo(file: File): Promise<string> {
  const image = await decode(file);
  try {
    let { width, height } = fit(image.width, image.height, LOGO_MAX_EDGE);
    let blob: Blob | null = null;

    while (true) {
      const canvas = resize(image, width, height);
      blob = await encode(canvas, 'image/webp', 0.9);
      // Safari cannot encode WebP and silently returns PNG; that is fine, PNG keeps transparency.
      if (blob.type !== 'image/webp') blob = await encode(canvas, 'image/png');
      if (blob.size <= LOGO_MAX_BYTES || Math.max(width, height) <= LOGO_MIN_EDGE) break;
      ({ width, height } = fit(width, height, Math.max(width, height) * 0.75));
    }

    if (blob.size > LOGO_MAX_BYTES) {
      throw new Error('Could not prepare the logo. Try a different image.');
    }
    return blobToDataUrl(blob);
  } finally {
    image.release();
  }
}
