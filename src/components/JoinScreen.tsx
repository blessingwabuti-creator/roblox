import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Backpack,
  Bell,
  ChevronDown,
  Copy,
  Check,
  Gamepad2,
  Hammer,
  Hexagon,
  Home,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  Play,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Shuffle,
  Sparkles,
  ThumbsUp,
  Trash2,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import type { AvatarConfig, CustomGameDef, MapDefinition, MapId } from '../../shared/types.ts';
import {
  ALL_CATALOG_ITEMS,
  BACK_ITEMS,
  FACE_ITEMS,
  HAIR_COLORS,
  HAIR_ITEMS,
  HAT_ITEMS,
  PANTS_COLORS,
  PANTS_ITEMS,
  SHIRT_COLORS,
  SHIRT_ITEMS,
  SKIN_TONES,
  type CatalogItem,
} from '../../shared/catalog.ts';
import { GAME_CATEGORIES, MAP_LIST } from '../../shared/maps.ts';
import { AvatarPreview } from './AvatarPreview.tsx';
import { AvatarEditor } from './AvatarEditor.tsx';
import { SobloxLogo } from './SobloxLogo.tsx';
import { SobloxStudio } from './SobloxStudio.tsx';
import type { SavedFriend } from '../authApi.ts';

interface LiveRoomPlayer {
  id: string;
  name: string;
  avatar: AvatarConfig;
}

interface ActiveRoom {
  code: string;
  mapId: MapId;
  playerCount: number;
  players?: LiveRoomPlayer[];
}

interface JoinScreenProps {
  initialName: string;
  username: string;
  initialRoom: string;
  initialAvatar: AvatarConfig;
  initialMap: MapId;
  ownedItems: string[];
  nbucks: number;
  customGames: CustomGameDef[];
  savedFriends: SavedFriend[];
  activeRooms: ActiveRoom[];
  onBuyItem: (item: CatalogItem) => boolean;
  onUpdateProfile: (name: string, avatar: AvatarConfig) => void;
  onChangePasscode: (currentPasscode: string, newPasscode: string) => Promise<void>;
  onSaveFriends: (friends: SavedFriend[]) => void;
  onSaveCustomGame: (game: CustomGameDef) => void;
  onDeleteCustomGame: (id: string) => void;
  onSignOut: () => void;
  onJoin: (opts: { name: string; room: string; avatar: AvatarConfig; mapId: MapId; openBuild?: boolean }) => void;
}

type NavSection =
  | 'home'
  | 'profile'
  | 'plus'
  | 'messages'
  | 'friends'
  | 'inventory'
  | 'marketplace'
  | 'charts';

