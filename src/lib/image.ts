// Traitement des photos : redimensionnement, détourage, recadrage, couleur dominante

const MAX_SIDE = 1024;

async function toCanvas(src: Blob, maxSide = MAX_SIDE) {
  const bmp = await createImageBitmap(src, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

const canvasToBlob = (c: HTMLCanvasElement, type = 'image/png', q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), type, q));

// Vrai si l'image a déjà un fond transparent (ex. sujet copié depuis l'app Photos d'iOS)
export async function hasTransparency(file: Blob) {
  if (file.type !== 'image/png' && file.type !== 'image/webp') return false;
  const c = await toCanvas(file, 256);
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let transparent = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 20) transparent++;
  return transparent / (d.length / 4) > 0.05;
}

// Détourage dans le navigateur. Le modèle (quelques dizaines de Mo) est téléchargé
// au premier usage puis mis en cache par le service worker.
export async function removeBackground(file: Blob, onProgress?: (p: number) => void) {
  const small = await canvasToBlob(await toCanvas(file), 'image/jpeg', 0.92);
  const { removeBackground: rb } = await import('@imgly/background-removal');
  return rb(small, {
    output: { format: 'image/png' },
    progress: (key: string, current: number, total: number) => {
      if (onProgress && key.startsWith('fetch') && total) onProgress(current / total);
    }
  });
}

// Recadre au plus près du vêtement (zone non transparente) avec une petite marge
export async function trimTransparent(png: Blob) {
  const c = await toCanvas(png, 900);
  const ctx = c.getContext('2d')!;
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
  if (maxX < 0) return canvasToBlob(c);
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.03);
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad); maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d')!.drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return canvasToBlob(out);
}

// Découpe la zone choisie par l'utilisatrice (coordonnées en pixels de l'image d'origine)
export async function cropBlob(file: Blob, rect: { x: number; y: number; width: number; height: number }, keepAlpha: boolean) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, 1600 / Math.max(rect.width, rect.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(rect.width * scale));
  c.height = Math.max(1, Math.round(rect.height * scale));
  c.getContext('2d')!.drawImage(bmp, rect.x, rect.y, rect.width, rect.height, 0, 0, c.width, c.height);
  bmp.close();
  return keepAlpha ? canvasToBlob(c) : canvasToBlob(c, 'image/jpeg', 0.92);
}

// Photo sans détourage (repli) : simple redimensionnement
export async function resizeOnly(file: Blob) {
  return canvasToBlob(await toCanvas(file), 'image/jpeg', 0.88);
}

const NAMED: [string, string][] = [
  ['noir', '#1E1E1E'], ['blanc', '#F4F4F2'], ['crème', '#E9E1D3'], ['gris', '#9A9A9A'],
  ['gris foncé', '#4A4A4A'], ['beige', '#CDB894'], ['camel', '#A97C50'], ['marron', '#6B4A33'],
  ['bordeaux', '#7B2635'], ['rouge', '#C62828'], ['rose', '#E8A0B4'], ['fuchsia', '#C2185B'],
  ['orange', '#E67E22'], ['jaune', '#E9C46A'], ['kaki', '#6B6B3A'], ['vert', '#3E8E5A'],
  ['vert sauge', '#A9B79C'], ['bleu ciel', '#A9C7E3'], ['bleu', '#3567B8'], ['bleu marine', '#22305A'],
  ['jean', '#4F6D8F'], ['violet', '#6E4B9E'], ['lavande', '#B9A9D9']
];

export const COLOR_SWATCHES = NAMED;

const hex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export function nearestColorName(h: string) {
  const [r, g, b] = rgb(h);
  let best = NAMED[0][0], dist = Infinity;
  for (const [name, ref] of NAMED) {
    const [r2, g2, b2] = rgb(ref);
    // distance pondérée (approximation perceptive simple)
    const d = 2 * (r - r2) ** 2 + 4 * (g - g2) ** 2 + 3 * (b - b2) ** 2;
    if (d < dist) { dist = d; best = name; }
  }
  return best;
}

// Couleur la plus fréquente parmi les pixels opaques (regroupés par paliers)
export async function dominantColor(img: Blob) {
  const c = await toCanvas(img, 120);
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const key = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5);
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += d[i]; e.g += d[i + 1]; e.b += d[i + 2];
    buckets.set(key, e);
  }
  let top: { n: number; r: number; g: number; b: number } | undefined;
  for (const e of buckets.values()) if (!top || e.n > top.n) top = e;
  if (!top) return { color: '#9A9A9A', name: 'gris' };
  const color = hex(top.r / top.n, top.g / top.n, top.b / top.n);
  return { color, name: nearestColorName(color) };
}
