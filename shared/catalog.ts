import type {
  AvatarConfig,
  BackAccessoryId,
  FaceStyle,
  HairStyle,
  HatStyle,
  PantsStyle,
  ShirtStyle,
} from './types.ts';

export type CatalogCategory = 'face' | 'hair' | 'shirt' | 'pants' | 'hat' | 'back';

export interface CatalogItem<T extends string = string> {
  key: string; // e.g. "hat:crown"
  category: CatalogCategory;
  id: T;
  label: string;
  price: number; // 0 = free starter item
}

export const STARTER_NBUCKS = 50;

export const SKIN_TONES = [
  '#fde047', // classic yellow
  '#fbd3b0',
  '#f1c27d',
  '#e0ac69',
  '#c68642',
  '#8d5524',
  '#86efac', // mint alien
  '#7dd3fc', // sky robot
];

export const HAIR_COLORS = [
  '#1e293b',
  '#451a03',
  '#92400e',
  '#ca8a04',
  '#facc15',
  '#e2e8f0',
  '#dc2626',
  '#ec4899',
  '#2563eb',
];

export const SHIRT_COLORS = [
  '#2563eb',
  '#dc2626',
  '#16a34a',
  '#9333ea',
  '#f59e0b',
  '#0d9488',
  '#ec4899',
  '#1e293b',
  '#f8fafc',
  '#0ea5e9',
  '#f97316',
  '#65a30d',
];

export const PANTS_COLORS = [
  '#1e3a8a',
  '#334155',
  '#15803d',
  '#4c1d95',
  '#78350f',
  '#0f172a',
  '#be185d',
  '#3b82f6',
  '#d6d3d1',
  '#b45309',
];

export const FACE_ITEMS: CatalogItem<FaceStyle>[] = [
  { key: 'face:smile', category: 'face', id: 'smile', label: 'Classic Smile', price: 0 },
  { key: 'face:wink', category: 'face', id: 'wink', label: 'Playful Wink', price: 0 },
  { key: 'face:grin', category: 'face', id: 'grin', label: 'Big Grin', price: 0 },
  { key: 'face:surprised', category: 'face', id: 'surprised', label: 'Surprised', price: 5 },
  { key: 'face:serious', category: 'face', id: 'serious', label: 'Focused', price: 5 },
  { key: 'face:cat', category: 'face', id: 'cat', label: 'Cat Smile', price: 10 },
  { key: 'face:cool', category: 'face', id: 'cool', label: 'Cool Shades', price: 15 },
  { key: 'face:starry', category: 'face', id: 'starry', label: 'Starry Eyes', price: 20 },
];

export const HAIR_ITEMS: CatalogItem<HairStyle>[] = [
  { key: 'hair:none', category: 'hair', id: 'none', label: 'No Hair', price: 0 },
  { key: 'hair:spikes', category: 'hair', id: 'spikes', label: 'Messy Spikes', price: 0 },
  { key: 'hair:bob', category: 'hair', id: 'bob', label: 'Classic Bob', price: 0 },
  { key: 'hair:swoop', category: 'hair', id: 'swoop', label: 'Side Swoop', price: 10 },
  { key: 'hair:afro', category: 'hair', id: 'afro', label: 'Curly Afro', price: 12 },
  { key: 'hair:puffs', category: 'hair', id: 'puffs', label: 'Twin Puffs', price: 15 },
];

export const SHIRT_ITEMS: CatalogItem<ShirtStyle>[] = [
  { key: 'shirt:plain', category: 'shirt', id: 'plain', label: 'Classic Tee', price: 0 },
  { key: 'shirt:striped', category: 'shirt', id: 'striped', label: 'Striped Tee', price: 0 },
  { key: 'shirt:hoodie', category: 'shirt', id: 'hoodie', label: 'Cozy Hoodie', price: 10 },
  { key: 'shirt:star', category: 'shirt', id: 'star', label: 'Star Tee', price: 10 },
  { key: 'shirt:flannel', category: 'shirt', id: 'flannel', label: 'Flannel', price: 12 },
  { key: 'shirt:checkered', category: 'shirt', id: 'checkered', label: 'Checkered', price: 12 },
  { key: 'shirt:varsity', category: 'shirt', id: 'varsity', label: 'Varsity Jacket', price: 18 },
  { key: 'shirt:tux', category: 'shirt', id: 'tux', label: 'Tuxedo Suit', price: 25 },
];

export const PANTS_ITEMS: CatalogItem<PantsStyle>[] = [
  { key: 'pants:jeans', category: 'pants', id: 'jeans', label: 'Classic Jeans', price: 0 },
  { key: 'pants:shorts', category: 'pants', id: 'shorts', label: 'Board Shorts', price: 0 },
  { key: 'pants:joggers', category: 'pants', id: 'joggers', label: 'Sport Joggers', price: 10 },
  { key: 'pants:slacks', category: 'pants', id: 'slacks', label: 'Formal Slacks', price: 12 },
  { key: 'pants:camo', category: 'pants', id: 'camo', label: 'Camo Cargo', price: 15 },
];

