export type MapId =
  | 'plaza'
  | 'obby'
  | 'sandbox'
  | 'lava'
  | 'speed'
  | 'pirate'
  | 'space'
  | 'candy'
  | 'arena';

export type GameCategory =
  | 'Hangout'
  | 'Obby'
  | 'Building'
  | 'Survival'
  | 'Racing'
  | 'Adventure'
  | 'Sci-Fi'
  | 'Party';

export type HatStyle =
  | 'none'
  | 'cap'
  | 'crown'
  | 'wizard'
  | 'headphones'
  | 'halo'
  | 'tophat'
  | 'bunny'
  | 'viking'
  | 'cowboy'
  | 'beanie'
  | 'astronaut';

export type FaceStyle =
  | 'smile'
  | 'wink'
  | 'grin'
  | 'cool'
  | 'surprised'
  | 'serious'
  | 'cat'
  | 'starry';

export type HairStyle =
  | 'none'
  | 'spikes'
  | 'afro'
  | 'bob'
  | 'swoop'
  | 'puffs';

export type ShirtStyle =
  | 'plain'
  | 'hoodie'
  | 'striped'
  | 'tux'
  | 'varsity'
  | 'flannel'
  | 'star'
  | 'checkered';

export type PantsStyle =
  | 'jeans'
  | 'shorts'
  | 'joggers'
  | 'slacks'
  | 'camo';

export type BackAccessoryId =
  | 'none'
  | 'backpack'
  | 'jetpack'
  | 'wings'
  | 'cape'
  | 'sword'
  | 'guitar';

export type EmoteId = 'wave' | 'dance' | 'cheer' | 'spin';

export type BlockMaterialId =
  | 'grass'
  | 'brick'
  | 'wood'
  | 'stone'
  | 'gold'
  | 'glass'
  | 'bounce'
  | 'lava'
  | 'blue'
  | 'coral'
  | 'mint'
  | 'purple';

export interface AvatarConfig {
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  face: FaceStyle;
  hair: HairStyle;
  shirtStyle: ShirtStyle;
  pantsStyle: PantsStyle;
  hat: HatStyle;
  back: BackAccessoryId;
  customShirtDataUrl?: string;
  customPantsDataUrl?: string;
}

