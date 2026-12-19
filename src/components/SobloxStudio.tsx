import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brush,
  Download,
  Eraser,
  FlipHorizontal2,
  Hammer,
  PaintBucket,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Shirt,
  Trash2,
  X,
} from 'lucide-react';
import type { AvatarConfig, CustomGameDef, GameCategory, MapId } from '../../shared/types.ts';
import { GAME_CATEGORIES, MAP_LIST } from '../../shared/maps.ts';
import { AvatarPreview } from './AvatarPreview.tsx';

interface SobloxStudioProps {
  initialTab?: 'clothing' | 'game';
  avatar: AvatarConfig;
  customGames: CustomGameDef[];
  onSaveAvatarClothing: (next: AvatarConfig) => void;
  onSaveCustomGame: (game: CustomGameDef) => void;
  onDeleteCustomGame: (id: string) => void;
  onLaunchGame: (mapId: MapId, roomCode: string, openBuild?: boolean) => void;
  onClose: () => void;
}

const GRID = 16;
const STUDIO_PALETTE = [
  '#0f172a', '#ffffff', '#ef4444', '#f97316', '#facc15', '#22c55e',
  '#06b6d4', '#2563eb', '#6366f1', '#9333ea', '#ec4899', '#f43f5e',
  '#78350f', '#cbd5e1', '#64748b', '#14532d', '#1e3a8a', '#fda4af',
];

function createSolidGrid(color: string): string[] {
  return Array.from({ length: GRID * GRID }, () => color);
}

function buildPreset(slot: 'shirt' | 'pants', name: string, base: string): string[] {
  const g = createSolidGrid(base);
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && x < GRID && y >= 0 && y < GRID) g[y * GRID + x] = c;
  };
  if (slot === 'shirt') {
    if (name === 'stripes') {
      for (let y = 0; y < GRID; y++) {
        if (y % 4 === 1 || y % 4 === 2) {
          for (let x = 0; x < GRID; x++) set(x, y, '#ffffff');
        }
      }
    } else if (name === 'checkers') {
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          if ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0) set(x, y, '#0f172a');
          else set(x, y, '#ffffff');
        }
      }
    } else if (name === 'heart') {
      const pts = [
        [5, 5], [6, 5], [9, 5], [10, 5],
        [4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6],
        [4, 7], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7], [10, 7], [11, 7],
        [5, 8], [6, 8], [7, 8], [8, 8], [9, 8], [10, 8],
        [6, 9], [7, 9], [8, 9], [9, 9],
        [7, 10], [8, 10],
      ];
      for (const [x, y] of pts) set(x, y, '#f43f5e');
    } else if (name === 'bolt') {
      const pts = [
        [8, 3], [9, 3], [7, 4], [8, 4], [6, 5], [7, 5],
        [5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6],
        [8, 7], [9, 7], [7, 8], [8, 8], [6, 9], [7, 9], [5, 10], [6, 10],
      ];
      for (const [x, y] of pts) set(x, y, '#facc15');
    } else if (name === 'flames') {
      for (let x = 0; x < GRID; x++) {
        const h = (x * 3 + (x % 2) * 2) % 5;
        for (let y = GRID - 1; y >= GRID - 3 - h; y--) {
          set(x, y, y >= GRID - 2 ? '#facc15' : y >= GRID - 4 ? '#f97316' : '#ef4444');
        }
      }
    }
  } else {
    if (name === 'stripes') {
      for (let y = 0; y < GRID; y++) {
        set(1, y, '#ffffff');
        set(2, y, '#ffffff');
        set(GRID - 2, y, '#ffffff');
        set(GRID - 3, y, '#ffffff');
      }
    } else if (name === 'camo') {
      const colors = ['#14532d', '#3f6212', '#78350f', '#15803d'];
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          const v = (Math.floor(x / 2) * 7 + Math.floor(y / 2) * 13) % 7;
          if (v < 4) set(x, y, colors[v]);
        }
      }
    } else if (name === 'ripped') {
      for (let x = 2; x <= 6; x++) set(x, 6, '#e2e8f0');
      for (let x = 9; x <= 13; x++) set(x, 9, '#e2e8f0');
      for (let x = 3; x <= 5; x++) set(x, 10, '#cbd5e1');
    }
  }
  return g;
}