function makeRoomCode(prefix = 'SOB'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = prefix.slice(0, 3).toUpperCase();
  while (out.length < 3) out += 'X';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function JoinScreen({
  initialName,
  username,
  initialRoom,
  initialAvatar,
  ownedItems,
  nbucks,
  customGames,
  savedFriends,
  activeRooms,
  onBuyItem,
  onUpdateProfile,
  onChangePasscode,
  onSaveFriends,
  onSaveCustomGame,
  onDeleteCustomGame,
  onSignOut,
  onJoin,
}: JoinScreenProps) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarConfig>(initialAvatar);
  const [section, setSection] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<'clothing' | 'game' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [curPassInput, setCurPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [passMsg, setPassMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [passBusy, setPassBusy] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [addFriendOpen, setAddFriendOpen] = useState(false);
  const [friendNameInput, setFriendNameInput] = useState('');
  const [friendRoomInput, setFriendRoomInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<(typeof GAME_CATEGORIES)[number]>('All');
  const [marketFilter, setMarketFilter] = useState<'all' | 'face' | 'hair' | 'shirt' | 'pants' | 'hat' | 'back'>('all');
  const [selectedGame, setSelectedGame] = useState<MapDefinition | null>(null);
  const [modalRoom, setModalRoom] = useState(initialRoom);

  useEffect(() => {
    setName(initialName);
  }, [initialName]);

  useEffect(() => {
    setAvatar(initialAvatar);
  }, [initialAvatar]);

  const displayName = name.trim() || 'Player';
  const handleSlug = `@${username || displayName.replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'Player'}`;

  // Real online players currently active in rooms (strictly from /api/rooms)
  const onlinePlayers = useMemo(() => {
    const out: (LiveRoomPlayer & { roomCode: string; mapId: MapId; gameName: string })[] = [];
    for (const r of activeRooms) {
      if (!r.players || r.players.length === 0) continue;
      const mapObj = MAP_LIST.find((m) => m.id === r.mapId) ?? MAP_LIST[0];
      for (const p of r.players) {
        out.push({ ...p, roomCode: r.code, mapId: r.mapId, gameName: mapObj.name });
      }
    }
    return out;
  }, [activeRooms]);

  const totalFriendsCount = onlinePlayers.length + savedFriends.length;

  const playersByGame = useMemo(() => {
    const counts: Partial<Record<MapId, number>> = {};
    for (const r of activeRooms) {
      counts[r.mapId] = (counts[r.mapId] ?? 0) + r.playerCount;
    }
    return counts;
  }, [activeRooms]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MAP_LIST.filter((m) => {
      const catOk = section !== 'charts' || category === 'All' || m.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.tagline.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [category, search, section]);

  const ownedSet = useMemo(() => new Set(ownedItems), [ownedItems]);

  const ownedCatalogItems = useMemo(
    () => ALL_CATALOG_ITEMS.filter((i) => i.price === 0 || ownedSet.has(i.key)),
    [ownedSet],
  );

  const marketItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_CATALOG_ITEMS.filter((i) => {
      if (marketFilter !== 'all' && i.category !== marketFilter) return false;
      if (!q) return true;
      return i.label.toLowerCase().includes(q) || i.category.toLowerCase().includes(q);
    });
  }, [marketFilter, search]);

  const pickOwned = <T extends string>(items: CatalogItem<T>[]): T => {
    const avail = items.filter((i) => i.price === 0 || ownedSet.has(i.key));
    return (avail[Math.floor(Math.random() * avail.length)] ?? items[0]).id;
  };

  const handleRandomize = () => {
    const next: AvatarConfig = {
      skinColor: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
      shirtColor: SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
      pantsColor: PANTS_COLORS[Math.floor(Math.random() * PANTS_COLORS.length)],
      face: pickOwned(FACE_ITEMS),
      hair: pickOwned(HAIR_ITEMS),
      shirtStyle: pickOwned(SHIRT_ITEMS),
      pantsStyle: pickOwned(PANTS_ITEMS),
      hat: pickOwned(HAT_ITEMS),
      back: pickOwned(BACK_ITEMS),
    };
    setAvatar(next);
    onUpdateProfile(name, next);
  };

  const launchGame = (game: MapDefinition, customRoom?: string, openBuild?: boolean) => {
    const cleanedName = name.trim() || `Player${Math.floor(100 + Math.random() * 899)}`;
    const cleanedRoom =
      (customRoom ?? game.defaultRoom).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) ||
      game.defaultRoom;
    onUpdateProfile(cleanedName, avatar);
    onJoin({ name: cleanedName, room: cleanedRoom, avatar, mapId: game.id, openBuild });
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}${window.location.pathname}?room=PLAZA`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendNameInput.trim().slice(0, 18);
    if (!cleaned) return;
    const roomClean = friendRoomInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
    onSaveFriends([
      { id: `fr_${Date.now()}`, name: cleaned, ...(roomClean ? { roomCode: roomClean } : {}) },
      ...savedFriends,
    ]);
    setFriendNameInput('');
    setFriendRoomInput('');
    setAddFriendOpen(false);
  };

  const handleEquipFromCatalog = (item: CatalogItem) => {
    if (!ownedSet.has(item.key) && item.price > 0) {
      const ok = onBuyItem(item);
      if (!ok) return;
    }
    const next: AvatarConfig = { ...avatar };
    if (item.category === 'face') next.face = item.id as AvatarConfig['face'];
    else if (item.category === 'hair') next.hair = item.id as AvatarConfig['hair'];
    else if (item.category === 'shirt') {
      next.shirtStyle = item.id as AvatarConfig['shirtStyle'];
      delete next.customShirtDataUrl;
    } else if (item.category === 'pants') {
      next.pantsStyle = item.id as AvatarConfig['pantsStyle'];
      delete next.customPantsDataUrl;
    } else if (item.category === 'hat') next.hat = item.id as AvatarConfig['hat'];
    else if (item.category === 'back') next.back = item.id as AvatarConfig['back'];
    setAvatar(next);
    onUpdateProfile(name.trim() || name, next);
  };

  const isItemEquipped = (item: CatalogItem): boolean => {
    if (item.category === 'face') return avatar.face === item.id;
    if (item.category === 'hair') return avatar.hair === item.id;
    if (item.category === 'shirt') return !avatar.customShirtDataUrl && avatar.shirtStyle === item.id;
    if (item.category === 'pants') return !avatar.customPantsDataUrl && avatar.pantsStyle === item.id;
    if (item.category === 'hat') return avatar.hat === item.id;
    if (item.category === 'back') return avatar.back === item.id;
    return false;
  };

  const sidebarItems: {
    id: string;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    active?: boolean;
    onClick: () => void;
  }[] = [
    { id: 'home', label: 'Home', icon: <Home className="h-[19px] w-[19px]" />, active: section === 'home', onClick: () => { setSection('home'); setMobileMenuOpen(false); } },
    { id: 'profile', label: 'Profile', icon: <User className="h-[19px] w-[19px]" />, active: section === 'profile', onClick: () => { setSection('profile'); setMobileMenuOpen(false); } },
    { id: 'plus', label: 'Blox Plus', icon: <Hexagon className="h-[19px] w-[19px]" />, active: section === 'plus', onClick: () => { setSection('plus'); setMobileMenuOpen(false); } },
    { id: 'messages', label: 'Messages', icon: <MessageSquare className="h-[19px] w-[19px]" />, badge: onlinePlayers.length > 0 ? onlinePlayers.length : undefined, active: section === 'messages', onClick: () => { setSection('messages'); setMobileMenuOpen(false); } },
    { id: 'friends', label: 'Friends', icon: <Users className="h-[19px] w-[19px]" />, badge: totalFriendsCount > 0 ? totalFriendsCount : undefined, active: section === 'friends', onClick: () => { setSection('friends'); setMobileMenuOpen(false); } },
    { id: 'avatar', label: 'Avatar', icon: <Shirt className="h-[19px] w-[19px]" />, onClick: () => { setEditorOpen(true); setMobileMenuOpen(false); } },
    { id: 'inventory', label: 'Inventory', icon: <Backpack className="h-[19px] w-[19px]" />, active: section === 'inventory', onClick: () => { setSection('inventory'); setMobileMenuOpen(false); } },
    { id: 'create', label: 'Create', icon: <Palette className="h-[19px] w-[19px]" />, onClick: () => { setStudioTab('game'); setMobileMenuOpen(false); } },
    { id: 'marketplace', label: 'Marketplace', icon: <ShoppingBag className="h-[19px] w-[19px]" />, active: section === 'marketplace', onClick: () => { setSection('marketplace'); setMobileMenuOpen(false); } },
    { id: 'charts', label: 'Charts', icon: <Trophy className="h-[19px] w-[19px]" />, active: section === 'charts', onClick: () => { setSection('charts'); setMobileMenuOpen(false); } },
  ];

  const renderGameCard = (game: MapDefinition) => {
    const liveCount = playersByGame[game.id] ?? 0;
    return (
      <article
        key={game.id}
        onClick={() => {
          setSelectedGame(game);
          setModalRoom(game.defaultRoom);
        }}
        className="group cursor-pointer"
      >
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#eef0f2]">
          <img
            src={game.thumbnail}
            alt={game.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
          {liveCount > 0 && (
            <div className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md bg-[#00b06f] px-2 py-0.5 text-[11px] font-bold text-white shadow">
              <Gamepad2 className="h-3.5 w-3.5" />
              <span className="tabular-nums">{liveCount}</span>
            </div>
          )}
        </div>
        <h3 className="mt-2 truncate text-[15px] font-bold text-[#191b1d] group-hover:text-blue-600 transition-colors">
          {game.name}
        </h3>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#606162]">
          <ThumbsUp className="h-3.5 w-3.5" />
          <span>{game.category}</span>
          <span>·</span>
          <span>Up to {game.maxPlayers}</span>
        </div>
      </article>
    );
  };

  return (
    <>
      <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col bg-white text-[#191b1d]">
        {/* Top Navigation Bar (Clean Roblox Home Style) */}
        <header className="shrink-0 border-b border-[#e3e5e8] bg-white">
          <div className="flex h-14 items-center gap-3 px-3 sm:px-5">
            {/* Mobile Sidebar Toggle */}
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="rounded-lg p-1.5 text-[#191b1d] hover:bg-[#f2f4f5] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setSection('home');
                setSearch('');
                setCategory('All');
              }}
              className="inline-flex shrink-0 items-center gap-1.5 text-[#191b1d]"
            >
              <SobloxLogo size={24} className="text-[#191b1d]" />
              <span className="font-display text-xl font-black tracking-tight uppercase">
                Blox
              </span>
            </button>

            {/* Top Nav Links */}
            <nav className="ml-2 hidden items-center gap-1 lg:flex">
              <button
                type="button"
                onClick={() => setSection('charts')}
                className={`rounded-lg px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                  section === 'charts' ? 'bg-[#f2f4f5] text-[#191b1d]' : 'text-[#393b3d] hover:bg-[#f2f4f5]'
                }`}
              >
                Charts
              </button>
              <button
                type="button"
                onClick={() => setSection('marketplace')}
                className={`rounded-lg px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                  section === 'marketplace' ? 'bg-[#f2f4f5] text-[#191b1d]' : 'text-[#393b3d] hover:bg-[#f2f4f5]'
                }`}
              >
                Marketplace
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('game')}
                className="rounded-lg px-3 py-1.5 text-[14px] font-semibold text-[#393b3d] hover:bg-[#f2f4f5] transition-colors"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setSection('plus')}
                className={`rounded-lg px-3 py-1.5 text-[14px] font-semibold transition-colors ${
                  section === 'plus' ? 'bg-[#f2f4f5] text-[#191b1d]' : 'text-[#393b3d] hover:bg-[#f2f4f5]'
                }`}
              >
                NBucks
              </button>
            </nav>

            {/* Search Input */}
            <div className="relative mx-1 max-w-sm flex-1 sm:mx-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#606162]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (section !== 'marketplace' && section !== 'charts') setSection('charts');
                }}
                placeholder="Search"
                className="w-full rounded-lg border border-[#d6d8db] bg-[#f2f4f5] py-1.5 pr-8 pl-9 text-sm text-[#191b1d] outline-none placeholder:text-[#606162] focus:border-[#393b3d] focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-[#606162] hover:text-[#191b1d]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Right Utility Controls */}
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setSection('profile')}
                className="hidden items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-[#f2f4f5] sm:inline-flex"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-[#e6f7ee] ring-1 ring-[#00b06f]/40">
                  <AvatarPreview config={avatar} size={28} />
                </span>
                <span className="max-w-[96px] truncate text-xs font-bold uppercase text-[#191b1d]">
                  {displayName}
                </span>
              </button>

              {/* Notifications Bell */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative rounded-full p-1.5 text-[#191b1d] hover:bg-[#f2f4f5]"
                >
                  <Bell className="h-5 w-5" />
                  {onlinePlayers.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563eb] px-1 text-[10px] font-bold text-white">
                      {onlinePlayers.length}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute top-full right-0 z-30 mt-2 w-72 rounded-xl border border-[#e3e5e8] bg-white p-3 shadow-xl">
                    <div className="mb-2 text-xs font-bold text-[#191b1d]">Activity</div>
                    {onlinePlayers.length === 0 ? (
                      <p className="text-xs text-[#606162]">
                        No active rooms yet. Invite friends or jump into any game!
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {onlinePlayers.slice(0, 5).map((p) => (
                          <button
                            key={`${p.roomCode}-${p.id}`}
                            type="button"
                            onClick={() => {
                              const g = MAP_LIST.find((m) => m.id === p.mapId) ?? MAP_LIST[0];
                              launchGame(g, p.roomCode);
                            }}
                            className="flex w-full items-center justify-between rounded-lg bg-[#f2f4f5] px-2.5 py-2 text-left text-xs hover:bg-[#e8eaed]"
                          >
                            <span className="truncate font-semibold text-[#191b1d]">
                              {p.name} is in {p.gameName}
                            </span>
                            <span className="ml-2 font-mono text-[10px] font-bold text-blue-600">
                              JOIN
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* NBucks Hex Counter */}
              <button
                type="button"
                onClick={() => setSection('plus')}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold text-[#191b1d] hover:bg-[#f2f4f5]"
                title="Your NBucks balance"
              >
                <Hexagon className="h-[19px] w-[19px] text-[#191b1d]" />
                <span className="font-mono tabular-nums">{nbucks}</span>
              </button>

              {/* Settings Gear */}
              <button
                type="button"
                aria-label="Settings"
                onClick={() => setSettingsOpen(true)}
                className="rounded-full p-1.5 text-[#191b1d] hover:bg-[#f2f4f5]"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Body: Left Sidebar + Pure White Main Canvas */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop & Mobile Sidebar */}
          <aside
            className={`soblox-scroll z-20 flex w-[224px] shrink-0 flex-col overflow-y-auto border-r border-[#e3e5e8] bg-white px-2.5 py-3 ${
              mobileMenuOpen
                ? 'fixed inset-y-14 left-0 shadow-2xl md:static md:shadow-none'
                : 'hidden md:flex'
            }`}
          >
            {/* Sidebar Profile Header */}
            <button
              type="button"
              onClick={() => {
                setSection('profile');
                setMobileMenuOpen(false);
              }}
              className="mb-3 flex items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-[#f2f4f5] transition-colors"
            >
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e6f7ee] ring-2 ring-[#00b06f]/40">
                <AvatarPreview config={avatar} size={44} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-extrabold uppercase text-[#191b1d]">
                  {displayName}
                </div>
                <div className="truncate text-[11px] text-[#606162]">{handleSlug}</div>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#606162]" />
            </button>

            {/* Navigation Items */}
            <nav className="flex flex-col gap-0.5">
              {sidebarItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] transition-colors ${
                    item.active
                      ? 'bg-[#f2f4f5] font-bold text-[#191b1d]'
                      : 'font-medium text-[#393b3d] hover:bg-[#f7f8f9]'
                  }`}
                >
                  <span className="shrink-0 text-[#191b1d]">{item.icon}</span>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#2563eb] px-1.5 text-[11px] font-bold text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </aside>

          {/* Main Content Area */}
          <main className="soblox-scroll flex-1 overflow-y-auto bg-white">
            <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8">
              {/* HOME VIEW */}
              {section === 'home' && (
                <div>
                  <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#191b1d]">
                    Home
                  </h1>

                  {/* Friends Row (matches screenshot circular avatars!) */}
                  <section className="mt-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-[19px] font-bold text-[#191b1d]">
                        Friends ({totalFriendsCount})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setSection('friends')}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-[#191b1d] hover:text-blue-600"
                      >
                        See All <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="soblox-scroll flex items-start gap-4 overflow-x-auto pb-2">
                      {/* + Add Friends Circle */}
                      <button
                        type="button"
                        onClick={() => setAddFriendOpen(true)}
                        className="group flex w-[92px] shrink-0 flex-col items-center gap-1.5 text-center"
                      >
                        <span className="flex h-[84px] w-[84px] items-center justify-center rounded-full bg-[#eef0f2] text-[#191b1d] transition-colors group-hover:bg-[#e1e4e8]">
                          <Plus className="h-9 w-9 stroke-[2.2]" />
                        </span>
                        <span className="text-xs font-bold text-[#191b1d]">Add Friends</span>
                      </button>

                      {/* Real Online Players currently in rooms */}
                      {onlinePlayers.map((p) => (
                        <button
                          key={`${p.roomCode}-${p.id}`}
                          type="button"
                          onClick={() => {
                            const g = MAP_LIST.find((m) => m.id === p.mapId) ?? MAP_LIST[0];
                            launchGame(g, p.roomCode);
                          }}
                          className="group flex w-[92px] shrink-0 flex-col items-center gap-1.5 text-center"
                          title={`Join ${p.name} in ${p.gameName}`}
                        >
                          <span className="relative flex h-[84px] w-[84px] items-center justify-center rounded-full bg-[#eef0f2] transition-transform group-hover:scale-105">
                            <span className="overflow-hidden rounded-full">
                              <AvatarPreview config={p.avatar} size={74} />
                            </span>
                            <span className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#00b06f] text-white shadow">
                              <Gamepad2 className="h-4 w-4" />
                            </span>
                          </span>
                          <span className="w-full truncate text-xs font-bold text-[#191b1d]">
                            {p.name}
                          </span>
                          <span className="w-full truncate text-[11px] text-[#606162]">
                            {p.gameName}
                          </span>
                        </button>
                      ))}

                      {/* Saved Friends added by the user */}
                      {savedFriends.map((fr) => (
                        <button
                          key={fr.id}
                          type="button"
                          onClick={() => {
                            if (fr.roomCode) {
                              launchGame(MAP_LIST[0], fr.roomCode);
                            } else {
                              setSection('friends');
                            }
                          }}
                          className="group flex w-[92px] shrink-0 flex-col items-center gap-1.5 text-center"
                        >
                          <span className="flex h-[84px] w-[84px] items-center justify-center rounded-full bg-[#eef0f2] text-2xl font-extrabold text-[#393b3d] transition-colors group-hover:bg-[#e1e4e8]">
                            {fr.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="w-full truncate text-xs font-bold text-[#191b1d]">
                            {fr.name}
                          </span>
                          {fr.roomCode && (
                            <span className="w-full truncate font-mono text-[10px] text-[#606162]">
                              {fr.roomCode}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* Recommended For You (Wide 16:9 Cards like screenshot!) */}
                  <section className="mt-7">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-[19px] font-bold text-[#191b1d]">
                        Recommended For You
                      </h2>
                      <button
                        type="button"
                        onClick={() => setSection('charts')}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-[#191b1d] hover:text-blue-600"
                      >
                        See All <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {MAP_LIST.slice(0, 6).map(renderGameCard)}
                    </div>
                  </section>

                  {/* User's Created Games */}
                  {customGames.length > 0 && (
                    <section className="mt-8">
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-[19px] font-bold text-[#191b1d]">
                          My Created Games
                        </h2>
                        <button
                          type="button"
                          onClick={() => setStudioTab('game')}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <Hammer className="h-4 w-4" /> Open Studio
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {customGames.map((cg) => {
                          const tpl = MAP_LIST.find((m) => m.id === cg.baseMapId) ?? MAP_LIST[0];
                          return (
                            <article key={cg.id} className="group">
                              <div
                                onClick={() => launchGame(tpl, cg.roomCode, false)}
                                className="relative aspect-video w-full cursor-pointer overflow-hidden rounded-xl bg-[#eef0f2]"
                              >
                                <img
                                  src={tpl.thumbnail}
                                  alt={cg.name}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                              </div>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="truncate text-[15px] font-bold text-[#191b1d]">
                                    {cg.name}
                                  </h3>
                                  <p className="truncate text-xs text-[#606162]">
                                    {cg.category} · Room {cg.roomCode}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => launchGame(tpl, cg.roomCode, true)}
                                  className="shrink-0 rounded-lg border border-[#d6d8db] bg-white px-2.5 py-1 text-xs font-bold text-[#191b1d] hover:bg-[#f2f4f5]"
                                >
                                  Build
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* More Games */}
                  <section className="mt-8">
                    <h2 className="mb-3 text-[19px] font-bold text-[#191b1d]">More Games</h2>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {MAP_LIST.slice(6).map(renderGameCard)}
                    </div>
                  </section>
                </div>
              )}

              {/* CHARTS (All Games + Category Filters) */}
              {section === 'charts' && (
                <div>
                  <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#191b1d]">
                    Charts
                  </h1>
                  <div className="mt-4 mb-6 flex flex-wrap gap-2">
                    {GAME_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          category === cat
                            ? 'bg-[#191b1d] text-white'
                            : 'bg-[#f2f4f5] text-[#393b3d] hover:bg-[#e5e7eb]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  {filteredGames.length === 0 ? (
                    <p className="text-sm text-[#606162]">No games matched "{search}".</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredGames.map(renderGameCard)}
                    </div>
                  )}
                </div>
              )}

              {/* MARKETPLACE */}
              {section === 'marketplace' && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#191b1d]">
                      Marketplace
                    </h1>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setStudioTab('clothing')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d8db] bg-white px-3 py-1.5 text-xs font-bold text-[#191b1d] hover:bg-[#f2f4f5]"
                      >
                        <Palette className="h-3.5 w-3.5" /> Paint Clothing
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#191b1d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#393b3d]"
                      >
                        <Shirt className="h-3.5 w-3.5" /> Open Avatar Editor
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 mb-5 flex flex-wrap gap-2">
                    {(['all', 'face', 'hair', 'shirt', 'pants', 'hat', 'back'] as const).map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setMarketFilter(slot)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${
                          marketFilter === slot
                            ? 'bg-[#191b1d] text-white'
                            : 'bg-[#f2f4f5] text-[#393b3d] hover:bg-[#e5e7eb]'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                    {marketItems.map((item) => {
                      const owned = item.price === 0 || ownedSet.has(item.key);
                      const equipped = isItemEquipped(item);
                      const previewCfg: AvatarConfig = {
                        ...avatar,
                        ...(item.category === 'face' ? { face: item.id as AvatarConfig['face'] } : {}),
                        ...(item.category === 'hair' ? { hair: item.id as AvatarConfig['hair'] } : {}),
                        ...(item.category === 'shirt' ? { shirtStyle: item.id as AvatarConfig['shirtStyle'], customShirtDataUrl: undefined } : {}),
                        ...(item.category === 'pants' ? { pantsStyle: item.id as AvatarConfig['pantsStyle'], customPantsDataUrl: undefined } : {}),
                        ...(item.category === 'hat' ? { hat: item.id as AvatarConfig['hat'] } : {}),
                        ...(item.category === 'back' ? { back: item.id as AvatarConfig['back'] } : {}),
                      };
                      return (
                        <div
                          key={item.key}
                          className="flex flex-col rounded-xl border border-[#e3e5e8] bg-white p-3"
                        >
                          <div className="flex aspect-square items-center justify-center rounded-lg bg-[#f2f4f5]">
                            <AvatarPreview config={previewCfg} size={96} />
                          </div>
                          <div className="mt-2 truncate text-sm font-bold text-[#191b1d]">
                            {item.label}
                          </div>
                          <div className="text-[11px] capitalize text-[#606162]">{item.category}</div>
                          <button
                            type="button"
                            onClick={() => handleEquipFromCatalog(item)}
                            disabled={!owned && nbucks < item.price}
                            className={`mt-2.5 w-full rounded-lg py-1.5 text-xs font-bold transition-colors ${
                              equipped
                                ? 'bg-[#e6f7ee] text-[#008754]'
                                : owned
                                  ? 'bg-[#191b1d] text-white hover:bg-[#393b3d]'
                                  : nbucks >= item.price
                                    ? 'bg-[#00b06f] text-white hover:bg-[#009960]'
                                    : 'bg-[#f2f4f5] text-[#9ea0a3] cursor-not-allowed'
                            }`}
                          >
                            {equipped ? 'Equipped' : owned ? 'Equip' : `${item.price} NBucks`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* INVENTORY */}
              {section === 'inventory' && (
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#191b1d]">
                      Inventory ({ownedCatalogItems.length})
                    </h1>
                    <button
                      type="button"
                      onClick={() => setStudioTab('clothing')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#191b1d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#393b3d]"
                    >
                      <Palette className="h-3.5 w-3.5" /> Clothing Editor
                    </button>
                  </div>
                  {(avatar.customShirtDataUrl || avatar.customPantsDataUrl) && (
                    <div className="mt-5">
                      <h2 className="mb-2 text-sm font-bold text-[#191b1d]">My Custom Clothing</h2>
                      <div className="flex flex-wrap gap-3">
                        {avatar.customShirtDataUrl && (
                          <div className="w-32 rounded-xl border border-[#e3e5e8] p-2 text-center">
                            <img
                              src={avatar.customShirtDataUrl}
                              alt="Custom Shirt"
                              className="mx-auto h-20 w-20 rounded-md border border-slate-200"
                              style={{ imageRendering: 'pixelated' }}
                            />
                            <div className="mt-1.5 text-xs font-bold text-[#191b1d]">Custom Shirt</div>
                          </div>
                        )}
                        {avatar.customPantsDataUrl && (
                          <div className="w-32 rounded-xl border border-[#e3e5e8] p-2 text-center">
                            <img
                              src={avatar.customPantsDataUrl}
                              alt="Custom Pants"
                              className="mx-auto h-20 w-20 rounded-md border border-slate-200"
                              style={{ imageRendering: 'pixelated' }}
                            />
                            <div className="mt-1.5 text-xs font-bold text-[#191b1d]">Custom Pants</div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                    {ownedCatalogItems.map((item) => {
                      const equipped = isItemEquipped(item);
                      return (
                        <div
                          key={item.key}
                          className="flex flex-col justify-between rounded-xl border border-[#e3e5e8] bg-white p-3"
                        >
                          <div>
                            <div className="text-sm font-bold text-[#191b1d]">{item.label}</div>
                            <div className="text-[11px] capitalize text-[#606162]">{item.category}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleEquipFromCatalog(item)}
                            className={`mt-3 w-full rounded-lg py-1.5 text-xs font-bold ${
                              equipped
                                ? 'bg-[#e6f7ee] text-[#008754]'
                                : 'bg-[#f2f4f5] text-[#191b1d] hover:bg-[#e5e7eb]'
                            }`}
                          >
                            {equipped ? 'Equipped' : 'Wear'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PROFILE */}
              {section === 'profile' && (
                <div>
                  <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-[#e3e5e8] bg-white p-6">
                    <span className="inline-flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[#e6f7ee] ring-4 ring-[#00b06f]/25">
                      <AvatarPreview config={avatar} size={104} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h1 className="font-display text-3xl font-extrabold text-[#191b1d]">
                        {displayName}
                      </h1>
                      <p className="text-sm text-[#606162]">{handleSlug}</p>
                      <div className="mt-3 flex flex-wrap gap-5 text-sm">
                        <span>
                          <strong className="text-[#191b1d]">{totalFriendsCount}</strong>{' '}
                          <span className="text-[#606162]">Friends</span>
                        </span>
                        <span>
                          <strong className="text-[#191b1d]">{ownedCatalogItems.length}</strong>{' '}
                          <span className="text-[#606162]">Items</span>
                        </span>
                        <span>
                          <strong className="text-[#191b1d]">{nbucks}</strong>{' '}
                          <span className="text-[#606162]">NBucks</span>
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setEditorOpen(true)}
                        className="rounded-lg bg-[#191b1d] px-4 py-2 text-xs font-bold text-white hover:bg-[#393b3d]"
                      >
                        Edit Avatar
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="rounded-lg border border-[#d6d8db] bg-white px-4 py-2 text-xs font-bold text-[#191b1d] hover:bg-[#f2f4f5]"
                      >
                        Account Settings
                      </button>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Log Out
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* FRIENDS */}
              {section === 'friends' && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#191b1d]">
                      Friends ({totalFriendsCount})
                    </h1>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d8db] bg-white px-3 py-1.5 text-xs font-bold text-[#191b1d] hover:bg-[#f2f4f5]"
                      >
                        {copiedInvite ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedInvite ? 'Invite Copied!' : 'Copy Invite Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddFriendOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#191b1d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#393b3d]"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Friend
                      </button>
                    </div>
                  </div>

                  {onlinePlayers.length > 0 && (
                    <section className="mt-6">
                      <h2 className="mb-3 text-base font-bold text-[#191b1d]">Playing Right Now</h2>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {onlinePlayers.map((p) => (
                          <div
                            key={`${p.roomCode}-${p.id}`}
                            className="flex items-center gap-3 rounded-xl border border-[#e3e5e8] p-3"
                          >
                            <span className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[#e6f7ee]">
                              <AvatarPreview config={p.avatar} size={46} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-bold text-[#191b1d]">{p.name}</div>
                              <div className="truncate text-xs text-[#606162]">
                                {p.gameName} · {p.roomCode}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const g = MAP_LIST.find((m) => m.id === p.mapId) ?? MAP_LIST[0];
                                launchGame(g, p.roomCode);
                              }}
                              className="rounded-lg bg-[#00b06f] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#009960]"
                            >
                              Join
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <section className="mt-6">
                    <h2 className="mb-3 text-base font-bold text-[#191b1d]">Saved Friends</h2>
                    {savedFriends.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#d6d8db] bg-[#f8f9fa] p-8 text-center text-sm text-[#606162]">
                        Share your invite link or click <strong>Add Friend</strong> to bookmark your friends here.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {savedFriends.map((fr) => (
                          <div
                            key={fr.id}
                            className="flex items-center gap-3 rounded-xl border border-[#e3e5e8] p-3"
                          >
                            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#eef0f2] text-lg font-extrabold text-[#393b3d]">
                              {fr.name.slice(0, 1).toUpperCase()}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-bold text-[#191b1d]">{fr.name}</div>
                              <div className="truncate font-mono text-xs text-[#606162]">
                                {fr.roomCode ? `Room ${fr.roomCode}` : 'Friend'}
                              </div>
                            </div>
                            {fr.roomCode && (
                              <button
                                type="button"
                                onClick={() => launchGame(MAP_LIST[0], fr.roomCode)}
                                className="rounded-lg bg-[#191b1d] px-2.5 py-1 text-xs font-bold text-white"
                              >
                                Join
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Remove ${fr.name}`}
                              onClick={() => onSaveFriends(savedFriends.filter((x) => x.id !== fr.id))}
                              className="rounded p-1 text-[#606162] hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* MESSAGES */}
              {section === 'messages' && (
                <div>
                  <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#191b1d]">
                    Messages
                  </h1>
                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-[#e3e5e8] bg-[#f8f9fa] p-4">
                      <div className="text-sm font-bold text-[#191b1d]">Welcome to Blox!</div>
                      <p className="mt-1 text-xs text-[#606162]">
                        Use Roblox Chat with emojis inside any game, press M to enable live Voice Chat, or open Create to build your own worlds and clothes.
                      </p>
                    </div>
                    {onlinePlayers.length > 0 && (
                      <div className="rounded-xl border border-[#e3e5e8] p-4">
                        <div className="text-sm font-bold text-[#191b1d]">Active Rooms</div>
                        <div className="mt-2 space-y-2">
                          {activeRooms.filter((r) => r.playerCount > 0).map((r) => {
                            const g = MAP_LIST.find((m) => m.id === r.mapId) ?? MAP_LIST[0];
                            return (
                              <div key={r.code} className="flex items-center justify-between text-xs">
                                <span>
                                  <strong>{g.name}</strong> ({r.code}) — {r.playerCount} online
                                </span>
                                <button
                                  type="button"
                                  onClick={() => launchGame(g, r.code)}
                                  className="font-bold text-blue-600 hover:underline"
                                >
                                  Join now
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SOBLOX PLUS / NBUCKS */}
              {section === 'plus' && (
                <div className="max-w-2xl">
                  <h1 className="font-display text-[30px] font-extrabold tracking-tight text-[#191b1d]">
                    NBucks & Blox Plus
                  </h1>
                  <div className="mt-5 rounded-2xl border border-[#e3e5e8] bg-[#f8f9fa] p-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#00b06f] text-white">
                        <Hexagon className="h-7 w-7" />
                      </span>
                      <div>
                        <div className="text-xs font-semibold uppercase text-[#606162]">Your Balance</div>
                        <div className="font-mono text-3xl font-extrabold text-[#191b1d] tabular-nums">
                          {nbucks} NBucks
                        </div>
                      </div>
                    </div>
                    <p className="mt-4 text-sm text-[#393b3d]">
                      Earn free NBucks while playing any Blox world—grab glowing emerald-and-gold coins (+1 NB) and reach obby summits (+10 NB)! Spend them in the Marketplace on faces, hairstyles, outfits, hats, wings, and jetpacks.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSection('marketplace')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00b06f] px-4 py-2 text-xs font-bold text-white hover:bg-[#009960]"
                      >
                        <Sparkles className="h-4 w-4" /> Browse Marketplace
                      </button>
                      <button
                        type="button"
                        onClick={() => launchGame(MAP_LIST[1])}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#191b1d] px-4 py-2 text-xs font-bold text-white hover:bg-[#393b3d]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" /> Earn in Tower Obby
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Add Friend Modal */}
      {addFriendOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setAddFriendOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#e3e5e8] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#191b1d]">Add Friend</h3>
              <button type="button" onClick={() => setAddFriendOpen(false)} className="text-[#606162]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddFriend} className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#393b3d]">Friend's Name</label>
                <input
                  type="text"
                  maxLength={18}
                  value={friendNameInput}
                  onChange={(e) => setFriendNameInput(e.target.value)}
                  placeholder="Enter display name"
                  className="w-full rounded-lg border border-[#d6d8db] px-3 py-2 text-sm outline-none focus:border-[#191b1d]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#393b3d]">Room Code (optional)</label>
                <input
                  type="text"
                  maxLength={12}
                  value={friendRoomInput}
                  onChange={(e) => setFriendRoomInput(e.target.value.toUpperCase())}
                  placeholder="e.g. PLAZA"
                  className="w-full rounded-lg border border-[#d6d8db] px-3 py-2 font-mono text-sm uppercase outline-none focus:border-[#191b1d]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#191b1d] py-2 text-sm font-bold text-white hover:bg-[#393b3d]"
              >
                Save Friend
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#e3e5e8] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#191b1d]">Account Settings</h3>
              <button type="button" onClick={() => setSettingsOpen(false)} className="text-[#606162]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#f4f6f8] px-3 py-2 text-xs">
                <span className="font-bold text-[#191b1d]">{handleSlug}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#009960]">
                  <ShieldCheck className="h-3.5 w-3.5" /> Passcode Locked
                </span>
              </div>
              <div>
                <label htmlFor="settings-name" className="mb-1 block text-xs font-bold text-[#393b3d]">
                  Display Name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  maxLength={18}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-lg border border-[#d6d8db] px-3 py-2 text-sm font-semibold outline-none focus:border-[#191b1d]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#d6d8db] py-2 text-xs font-bold text-[#191b1d] hover:bg-[#f2f4f5]"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Randomize Look
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProfile(name.trim() || 'Player', avatar);
                    setSettingsOpen(false);
                  }}
                  className="flex-1 rounded-lg bg-[#00b06f] py-2 text-xs font-bold text-white hover:bg-[#009960]"
                >
                  Save Name
                </button>
              </div>

              {/* Change Passcode Section */}
              <div className="space-y-2 border-t border-[#e3e5e8] pt-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#191b1d]">
                  <Lock className="h-3.5 w-3.5 text-[#606162]" /> Change Secret Passcode
                </div>
                <input
                  type="password"
                  value={curPassInput}
                  onChange={(e) => setCurPassInput(e.target.value)}
                  placeholder="Current passcode"
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-[#d6d8db] px-3 py-1.5 text-xs font-semibold outline-none focus:border-[#191b1d]"
                />
                <input
                  type="password"
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  placeholder="New passcode (4+ chars)"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-[#d6d8db] px-3 py-1.5 text-xs font-semibold outline-none focus:border-[#191b1d]"
                />
                {passMsg && (
                  <p
                    className={`text-[11px] font-semibold ${
                      passMsg.kind === 'ok' ? 'text-[#008754]' : 'text-red-600'
                    }`}
                  >
                    {passMsg.text}
                  </p>
                )}
                <button
                  type="button"
                  disabled={passBusy}
                  onClick={async () => {
                    setPassMsg(null);
                    if (newPassInput.length < 4 || newPassInput.length > 32) {
                      setPassMsg({ kind: 'err', text: 'New passcode must be 4 to 32 characters.' });
                      return;
                    }
                    setPassBusy(true);
                    try {
                      await onChangePasscode(curPassInput, newPassInput);
                      setCurPassInput('');
                      setNewPassInput('');
                      setPassMsg({ kind: 'ok', text: 'Passcode updated!' });
                    } catch (err) {
                      setPassMsg({
                        kind: 'err',
                        text: err instanceof Error ? err.message : 'Could not update passcode.',
                      });
                    } finally {
                      setPassBusy(false);
                    }
                  }}
                  className="w-full rounded-lg border border-[#d6d8db] bg-[#f8f9fa] py-1.5 text-xs font-bold text-[#191b1d] hover:bg-[#eef0f2] disabled:opacity-60"
                >
                  {passBusy ? 'Updating...' : 'Update Passcode'}
                </button>
              </div>

              <div className="border-t border-[#e3e5e8] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onSignOut();
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  <LogOut className="h-3.5 w-3.5" /> Log Out of Blox
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Game Detail & Play Modal */}
      {selectedGame && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={() => setSelectedGame(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#e3e5e8] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-video w-full bg-[#eef0f2]">
              <img src={selectedGame.thumbnail} alt={selectedGame.name} className="h-full w-full object-cover" />
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelectedGame(null)}
                className="absolute top-3 right-3 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5">
              <h2 className="font-display text-2xl font-extrabold text-[#191b1d]">{selectedGame.name}</h2>
              <p className="mt-1 text-sm text-[#606162]">{selectedGame.tagline}</p>

              <form
                className="mt-4 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  launchGame(selectedGame, modalRoom);
                }}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#393b3d]">Display Name</label>
                    <input
                      type="text"
                      maxLength={18}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-[#d6d8db] px-3 py-2 text-sm outline-none focus:border-[#191b1d]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-[#393b3d]">Room Code</label>
                      <button
                        type="button"
                        onClick={() => setModalRoom(makeRoomCode(selectedGame.defaultRoom))}
                        className="text-[11px] font-semibold text-blue-600 hover:underline"
                      >
                        New private code
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={12}
                      value={modalRoom}
                      onChange={(e) =>
                        setModalRoom(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                      }
                      className="w-full rounded-lg border border-[#d6d8db] px-3 py-2 font-mono text-sm font-bold uppercase outline-none focus:border-[#191b1d]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00b06f] px-5 py-3 text-sm font-bold text-white hover:bg-[#009960]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Play {selectedGame.name}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Avatar Editor & NBucks Shop */}
      {editorOpen && (
        <AvatarEditor
          name={name}
          avatar={avatar}
          ownedItems={ownedItems}
          nbucks={nbucks}
          onBuyItem={onBuyItem}
          onSave={(nextName, nextAvatar) => {
            setName(nextName);
            setAvatar(nextAvatar);
            onUpdateProfile(nextName, nextAvatar);
            setEditorOpen(false);
          }}
          onClose={() => setEditorOpen(false)}
        />
      )}

      {/* Soblox Studio (Clothing & Game Editor) */}
      {studioTab && (
        <SobloxStudio
          initialTab={studioTab}
          avatar={avatar}
          customGames={customGames}
          onSaveAvatarClothing={(nextAvatar) => {
            setAvatar(nextAvatar);
            onUpdateProfile(name.trim() || name, nextAvatar);
          }}
          onSaveCustomGame={onSaveCustomGame}
          onDeleteCustomGame={onDeleteCustomGame}
          onLaunchGame={(mapId, roomCode, openBuild) => {
            const target = MAP_LIST.find((m) => m.id === mapId) ?? MAP_LIST[0];
            launchGame(target, roomCode, openBuild);
          }}
          onClose={() => setStudioTab(null)}
        />
      )}
    </>
  );
}
