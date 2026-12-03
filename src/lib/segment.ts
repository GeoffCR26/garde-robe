// Isolation d'un vêtement porté par quelqu'un (photo de mannequin, selfie miroir…)
// Modèle de segmentation de vêtements SegFormer B2 (licence MIT), exécuté dans le navigateur.
// Il est téléchargé au premier usage (environ 110 Mo) puis gardé en cache.
import type { Category } from '../types';

const LABELS: Record<Category, string[]> = {
  haut: ['Upper-clothes', 'Dress'],
  veste: ['Upper-clothes', 'Dress'],
  bas: ['Pants', 'Skirt'],
  chaussures: ['Left-shoe', 'Right-shoe'],
  accessoire: ['Bag', 'Hat', 'Scarf', 'Belt', 'Sunglasses']
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let segmenter: Promise<any> | null = null;

async function getSegmenter(onProgress?: (p: number) => void) {
  if (!segmenter) {
    segmenter = (async () => {
      const { pipeline } = await import('@huggingface/transformers');
      return pipeline('image-segmentation', 'Xenova/segformer_b2_clothes', {
        dtype: 'fp32', // la version compressée (q8) donnait des masques inutilisables
        device: 'wasm',
        progress_callback: (e: { status: string; progress?: number }) => {
          if (e.status === 'progress' && e.progress !== undefined) onProgress?.(e.progress / 100);
        }
      });
    })();
    segmenter.catch(() => { segmenter = null; });
  }
  return segmenter;
}

// Renvoie un PNG où seul le vêtement de la catégorie demandée reste visible,
// ou null si le modèle ne trouve pas ce type de vêtement sur la photo.
export async function isolateWornGarment(image: Blob, category: Category, onProgress?: (p: number) => void): Promise<Blob | null> {
  const seg = await getSegmenter(onProgress);
  const url = URL.createObjectURL(image);
  try {
    const results: { label: string; mask: { data: Uint8Array | Uint8ClampedArray; width: number; height: number } }[] = await seg(url);
    const wanted = results.filter((r) => LABELS[category].includes(r.label));
    if (!wanted.length) return null;

    const bmp = await createImageBitmap(image);
    const { width, height } = wanted[0].mask;
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0, width, height);
    bmp.close();

    // Union des masques retenus
    const mask = new Uint8ClampedArray(width * height);
    for (const r of wanted) for (let i = 0; i < mask.length; i++) if (r.mask.data[i] > 127) mask[i] = 255;
    let count = 0;
    for (let i = 0; i < mask.length; i++) if (mask[i]) count++;
    if (count < mask.length * 0.01) return null;

    // Bords adoucis : on floute légèrement le masque avant de l'appliquer
    const mc = document.createElement('canvas');
    mc.width = width;
    mc.height = height;
    const mctx = mc.getContext('2d')!;
    const mimg = mctx.createImageData(width, height);
    for (let i = 0; i < mask.length; i++) mimg.data[i * 4 + 3] = mask[i];
    mctx.putImageData(mimg, 0, 0);
    const blurred = document.createElement('canvas');
    blurred.width = width;
    blurred.height = height;
    const bctx = blurred.getContext('2d')!;
    bctx.filter = 'blur(1.2px)';
    bctx.drawImage(mc, 0, 0);

    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(blurred, 0, 0);
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
