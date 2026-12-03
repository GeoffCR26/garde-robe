import type { Item, Mood, Occasion, Warmth } from '../types';
import type { Weather } from './weather';

// Suggestions de tenues par règles : chaque vêtement reçoit un score selon le mood,
// l'occasion, la météo et la date où il a été porté, puis on combine haut + bas + chaussures.

const NEUTRES = ['noir', 'blanc', 'crème', 'gris', 'gris foncé', 'beige', 'bleu marine', 'jean', 'camel', 'kaki', 'vert sauge', 'marron'];
const VIVES = ['jaune', 'orange', 'rose', 'fuchsia', 'rouge', 'bleu ciel', 'bleu', 'vert', 'lavande', 'violet'];

const MOOD_RULES: Record<Mood, { styles: Partial<Record<string, number>>; colors: string[]; colorBonus: number; warmth?: Warmth; reason: string }> = {
  cosy: { styles: { cosy: 3, decontracte: 1 }, colors: ['crème', 'beige', 'camel', 'marron', 'bordeaux', 'gris', 'vert sauge'], colorBonus: 1, warmth: 'chaud', reason: 'Des matières douces et des tons chauds pour être bien toute la journée.' },
  confiante: { styles: { chic: 2, soiree: 1 }, colors: ['noir', 'rouge', 'bordeaux', 'fuchsia', 'bleu marine', 'blanc'], colorBonus: 1, reason: 'Des pièces nettes et affirmées, pour une journée où tu veux marquer le coup.' },
  petillante: { styles: { decontracte: 1, soiree: 1 }, colors: VIVES, colorBonus: 2, reason: 'De la couleur pour aller avec ta bonne humeur.' },
  flemme: { styles: { decontracte: 2, sport: 2, cosy: 1 }, colors: NEUTRES, colorBonus: 0.5, reason: 'Confortable et facile à porter, sans avoir à réfléchir.' },
  elegante: { styles: { chic: 3, soiree: 1 }, colors: ['noir', 'blanc', 'crème', 'beige', 'bleu marine', 'camel'], colorBonus: 1, reason: 'Une silhouette sobre et soignée, dans des couleurs qui vont ensemble.' },
  discrete: { styles: { decontracte: 1, cosy: 1 }, colors: NEUTRES, colorBonus: 2, reason: 'Des couleurs neutres qui ne se font pas remarquer.' }
};

const WARMTH_ORDER: Warmth[] = ['leger', 'mi-saison', 'chaud'];

export function targetWarmth(temp: number): Warmth {
  if (temp < 9) return 'chaud';
  if (temp < 18) return 'mi-saison';
  return 'leger';
}

function itemScore(it: Item, mood: Mood, occasion: Occasion, weather: Weather | null, days: Map<number, number>) {
  const rule = MOOD_RULES[mood];
  let s = 0;
  for (const st of it.styles) s += rule.styles[st] ?? 0;
  if (rule.colors.includes(it.colorName)) s += rule.colorBonus;
  if (mood === 'discrete' && VIVES.includes(it.colorName)) s -= 1;
  if (it.occasions.length) s += it.occasions.includes(occasion) ? 2 : -1;
  const want = weather ? targetWarmth(weather.temp) : rule.warmth;
  if (want && it.category !== 'accessoire') {
    const gap = Math.abs(WARMTH_ORDER.indexOf(want) - WARMTH_ORDER.indexOf(it.warmth));
    s += weather ? [3, 0.5, -3][gap] : [1, 0, -0.5][gap];
  }
  const d = it.id !== undefined ? days.get(it.id) : undefined;
  if (d !== undefined) s += d < 2 ? -3 : d < 5 ? -1 : 0;
  return s;
}

function harmony(a: Item, b: Item) {
  const va = VIVES.includes(a.colorName), vb = VIVES.includes(b.colorName);
  if (va && vb && a.colorName !== b.colorName) return -1.5;
  if (!va || !vb) return 0.5;
  return 0;
}

export interface Suggestion {
  haut: Item;
  bas: Item;
  chaussures?: Item;
  veste?: Item;
  reason: string;
}

export function suggest(
  items: Item[], mood: Mood, occasion: Occasion, weather: Weather | null,
  days: Map<number, number>, seed = 0, count = 3
): Suggestion[] {
  // petite part de hasard pour que « Autres idées » donne de nouvelles tenues
  let x = seed * 9301 + 49297;
  const rand = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const scored = items.map((it) => ({ it, s: itemScore(it, mood, occasion, weather, days) + (seed ? rand() * 2.5 : 0) }));
  const of = (c: string) => scored.filter((e) => e.it.category === c).sort((a, b) => b.s - a.s);
  const hauts = of('haut').slice(0, 6), bas = of('bas').slice(0, 6), chaussures = of('chaussures');
  const vestes = of('veste');
  const combos: { s: number; haut: Item; bas: Item }[] = [];
  for (const h of hauts) for (const b of bas) combos.push({ s: h.s + b.s + harmony(h.it, b.it), haut: h.it, bas: b.it });
  combos.sort((a, b) => b.s - a.s);

  const out: Suggestion[] = [];
  const usedTops = new Set<number | undefined>();
  const usedBottoms = new Set<number | undefined>();
  for (const c of combos) {
    if (out.length >= count) break;
    if (usedTops.has(c.haut.id) || (usedBottoms.has(c.bas.id) && combos.length > count * 2)) continue;
    usedTops.add(c.haut.id);
    usedBottoms.add(c.bas.id);
    const shoe = chaussures.length ? chaussures[out.length % Math.min(chaussures.length, 3)].it : undefined;
    const coat = weather && weather.temp < 12 && vestes.length ? vestes[0].it : undefined;
    let reason = MOOD_RULES[mood].reason;
    if (weather) reason += weather.temp < 9 ? ` Il fait ${weather.temp}°C, on reste au chaud.` : weather.temp >= 18 ? ` ${weather.temp}°C : des pièces légères.` : '';
    if (weather?.rain) reason += ' Pluie prévue, pense au parapluie.';
    out.push({ haut: c.haut, bas: c.bas, chaussures: shoe, veste: coat, reason });
  }
  return out;
}
