export interface CropOffset {
  x: number;
  y: number;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function loadWebImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new globalThis.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Impossibile leggere l’immagine selezionata'));
    image.src = uri;
  });
}

export async function readImageDimensions(uri: string): Promise<ImageDimensions> {
  const image = await loadWebImage(uri);
  return { width: image.naturalWidth, height: image.naturalHeight };
}

export async function createSquareImageCrop(
  uri: string,
  offset: CropOffset,
  mimeType: string,
  maxOutputSize = 2048,
): Promise<{ blob: Blob; extension: string }> {
  const image = await loadWebImage(uri);
  const { naturalWidth: width, naturalHeight: height } = image;
  const side = Math.min(width, height);
  const previewSize = 260;
  const scale = Math.max(previewSize / width, previewSize / height);
  const displayedWidth = width * scale;
  const displayedHeight = height * scale;
  const left = (previewSize - displayedWidth) / 2 + offset.x;
  const top = (previewSize - displayedHeight) / 2 + offset.y;
  const originX = clamp(-left / scale, 0, width - side);
  const originY = clamp(-top / scale, 0, height - side);
  const outputSize = Math.min(Math.round(side), maxOutputSize);
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Impossibile elaborare il ritaglio');

  const outputMimeType = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
  if (outputMimeType === 'image/jpeg') {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, outputSize, outputSize);
  }
  context.drawImage(image, originX, originY, side, side, 0, 0, outputSize, outputSize);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Impossibile generare l’immagine ritagliata'));
      },
      outputMimeType,
      0.9,
    );
  });

  return { blob, extension: outputMimeType === 'image/png' ? 'png' : 'jpg' };
}
