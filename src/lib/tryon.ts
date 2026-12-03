// Essayage virtuel via la démo publique d'IDM-VTON sur Hugging Face (gratuite, quota limité).
// Le modèle de cette démo ne gère que le haut du corps : hauts, vestes, robes courtes.
// Licence du modèle : CC BY-NC-SA, usage non commercial uniquement.
import { db } from '../db';
import type { Item } from '../types';

const SPACE = 'yisol/IDM-VTON';

export type TryOnProgress = { label: string; position?: number; eta?: number };

// --- Réglages stockés sur le téléphone (photo de Marie, jeton Hugging Face facultatif) ---
export async function getSetting<T>(key: string): Promise<T | undefined> {
  return (await db.settings.get(key))?.value as T | undefined;
}
export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value });
}

// Le vêtement détouré est posé sur un fond blanc, au format attendu par le modèle (3:4)
async function garmentOnWhite(item: Item) {
  const bmp = await createImageBitmap(item.image);
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  const scale = Math.min((c.width * 0.9) / bmp.width, (c.height * 0.9) / bmp.height);
  const w = bmp.width * scale, h = bmp.height * scale;
  ctx.drawImage(bmp, (c.width - w) / 2, (c.height - h) / 2, w, h);
  bmp.close();
  return new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.92));
}

export class QuotaError extends Error {}

export async function tryOn(person: Blob, garment: Item, seed: number, onProgress: (p: TryOnProgress) => void): Promise<Blob> {
  const token = await getSetting<string>('hfToken');
  onProgress({ label: 'Connexion au service d\'essayage…' });
  const { Client, handle_file } = await import('@gradio/client');
  const app = await Client.connect(SPACE, token?.startsWith('hf_') ? { hf_token: token as `hf_${string}` } : {});

  const job = app.submit('/tryon', [
    { background: handle_file(person), layers: [], composite: null },
    handle_file(await garmentOnWhite(garment)),
    garment.name,
    true, // masque automatique
    true, // recadrage automatique de la photo
    30,
    seed
  ]);

  for await (const ev of job) {
    if (ev.type === 'status') {
      if (ev.stage === 'pending') {
        onProgress({ label: ev.position ? `En file d'attente (position ${ev.position + 1})…` : 'En attente d\'un GPU…', position: ev.position, eta: ev.eta });
      } else if (ev.stage === 'generating') {
        onProgress({ label: 'Essayage en cours…', eta: ev.eta });
      } else if (ev.stage === 'error') {
        const msg = typeof ev.message === 'string' ? ev.message : 'Erreur du service';
        if (/quota/i.test(msg)) throw new QuotaError(msg);
        throw new Error(msg);
      }
    }
    if (ev.type === 'data') {
      const out = (ev.data as { url?: string }[])[0];
      if (!out?.url) throw new Error('Pas d\'image en retour');
      let r = await fetch(out.url).catch(() => null);
      if ((!r || !r.ok) && token) r = await fetch(out.url, { headers: { Authorization: `Bearer ${token}` } });
      if (!r || !r.ok) throw new Error('Impossible de récupérer l\'image');
      return await r.blob();
    }
  }
  throw new Error('Le service n\'a rien renvoyé');
}