export interface CustomGameDef {
  id: string;
  name: string;
  tagline: string;
  baseMapId: MapId;
  category: GameCategory;
  roomCode: string;
  accent: string;
  createdAt: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlayerState {
  id: string;
  name: string;
  avatar: AvatarConfig;
  ownedItems: string[];
  position: Vec3;
  yaw: number;
  vy: number;
  moving: boolean;
  grounded: boolean;
  emote: EmoteId | null;
  emoteUntil: number;
  coins: number;
  wins: number;
  checkpoint: number;
  voiceEnabled?: boolean;
}

export interface PlacedBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  material: BlockMaterialId;
  color: string;
  ownerId: string;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface PlatformDef {
  id: string;
  x: number;
  y: number; // center Y
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  texture?: 'grass' | 'studs' | 'wood' | 'brick' | 'stone' | 'sand' | 'lava' | 'checkered' | 'grid' | 'gold' | 'bounce';
  kind?: 'solid' | 'lava' | 'bounce' | 'checkpoint' | 'finish' | 'moving';
  checkpointIndex?: number;
  label?: string;
  // For moving platforms
  moveAxis?: 'x' | 'y' | 'z';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
}

export interface CoinDef {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface TreeDef {
  x: number;
  y: number;
  z: number;
  scale?: number;
  variant?: 'oak' | 'pine';
}

export interface PropDef {
  kind: 'arch' | 'fountain' | 'house' | 'bench' | 'lamp' | 'stall' | 'flower' | 'rock' | 'crown_pedestal' | 'sign_obby' | 'sign_build';
  x: number;
  y: number;
  z: number;
  rotY?: number;
  color?: string;
  scale?: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  tagline: string;
  category: GameCategory;
  defaultRoom: string;
  thumbnail: string;
  maxPlayers: number;
  featured?: boolean;
  accent: string;
  spawn: Vec3;
  waterY: number;
  fallRespawnY: number;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  platforms: PlatformDef[];
  coins: CoinDef[];
  trees: TreeDef[];
  props: PropDef[];
  buildBounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };
}

export const BLOCK_SIZE = 2;

export const BLOCK_PALETTE: { id: BlockMaterialId; label: string; color: string }[] = [
  { id: 'grass', label: 'Grass', color: '#4ade80' },
  { id: 'wood', label: 'Wood', color: '#c68b59' },
  { id: 'brick', label: 'Brick', color: '#d9534f' },
  { id: 'stone', label: 'Stone', color: '#cbd5e1' },
  { id: 'blue', label: 'Sky', color: '#38bdf8' },
  { id: 'coral', label: 'Coral', color: '#fb7185' },
  { id: 'mint', label: 'Mint', color: '#2dd4bf' },
  { id: 'purple', label: 'Grape', color: '#a78bfa' },
  { id: 'gold', label: 'Gold', color: '#facc15' },
  { id: 'glass', label: 'Glass', color: '#bae6fd' },
  { id: 'bounce', label: 'Bounce', color: '#84cc16' },
  { id: 'lava', label: 'Lava', color: '#f97316' },
];

export const SKIN_TONES = ['#fbd3b0', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#fde047'];
export const SHIRT_COLORS = ['#2563eb', '#dc2626', '#16a34a', '#9333ea', '#f59e0b', '#0d9488', '#ec4899', '#1e293b'];
export const PANTS_COLORS = ['#1e3a8a', '#334155', '#15803d', '#4c1d95', '#78350f', '#0f172a', '#be185d'];
export const HAT_STYLES: { id: HatStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'cap', label: 'Cap' },
  { id: 'crown', label: 'Crown' },
  { id: 'wizard', label: 'Wizard' },
  { id: 'headphones', label: 'Phones' },
  { id: 'halo', label: 'Halo' },
  { id: 'tophat', label: 'Top Hat' },
  { id: 'bunny', label: 'Ears' },
];

// Client -> Server messages
export type ClientMessage =
  | {
      type: 'join';
      room: string;
      name: string;
      avatar: AvatarConfig;
      mapId?: MapId;
      ownedItems?: string[];
      startingNBucks?: number;
      authToken?: string;
    }
  | { type: 'player:move'; position: Vec3; yaw: number; vy: number; moving: boolean; grounded: boolean }
  | { type: 'player:emote'; emote: EmoteId }
  | { type: 'player:customize'; name: string; avatar: AvatarConfig }
  | { type: 'shop:buy'; itemKey: string }
  | { type: 'block:place'; x: number; y: number; z: number; material: BlockMaterialId; color: string }
  | { type: 'block:remove'; id: string }
  | { type: 'coin:collect'; coinId: string }
  | { type: 'checkpoint:reach'; index: number }
  | { type: 'obby:finish' }
  | { type: 'chat:send'; text: string }
  | { type: 'room:change_map'; mapId: MapId }
  | { type: 'room:clear_blocks' }
  | { type: 'rtc:state'; enabled: boolean }
  | { type: 'rtc:offer'; targetId: string; sdp: unknown }
  | { type: 'rtc:answer'; targetId: string; sdp: unknown }
  | { type: 'rtc:ice'; targetId: string; candidate: unknown };

// Server -> Client messages
export type ServerMessage =
  | {
      type: 'init';
      selfId: string;
      room: string;
      mapId: MapId;
      players: PlayerState[];
      blocks: PlacedBlock[];
      messages: ChatMessage[];
      collectedCoinIds: string[];
    }
  | { type: 'player:joined'; player: PlayerState }
  | { type: 'player:left'; id: string }
  | {
      type: 'player:moved';
      id: string;
      position: Vec3;
      yaw: number;
      vy: number;
      moving: boolean;
      grounded: boolean;
    }
  | { type: 'player:emoted'; id: string; emote: EmoteId; emoteUntil: number }
  | { type: 'player:updated'; player: PlayerState }
  | { type: 'block:placed'; block: PlacedBlock }
  | { type: 'block:removed'; id: string }
  | { type: 'blocks:cleared' }
  | { type: 'coin:collected'; coinId: string; playerId: string; coins: number }
  | { type: 'coin:respawned'; coinId: string }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'room:map_changed'; mapId: MapId; blocks: PlacedBlock[]; collectedCoinIds: string[]; players: PlayerState[] }
  | { type: 'rtc:state'; id: string; enabled: boolean }
  | { type: 'rtc:offer'; fromId: string; sdp: unknown }
  | { type: 'rtc:answer'; fromId: string; sdp: unknown }
  | { type: 'rtc:ice'; fromId: string; candidate: unknown }
  | { type: 'error'; message: string };
