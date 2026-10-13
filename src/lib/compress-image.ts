const TARGET_BYTES = 900 * 1024;
/** Directory cards only need a modest edge; keeps uploads light without asking anyone to resize. */
const START_EDGE = 720;

function draw(source: CanvasImageSource, width: number, height: number, quality: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('Could not prepare the photo.'));
  context.drawImage(source, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not prepare the photo.'))),
      'image/jpeg',
      quality,
    );
  });
}

/** Resizes any photo and saves it as a JPEG under 900 KB. Callers never ask the person to convert it. */
export async function compressProfilePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a photo.');
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, START_EDGE / Math.max(bitmap.width, bitmap.height));
  let width = Math.max(1, Math.round(bitmap.width * scale));
  let height = Math.max(1, Math.round(bitmap.height * scale));
  let quality = 0.82;
  let blob = await draw(bitmap, width, height, quality);

  while (blob.size > TARGET_BYTES && (width > 480 || quality > 0.45)) {
    if (quality > 0.5) {
      quality = Math.round((quality - 0.08) * 100) / 100;
    } else {
      width = Math.max(320, Math.round(width * 0.85));
      height = Math.max(320, Math.round(height * 0.85));
    }
    blob = await draw(bitmap, width, height, quality);
  }

  bitmap.close();
  if (blob.size > TARGET_BYTES) {
    throw new Error('Could not prepare the photo. Try a different picture.');
  }
  return blob;
}
