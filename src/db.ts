import Dexie, { type EntityTable } from 'dexie';
import type { Item, Outfit, Worn } from './types';

// Toutes les données restent sur le téléphone (IndexedDB).
// Ce fichier est le seul à connaître le stockage : pour passer à Supabase plus tard,
// il suffira de réécrire ces fonctions.
export const db = new Dexie('garde-robe') as Dexie & {
  items: EntityTable<Item, 'id'>;
  outfits: EntityTable<Outfit, 'id'>;
  worn: EntityTable<Worn, 'id'>;
  settings: EntityTable<{ key: string; value: unknown }, 'key'>;
  tryons: EntityTable<TryOnResult, 'id'>;
};

export interface TryOnResult {
  id?: number;
  key: string; // photo utilisée + pièces essayées
  image: Blob;
  createdAt: number;
}

db.version(1).stores({
  items: '++id, category, createdAt',
  outfits: '++id, createdAt',
  worn: '++id, date'
});
db.version(2).stores({
  settings: 'key',
  tryons: '++id, key, createdAt'
});

export const today = () => new Date().toISOString().slice(0, 10);

export async function markWorn(itemIds: number[]) {
  await db.worn.add({ itemIds, date: today() });
}

// Nombre de jours depuis la dernière fois que chaque vêtement a été porté
export async function daysSinceWorn(): Promise<Map<number, number>> {
  const all = await db.worn.toArray();
  const now = Date.now();
  const map = new Map<number, number>();
  for (const w of all) {
    const d = Math.floor((now - new Date(w.date).getTime()) / 86400000);
    for (const id of w.itemIds) {
      const prev = map.get(id);
      if (prev === undefined || d < prev) map.set(id, d);
    }
  }
  return map;
}

// Sauvegarde complète dans un fichier JSON (images en base64), pour ne rien perdre
export async function exportBackup(): Promise<Blob> {
  const items = await db.items.toArray();
  const toB64 = (b: Blob) =>
    new Promise<string>((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.readAsDataURL(b);
    });
  const data = {
    version: 1,
    items: await Promise.all(items.map(async (i) => ({ ...i, image: await toB64(i.image) }))),
    outfits: await db.outfits.toArray(),
    worn: await db.worn.toArray()
  };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

export async function importBackup(file: File) {
  const data = JSON.parse(await file.text());
  const items = await Promise.all(
    data.items.map(async (i: Item & { image: string }) => ({ ...i, image: await (await fetch(i.image)).blob() }))
  );
  await db.transaction('rw', db.items, db.outfits, db.worn, async () => {
    await db.items.clear();
    await db.outfits.clear();
    await db.worn.clear();
    await db.items.bulkAdd(items);
    await db.outfits.bulkAdd(data.outfits);
    await db.worn.bulkAdd(data.worn);
  });
}