export const HAT_ITEMS: CatalogItem<HatStyle>[] = [
  { key: 'hat:none', category: 'hat', id: 'none', label: 'None', price: 0 },
  { key: 'hat:cap', category: 'hat', id: 'cap', label: 'Ball Cap', price: 0 },
  { key: 'hat:headphones', category: 'hat', id: 'headphones', label: 'Headphones', price: 0 },
  { key: 'hat:beanie', category: 'hat', id: 'beanie', label: 'Beanie', price: 10 },
  { key: 'hat:bunny', category: 'hat', id: 'bunny', label: 'Bunny Ears', price: 12 },
  { key: 'hat:wizard', category: 'hat', id: 'wizard', label: 'Wizard Hat', price: 15 },
  { key: 'hat:cowboy', category: 'hat', id: 'cowboy', label: 'Cowboy Hat', price: 18 },
  { key: 'hat:tophat', category: 'hat', id: 'tophat', label: 'Top Hat', price: 18 },
  { key: 'hat:viking', category: 'hat', id: 'viking', label: 'Viking Helm', price: 20 },
  { key: 'hat:crown', category: 'hat', id: 'crown', label: 'Gold Crown', price: 25 },
  { key: 'hat:halo', category: 'hat', id: 'halo', label: 'Angel Halo', price: 30 },
  { key: 'hat:astronaut', category: 'hat', id: 'astronaut', label: 'Astro Helmet', price: 40 },
];

export const BACK_ITEMS: CatalogItem<BackAccessoryId>[] = [
  { key: 'back:none', category: 'back', id: 'none', label: 'None', price: 0 },
  { key: 'back:backpack', category: 'back', id: 'backpack', label: 'Backpack', price: 0 },
  { key: 'back:cape', category: 'back', id: 'cape', label: 'Hero Cape', price: 20 },
  { key: 'back:guitar', category: 'back', id: 'guitar', label: 'Rock Guitar', price: 25 },
  { key: 'back:sword', category: 'back', id: 'sword', label: 'Sword Sheath', price: 30 },
  { key: 'back:jetpack', category: 'back', id: 'jetpack', label: 'Jet Pack', price: 35 },
  { key: 'back:wings', category: 'back', id: 'wings', label: 'Angel Wings', price: 45 },
];

export const ALL_CATALOG_ITEMS: CatalogItem[] = [
  ...FACE_ITEMS,
  ...HAIR_ITEMS,
  ...SHIRT_ITEMS,
  ...PANTS_ITEMS,
  ...HAT_ITEMS,
  ...BACK_ITEMS,
];

export const CATALOG_BY_KEY = new Map<string, CatalogItem>(
  ALL_CATALOG_ITEMS.map((item) => [item.key, item]),
);

export const DEFAULT_OWNED_KEYS: string[] = ALL_CATALOG_ITEMS
  .filter((item) => item.price === 0)
  .map((item) => item.key);

export const DEFAULT_AVATAR: AvatarConfig = {
  skinColor: '#fbd3b0',
  shirtColor: '#2563eb',
  pantsColor: '#1e3a8a',
  hairColor: '#451a03',
  face: 'smile',
  hair: 'spikes',
  shirtStyle: 'hoodie',
  pantsStyle: 'jeans',
  hat: 'cap',
  back: 'backpack',
};

const MAX_CLOTHING_DATA_URL_LEN = 16000;
const PNG_DATA_URL_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

export function sanitizeClothingDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  if (raw.length === 0 || raw.length > MAX_CLOTHING_DATA_URL_LEN) return undefined;
  return PNG_DATA_URL_RE.test(raw) ? raw : undefined;
}

export function normalizeAvatar(raw: Partial<AvatarConfig> | undefined): AvatarConfig {
  const safeHex = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
  const pick = <T extends string>(v: unknown, items: CatalogItem<T>[], fallback: T): T =>
    typeof v === 'string' && items.some((i) => i.id === v) ? (v as T) : fallback;

  const customShirtDataUrl = sanitizeClothingDataUrl(raw?.customShirtDataUrl);
  const customPantsDataUrl = sanitizeClothingDataUrl(raw?.customPantsDataUrl);

  return {
    skinColor: safeHex(raw?.skinColor, DEFAULT_AVATAR.skinColor),
    shirtColor: safeHex(raw?.shirtColor, DEFAULT_AVATAR.shirtColor),
    pantsColor: safeHex(raw?.pantsColor, DEFAULT_AVATAR.pantsColor),
    hairColor: safeHex(raw?.hairColor, DEFAULT_AVATAR.hairColor),
    face: pick(raw?.face, FACE_ITEMS, DEFAULT_AVATAR.face),
    hair: pick(raw?.hair, HAIR_ITEMS, DEFAULT_AVATAR.hair),
    shirtStyle: pick(raw?.shirtStyle, SHIRT_ITEMS, DEFAULT_AVATAR.shirtStyle),
    pantsStyle: pick(raw?.pantsStyle, PANTS_ITEMS, DEFAULT_AVATAR.pantsStyle),
    hat: pick(raw?.hat, HAT_ITEMS, DEFAULT_AVATAR.hat),
    back: pick(raw?.back, BACK_ITEMS, DEFAULT_AVATAR.back),
    ...(customShirtDataUrl ? { customShirtDataUrl } : {}),
    ...(customPantsDataUrl ? { customPantsDataUrl } : {}),
  };
}