function gridToPngDataUrl(grid: string[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const scale = 64 / GRID;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      ctx.fillStyle = grid[y * GRID + x] || '#2563eb';
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas.toDataURL('image/png');
}

function decodeDataUrlToGrid(dataUrl: string | undefined, fallbackColor: string): Promise<string[]> {
  return new Promise((resolve) => {
    if (!dataUrl) {
      resolve(createSolidGrid(fallbackColor));
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = GRID;
      canvas.height = GRID;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(createSolidGrid(fallbackColor));
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, GRID, GRID);
      const data = ctx.getImageData(0, 0, GRID, GRID).data;
      const out: string[] = [];
      for (let i = 0; i < data.length; i += 4) {
        const hex = (n: number) => n.toString(16).padStart(2, '0');
        out.push(`#${hex(data[i])}${hex(data[i + 1])}${hex(data[i + 2])}`);
      }
      resolve(out);
    };
    img.onerror = () => resolve(createSolidGrid(fallbackColor));
    img.src = dataUrl;
  });
}

function makeRoomCode(name: string): string {
  const prefix = name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'GAME';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let tail = '';
  for (let i = 0; i < 3; i++) tail += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}${tail}`.slice(0, 12);
}

const CREATABLE_CATEGORIES = GAME_CATEGORIES.filter((c) => c !== 'All') as GameCategory[];

export function SobloxStudio({
  initialTab = 'clothing',
  avatar,
  customGames,
  onSaveAvatarClothing,
  onSaveCustomGame,
  onDeleteCustomGame,
  onLaunchGame,
  onClose,
}: SobloxStudioProps) {
  const [tab, setTab] = useState<'clothing' | 'game'>(initialTab);

  // Clothing Editor State
  const [slot, setSlot] = useState<'shirt' | 'pants'>('shirt');
  const [shirtGrid, setShirtGrid] = useState<string[]>(() => createSolidGrid(avatar.shirtColor));
  const [pantsGrid, setPantsGrid] = useState<string[]>(() => createSolidGrid(avatar.pantsColor));
  const [brushColor, setBrushColor] = useState('#facc15');
  const [tool, setTool] = useState<'brush' | 'fill' | 'eraser'>('brush');
  const [mirror, setMirror] = useState(true);
  const paintingRef = useRef(false);

  // Load existing custom clothing into editor grids
  useEffect(() => {
    decodeDataUrlToGrid(avatar.customShirtDataUrl, avatar.shirtColor).then(setShirtGrid);
    decodeDataUrlToGrid(avatar.customPantsDataUrl, avatar.pantsColor).then(setPantsGrid);
    // Only seed when modal mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeGrid = slot === 'shirt' ? shirtGrid : pantsGrid;
  const setActiveGrid = slot === 'shirt' ? setShirtGrid : setPantsGrid;
  const baseColor = slot === 'shirt' ? avatar.shirtColor : avatar.pantsColor;

  const liveShirtUrl = useMemo(() => gridToPngDataUrl(shirtGrid), [shirtGrid]);
  const livePantsUrl = useMemo(() => gridToPngDataUrl(pantsGrid), [pantsGrid]);

  const previewAvatar: AvatarConfig = useMemo(
    () => ({
      ...avatar,
      customShirtDataUrl: slot === 'shirt' ? liveShirtUrl : avatar.customShirtDataUrl,
      customPantsDataUrl: slot === 'pants' ? livePantsUrl : avatar.customPantsDataUrl,
    }),
    [avatar, livePantsUrl, liveShirtUrl, slot],
  );

  const paintCell = (idx: number) => {
    const x = idx % GRID;
    const y = Math.floor(idx / GRID);
    if (tool === 'fill') {
      const target = activeGrid[idx];
      if (target === brushColor) return;
      const next = [...activeGrid];
      const stack: [number, number][] = [[x, y]];
      const visited = new Set<number>();
      while (stack.length > 0) {
        const [cx, cy] = stack.pop()!;
        const ci = cy * GRID + cx;
        if (cx < 0 || cx >= GRID || cy < 0 || cy >= GRID || visited.has(ci)) continue;
        if (next[ci] !== target) continue;
        visited.add(ci);
        next[ci] = brushColor;
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      setActiveGrid(next);
      return;
    }

    const paint = tool === 'eraser' ? baseColor : brushColor;
    setActiveGrid((prev) => {
      const next = [...prev];
      next[idx] = paint;
      if (mirror) {
        const mx = GRID - 1 - x;
        next[y * GRID + mx] = paint;
      }
      return next;
    });
  };

  const handleWearClothing = () => {
    const next: AvatarConfig = {
      ...avatar,
      ...(slot === 'shirt'
        ? { customShirtDataUrl: liveShirtUrl }
        : { customPantsDataUrl: livePantsUrl }),
    };
    onSaveAvatarClothing(next);
  };

  const handleRemoveCustom = () => {
    const next: AvatarConfig = { ...avatar };
    if (slot === 'shirt') {
      delete next.customShirtDataUrl;
      setShirtGrid(createSolidGrid(avatar.shirtColor));
    } else {
      delete next.customPantsDataUrl;
      setPantsGrid(createSolidGrid(avatar.pantsColor));
    }
    onSaveAvatarClothing(next);
  };

  const handleDownloadPng = () => {
    const url = slot === 'shirt' ? liveShirtUrl : livePantsUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = `blox-custom-${slot}.png`;
    a.click();
  };

  // Game Editor State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [gameName, setGameName] = useState('');
  const [gameTagline, setGameTagline] = useState('');
  const [gameCategory, setGameCategory] = useState<GameCategory>('Obby');
  const [baseMapId, setBaseMapId] = useState<MapId>('sandbox');
  const [roomCode, setRoomCode] = useState('MYGAME1');

  const handleCreateOrSaveGame = (launchAfter: boolean) => {
    const cleanedName = gameName.trim() || 'My Blox World';
    const cleanedTagline = gameTagline.trim() || 'Build, jump, and play with friends in my custom world!';
    const cleanedRoom =
      roomCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || makeRoomCode(cleanedName);
    const chosenMap = MAP_LIST.find((m) => m.id === baseMapId) ?? MAP_LIST[0];
    const saved: CustomGameDef = {
      id: editingId ?? `custom_${Date.now()}`,
      name: cleanedName,
      tagline: cleanedTagline,
      baseMapId,
      category: gameCategory,
      roomCode: cleanedRoom,
      accent: chosenMap.accent,
      createdAt: Date.now(),
    };
    onSaveCustomGame(saved);
    if (launchAfter) {
      onLaunchGame(saved.baseMapId, saved.roomCode, true);
      onClose();
    } else {
      setEditingId(null);
      setGameName('');
      setGameTagline('');
      setRoomCode(makeRoomCode('GAME'));
    }
  };

  const loadGameForEdit = (g: CustomGameDef) => {
    setEditingId(g.id);
    setGameName(g.name);
    setGameTagline(g.tagline);
    setGameCategory(g.category);
    setBaseMapId(g.baseMapId);
    setRoomCode(g.roomCode);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5"
      onMouseUp={() => {
        paintingRef.current = false;
      }}
      onClick={onClose}
    >
      <div
        className="flex h-full max-h-[700px] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border-2 border-slate-900/15 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900">
              Blox Studio
            </h2>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setTab('clothing')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  tab === 'clothing' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Shirt className="h-3.5 w-3.5" />
                Clothing Editor
              </button>
              <button
                type="button"
                onClick={() => setTab('game')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  tab === 'game' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Hammer className="h-3.5 w-3.5" />
                Game Editor
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Blox Studio"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        {tab === 'clothing' ? (
          <div className="soblox-scroll grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-[210px_1fr]">
            {/* Left Preview */}
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-sky-200/80 bg-sky-50 p-4">
              <div className="inline-flex w-full rounded-lg border border-sky-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setSlot('shirt')}
                  className={`flex-1 rounded-md py-1 text-xs font-bold transition-colors ${
                    slot === 'shirt' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Shirt
                </button>
                <button
                  type="button"
                  onClick={() => setSlot('pants')}
                  className={`flex-1 rounded-md py-1 text-xs font-bold transition-colors ${
                    slot === 'pants' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Pants
                </button>
              </div>

              <AvatarPreview config={previewAvatar} size={170} />

              <div className="flex w-full flex-col gap-2">
                <button
                  type="button"
                  onClick={handleWearClothing}
                  className="soblox-btn-primary w-full rounded-xl bg-green-600 px-3 py-2 text-xs font-bold text-white hover:bg-green-500"
                >
                  Wear Custom {slot === 'shirt' ? 'Shirt' : 'Pants'}
                </button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleRemoveCustom}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="h-3 w-3" />
                    PNG
                  </button>
                </div>
              </div>
            </div>

            {/* Right Pixel Designer */}
            <div className="flex flex-col gap-4 md:flex-row">
              {/* Interactive 16x16 Pixel Canvas */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className="grid select-none overflow-hidden rounded-xl border-2 border-slate-300 bg-slate-200 shadow-inner"
                  style={{
                    gridTemplateColumns: `repeat(${GRID}, 1fr)`,
                    width: 'min(304px, 78vw)',
                    height: 'min(304px, 78vw)',
                    touchAction: 'none',
                  }}
                  onMouseLeave={() => {
                    paintingRef.current = false;
                  }}
                >
                  {activeGrid.map((col, idx) => (
                    <div
                      key={idx}
                      onMouseDown={() => {
                        paintingRef.current = true;
                        paintCell(idx);
                      }}
                      onMouseEnter={() => {
                        if (paintingRef.current && tool !== 'fill') paintCell(idx);
                      }}
                      style={{ backgroundColor: col }}
                      className="border-[0.5px] border-black/5 cursor-crosshair"
                    />
                  ))}
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  Drag to paint your {slot}. Saves in 3D for friends to see!
                </span>
              </div>

              {/* Tools & Palette */}
              <div className="flex flex-1 flex-col gap-3.5">
                <div>
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">Tools</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTool('brush')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-semibold ${
                        tool === 'brush'
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Brush className="h-3.5 w-3.5" /> Brush
                    </button>
                    <button
                      type="button"
                      onClick={() => setTool('fill')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-semibold ${
                        tool === 'fill'
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <PaintBucket className="h-3.5 w-3.5" /> Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => setTool('eraser')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-semibold ${
                        tool === 'eraser'
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Eraser className="h-3.5 w-3.5" /> Eraser
                    </button>
                    <button
                      type="button"
                      onClick={() => setMirror((m) => !m)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-semibold ${
                        mirror
                          ? 'border-green-600 bg-green-50 text-green-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" /> Mirror
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                      <Palette className="h-3.5 w-3.5" /> Color
                    </span>
                    <input
                      type="color"
                      value={brushColor}
                      onChange={(e) => {
                        setBrushColor(e.target.value);
                        if (tool === 'eraser') setTool('brush');
                      }}
                      className="h-6 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                      title="Pick any color"
                    />
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {STUDIO_PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setBrushColor(c);
                          if (tool === 'eraser') setTool('brush');
                        }}
                        style={{ backgroundColor: c }}
                        className={`h-7 rounded-md border-2 transition-transform ${
                          brushColor === c && tool !== 'eraser'
                            ? 'scale-110 border-slate-900 shadow-sm'
                            : 'border-black/15 hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">Quick Templates</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(slot === 'shirt'
                      ? ['stripes', 'checkers', 'heart', 'bolt', 'flames']
                      : ['stripes', 'camo', 'ripped']
                    ).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setActiveGrid(buildPreset(slot, preset, baseColor))}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                      >
                        {preset}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setActiveGrid(createSolidGrid(brushColor))}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Fill All
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="soblox-scroll grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-[1.15fr_1fr]">
            {/* Create / Edit World Form */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                {editingId ? 'Edit Your Game' : 'Create a New Game'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Pick a base 3D world, name your experience, then jump straight into Build mode to sculpt with blocks and invite friends!
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Game Title</label>
                  <input
                    type="text"
                    maxLength={28}
                    value={gameName}
                    onChange={(e) => setGameName(e.target.value)}
                    placeholder="e.g. Mega Rainbow Obby"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Description</label>
                  <input
                    type="text"
                    maxLength={90}
                    value={gameTagline}
                    onChange={(e) => setGameTagline(e.target.value)}
                    placeholder="What makes your game fun?"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Category</label>
                    <select
                      value={gameCategory}
                      onChange={(e) => setGameCategory(e.target.value as GameCategory)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500"
                    >
                      {CREATABLE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700">Room Code</label>
                      <button
                        type="button"
                        onClick={() => setRoomCode(makeRoomCode(gameName || 'GAME'))}
                        className="text-[11px] font-semibold text-blue-600 hover:underline"
                      >
                        Random
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={12}
                      value={roomCode}
                      onChange={(e) =>
                        setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-bold uppercase text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">Starter 3D Template</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MAP_LIST.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setBaseMapId(m.id)}
                        className={`overflow-hidden rounded-lg border-2 text-left transition-all ${
                          baseMapId === m.id
                            ? 'border-blue-600 ring-2 ring-blue-500/20'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <img
                          src={m.thumbnail}
                          alt={m.name}
                          className="aspect-video w-full object-cover"
                        />
                        <div className="truncate bg-white px-1.5 py-1 text-[10px] font-bold text-slate-800">
                          {m.name}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleCreateOrSaveGame(true)}
                    className="soblox-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-green-500"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Save & Build in 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCreateOrSaveGame(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {editingId ? 'Update' : 'Save Only'}
                  </button>
                </div>
              </div>
            </div>

            {/* Saved Custom Games List */}
            <div className="flex flex-col">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                My Games ({customGames.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Saved worlds show up right in your Blox Games Hub.
              </p>

              <div className="mt-3 flex-1 space-y-2.5">
                {customGames.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    You haven't created any games yet. Fill out the form on the left and press <strong>Save & Build in 3D</strong>!
                  </div>
                ) : (
                  customGames.map((g) => {
                    const tpl = MAP_LIST.find((m) => m.id === g.baseMapId) ?? MAP_LIST[0];
                    return (
                      <div
                        key={g.id}
                        className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm"
                      >
                        <img
                          src={tpl.thumbnail}
                          alt={g.name}
                          className="h-14 w-24 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-extrabold text-slate-900">{g.name}</div>
                          <div className="truncate text-[11px] text-slate-500">
                            {g.category} · {tpl.name} · <span className="font-mono">{g.roomCode}</span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onLaunchGame(g.baseMapId, g.roomCode, true);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-green-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-green-500"
                            >
                              <Play className="h-3 w-3 fill-current" /> Build
                            </button>
                            <button
                              type="button"
                              onClick={() => loadGameForEdit(g)}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCustomGame(g.id)}
                              aria-label={`Delete ${g.name}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
