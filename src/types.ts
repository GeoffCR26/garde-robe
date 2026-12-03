export type Category = 'haut' | 'bas' | 'chaussures' | 'veste' | 'accessoire';
export type Warmth = 'leger' | 'mi-saison' | 'chaud';
export type Style = 'cosy' | 'decontracte' | 'chic' | 'sport' | 'soiree';
export type Occasion = 'travail' | 'sortie' | 'week-end' | 'maison';
export type Mood = 'cosy' | 'confiante' | 'petillante' | 'flemme' | 'elegante' | 'discrete';

export interface Item {
  id?: number;
  name: string;
  category: Category;
  image: Blob; // PNG détouré (ou photo d'origine si le détourage a échoué)
  color: string; // couleur dominante, hex
  colorName: string;
  styles: Style[];
  warmth: Warmth;
  occasions: Occasion[];
  createdAt: number;
}

export interface Outfit {
  id?: number;
  name?: string;
  pieces: Partial<Record<Category, number>>; // id de vêtement par catégorie
  createdAt: number;
}

export interface Worn {
  id?: number;
  itemIds: number[];
  date: string; // AAAA-MM-JJ
}

export const CATEGORIES: { id: Category; label: string; plural: string }[] = [
  { id: 'haut', label: 'Haut', plural: 'Hauts' },
  { id: 'bas', label: 'Bas', plural: 'Bas' },
  { id: 'chaussures', label: 'Chaussures', plural: 'Chaussures' },
  { id: 'veste', label: 'Veste', plural: 'Vestes' },
  { id: 'accessoire', label: 'Accessoire', plural: 'Accessoires' }
];

export const STYLES: { id: Style; label: string }[] = [
  { id: 'cosy', label: 'Cosy' },
  { id: 'decontracte', label: 'Décontracté' },
  { id: 'chic', label: 'Chic' },
  { id: 'sport', label: 'Sport' },
  { id: 'soiree', label: 'Soirée' }
];

export const WARMTHS: { id: Warmth; label: string }[] = [
  { id: 'leger', label: 'Léger' },
  { id: 'mi-saison', label: 'Mi-saison' },
  { id: 'chaud', label: 'Chaud' }
];

export const OCCASIONS: { id: Occasion; label: string }[] = [
  { id: 'travail', label: 'Travail' },
  { id: 'sortie', label: 'Sortie' },
  { id: 'week-end', label: 'Week-end' },
  { id: 'maison', label: 'Maison' }
];

export const MOODS: { id: Mood; label: string; dot: string }[] = [
  { id: 'cosy', label: 'Cosy', dot: '#C98B5B' },
  { id: 'confiante', label: 'Confiante', dot: '#B5174F' },
  { id: 'petillante', label: 'Pétillante', dot: '#E0A400' },
  { id: 'flemme', label: 'Flemme', dot: '#9AA3AD' },
  { id: 'elegante', label: 'Élégante', dot: '#211922' },
  { id: 'discrete', label: 'Discrète', dot: '#A9B79C' }
];
