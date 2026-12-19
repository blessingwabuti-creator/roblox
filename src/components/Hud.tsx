import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eraser,
  Hammer,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Palette,
  RotateCcw,
  Send,
  Shirt,
  Smile,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AvatarConfig,
  BlockMaterialId,
  ChatMessage,
  CustomGameDef,
  EmoteId,
  MapId,
  PlayerState,
} from '../../shared/types.ts';
import { BLOCK_PALETTE } from '../../shared/types.ts';
import type { CatalogItem } from '../../shared/catalog.ts';
import { MAP_LIST } from '../../shared/maps.ts';
import { AvatarEditor } from './AvatarEditor.tsx';
import { SobloxLogo } from './SobloxLogo.tsx';
import { SobloxStudio } from './SobloxStudio.tsx';
import type { ConnectionStatus } from '../game/net.ts';

interface HudProps {
  room: string;
  mapId: MapId;
  selfId: string | null;
  selfName: string;
  selfAvatar: AvatarConfig;
  ownedItems: string[];
  nbucks: number;
  customGames: CustomGameDef[];
  players: PlayerState[];
  messages: ChatMessage[];
  status: ConnectionStatus;
  buildMode: boolean;
  eraseMode: boolean;
  selectedMaterial: BlockMaterialId;
  muted: boolean;
  voiceEnabled: boolean;
  speakingIds: Set<string>;
  toast: string | null;
  onToggleBuild: () => void;
  onToggleErase: () => void;
  onSelectMaterial: (id: BlockMaterialId, color: string) => void;
  onClearBlocks: () => void;
  onEmote: (emote: EmoteId) => void;
  onSendChat: (text: string) => void;
  onChatFocusChange: (focused: boolean) => void;
  onChangeMap: (mapId: MapId) => void;
  onReset: () => void;
  onToggleMute: () => void;
  onToggleVoice: () => void;
  onBuyItem: (item: CatalogItem) => boolean;
  onSaveAvatar: (name: string, avatar: AvatarConfig) => void;
  onSaveCustomGame: (game: CustomGameDef) => void;
  onDeleteCustomGame: (id: string) => void;
  onLaunchGame: (mapId: MapId, roomCode: string, openBuild?: boolean) => void;
  onLeave: () => void;
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  nameplateLayerRef: React.RefObject<HTMLDivElement | null>;
}

const EMOTES: { id: EmoteId; label: string }[] = [
  { id: 'wave', label: 'Wave' },
  { id: 'dance', label: 'Dance' },
  { id: 'cheer', label: 'Cheer' },
  { id: 'spin', label: 'Spin' },
];

const CHAT_NAME_COLORS = [
  '#2563eb', '#dc2626', '#16a34a', '#9333ea', '#ea580c', '#0891b2', '#db2777', '#4f46e5',
];

function getPlayerNameColor(playerId: string): string {
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) | 0;
  }
  return CHAT_NAME_COLORS[Math.abs(hash) % CHAT_NAME_COLORS.length];
}

const EMOJI_TABS: { label: string; emojis: string[] }[] = [
  {
    label: 'Faces',
    emojis: [
      '😀', '😂', '🤣', '😍', '😎', '🥳', '🤩', '😭',
      '😮', '😡', '🤔', '😴', '😜', '😇', '😱', '🤯',
      '🥺', '😤', '🙃', '😬', '🤗', '😏', '😌', '🫠',
    ],
  },
  {
    label: 'Hype',
    emojis: [
      '🔥', '👑', '🏆', '💎', '⭐', '✨', '🎉', '🚀',
      '⚡', '💥', '🎮', '🎯', '🏁', '💯', '💀', '🌈',
      '❤️', '💙', '💚', '💛', '💜', '🧡', '🪙', '🎵',
    ],
  },
  {
    label: 'Hands',
    emojis: [
      '👍', '👎', '👋', '👏', '🙌', '🤝', '✌️', '🤞',
      '💪', '🫶', '🫡', '🤙', '🙏', '👀', '💬', '🎤',
      '🧱', '🔨', '🏃', '🦘', '🏝️', '🌋', '🍭', '🛸',
    ],
  },
];

const QUICK_EMOJIS = ['😂', '🔥', '👑', '👍', '❤️', '😎', '🎉'];

const EMOJI_SHORTCODES: Record<string, string> = {
  ':fire:': '🔥',
  ':crown:': '👑',
  ':smile:': '😀',
  ':lol:': '😂',
  ':heart:': '❤️',
  ':gg:': '🏆',
  ':star:': '⭐',
  ':cool:': '😎',
  ':skull:': '💀',
  ':wave:': '👋',
  ':rocket:': '🚀',
  ':clap:': '👏',
  ':party:': '🥳',
  ':ok:': '👍',
};

function expandEmojiShortcodes(text: string): string {
  return text.replace(/:[a-z]+:/gi, (m) => EMOJI_SHORTCODES[m.toLowerCase()] ?? m);
}

export function Hud({
  room,
  mapId,
  selfId,
  selfName,
  selfAvatar,
  ownedItems,
  nbucks,
  customGames,
  players,
  messages,
  status,
  buildMode,
  eraseMode,
  selectedMaterial,
  muted,
  voiceEnabled,
  speakingIds,
  toast,
  onToggleBuild,
  onToggleErase,
  onSelectMaterial,
  onClearBlocks,
  onEmote,
  onSendChat,
  onChatFocusChange,
  onChangeMap,
  onReset,
  onToggleMute,
  onToggleVoice,
  onBuyItem,
  onSaveAvatar,
  onSaveCustomGame,
  onDeleteCustomGame,
  onLaunchGame,
  onLeave,
  onJoystick,
  onJump,
  nameplateLayerRef,
}: HudProps) {
  const [copied, setCopied] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState<'clothing' | 'game' | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState(0);
  const [chatText, setChatText] = useState('');
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, chatOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyB') {
        onToggleBuild();
      } else if (e.code === 'KeyH') {
        setDockOpen((d) => !d);
      } else if (e.code === 'KeyM') {
        onToggleVoice();
      } else if (e.key === 'Enter' || e.key === '/') {
        e.preventDefault();
        setChatOpen(true);
        setTimeout(() => chatInputRef.current?.focus(), 0);
      } else if (e.key === '1') onEmote('wave');
      else if (e.key === '2') onEmote('dance');
      else if (e.key === '3') onEmote('cheer');
      else if (e.key === '4') onEmote('spin');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onToggleBuild, onEmote, onToggleVoice]);

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(room)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expanded = expandEmojiShortcodes(chatText.trim());
    if (!expanded) {
      setEmojiOpen(false);
      chatInputRef.current?.blur();
      return;
    }
    onSendChat(expanded);
    setChatText('');
    setEmojiOpen(false);
    chatInputRef.current?.blur();
  };

  const insertEmoji = (emoji: string) => {
    setChatText((prev) => (prev + emoji).slice(0, 140));
    chatInputRef.current?.focus();
  };

  const selfPlayer = players.find((p) => p.id === selfId);
  const sortedPlayers = [...players].sort((a, b) => b.wins - a.wins || b.coins - a.coins);
  const currentMapObj = MAP_LIST.find((m) => m.id === mapId) ?? MAP_LIST[0];

  // Mobile touch joystick state
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyTouchId = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  const handleJoyStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    joyTouchId.current = t.identifier;
    updateJoy(t.clientX, t.clientY);
  };
  const handleJoyMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joyTouchId.current) {
        updateJoy(e.touches[i].clientX, e.touches[i].clientY);
        break;
      }
    }
  };
  const handleJoyEnd = () => {
    joyTouchId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };
  const updateJoy = (cx: number, cy: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = rect.left + rect.width / 2;
    const ry = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = cx - rx;
    let dy = cy - ry;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  return (
    <>
      {/* Overhead DOM nameplates & speech bubbles container (mutated directly by engine via ref) */}
      <div
        ref={nameplateLayerRef}
        className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
        aria-hidden="true"
      />

      {/* Top-Left Minimal Room Bar */}
      <div className="pointer-events-auto fixed top-3 left-3 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-slate-900/12 bg-[#ffffff]/95 px-2.5 py-1.5 shadow-md">
        <button
          type="button"
          onClick={onLeave}
          className="group inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-slate-900 hover:bg-slate-100 hover:text-red-600 transition-colors whitespace-nowrap"
          title="Leave game and browse Blox games"
        >
          <SobloxLogo size={22} className="shrink-0 text-slate-900 group-hover:text-red-600 transition-colors" />
          <span className="font-display text-base font-extrabold tracking-tight">Blox</span>
          <LogOut className="h-3.5 w-3.5 text-slate-400 group-hover:text-red-500 transition-colors" />
        </button>

        <span className="text-slate-300" aria-hidden="true">|</span>

        {/* Map Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMapMenuOpen((o) => !o)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            {currentMapObj.name}
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          {mapMenuOpen && (
            <div className="soblox-scroll absolute top-full left-0 mt-1.5 max-h-72 w-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
              {MAP_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onChangeMap(m.id);
                    setMapMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                    m.id === mapId ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{m.name}</span>
                  {m.id === mapId && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="text-slate-300" aria-hidden="true">·</span>

        {/* Room Code & Copy Invite */}
        <button
          type="button"
          onClick={handleCopyInvite}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition-colors"
          title="Copy invite link to play with friends"
        >
          <span>{room}</span>
          {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5 text-slate-500" />}
        </button>

        {/* Quick Voice Chat Mic Button */}
        <button
          type="button"
          onClick={onToggleVoice}
          title={voiceEnabled ? 'Mute voice chat (M)' : 'Enable voice chat (M)'}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
            voiceEnabled
              ? 'bg-green-600 text-white hover:bg-green-500'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {voiceEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{voiceEnabled ? 'Mic On' : 'Voice'}</span>
        </button>

        {copied && (
          <span className="text-xs font-semibold text-green-700 whitespace-nowrap">Link copied</span>
        )}

        {status !== 'connected' && (
          <span className="text-xs font-medium text-amber-700 whitespace-nowrap">
            {status === 'reconnecting' ? 'Reconnecting...' : 'Connecting...'}
          </span>
        )}
      </div>

      {/* Mobile NBucks & Chat toggle */}
      <div className="pointer-events-auto fixed top-3 right-3 z-20 flex items-center gap-1.5 sm:hidden">
        <button
          type="button"
          onClick={() => setChatOpen((o) => !o)}
          aria-label="Toggle chat"
          className="rounded-xl border border-slate-900/12 bg-[#ffffff]/94 p-2 text-slate-800 shadow-md"
        >
          <MessageSquare className="h-4 w-4" />
        </button>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/12 bg-[#ffffff]/94 px-2.5 py-2 text-xs font-bold text-slate-900 shadow-md">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-green-600 text-[10px] font-extrabold text-yellow-200 ring-1 ring-yellow-400">
            N
          </span>
          <span className="font-mono tabular-nums">{selfPlayer?.coins ?? 0}</span>
        </div>
      </div>

      {/* Top-Right Compact Players & NBucks List */}
      <div className="pointer-events-auto fixed top-3 right-3 z-20 hidden w-60 rounded-xl border border-slate-900/12 bg-[#ffffff]/94 shadow-md sm:block">
        <button
          type="button"
          onClick={() => setPlayersOpen((o) => !o)}
          className="flex w-full items-center justify-between px-3 py-2 text-xs font-bold text-slate-800"
        >
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-600" />
            Players ({players.length})
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-green-800">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-green-600 text-[10px] font-extrabold text-yellow-200 ring-1 ring-yellow-400">
              N
            </span>
            <span>{selfPlayer?.coins ?? 0} NBucks</span>
            {playersOpen ? <ChevronUp className="h-3.5 w-3.5 text-slate-400" /> : <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
          </span>
        </button>

        {playersOpen && (
          <div className="soblox-scroll max-h-48 overflow-y-auto border-t border-slate-100 px-2 py-1.5">
            {sortedPlayers.map((p) => {
              const isSpeaking = speakingIds.has(p.id);
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-md px-2 py-1 text-xs ${
                    p.id === selfId ? 'bg-blue-50 font-semibold text-blue-900' : 'text-slate-700'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5 pr-2">
                    {p.voiceEnabled && (
                      <Mic
                        className={`h-3 w-3 shrink-0 ${
                          isSpeaking ? 'text-green-600' : 'text-slate-400'
                        }`}
                      />
                    )}
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-green-700">
                    {p.wins > 0 ? `${p.wins}W · ` : ''}
                    {p.coins} NB
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Center Subtle Toast */}
      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-slate-900/12 bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Roblox-Style Chat with Emoji Picker (Bottom-Left) */}
      <div className="pointer-events-auto fixed bottom-3 left-3 z-20 w-[calc(100vw-24px)] max-w-[300px]">
        {!chatOpen ? (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="hidden items-center gap-1.5 rounded-xl border border-slate-900/12 bg-[#ffffff]/94 px-3 py-2 text-xs font-semibold text-slate-800 shadow-md hover:bg-slate-50 sm:inline-flex"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
        ) : (
          <div className="relative flex flex-col rounded-xl border border-slate-900/15 bg-[#ffffff]/93 shadow-lg">
            {/* Chat Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-3 py-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <MessageSquare className="h-3.5 w-3.5 text-blue-600" />
                Roblox Chat
              </span>
              <button
                type="button"
                aria-label="Collapse chat"
                onClick={() => {
                  setEmojiOpen(false);
                  setChatOpen(false);
                }}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Messages */}
            <div className="soblox-scroll max-h-40 min-h-[84px] overflow-y-auto px-3 py-2 text-xs leading-relaxed">
              {messages.map((m) => (
                <div key={m.id} className={m.system ? 'text-slate-500 italic' : 'text-slate-900 break-words'}>
                  {!m.system && (
                    <span
                      className="mr-1 font-extrabold"
                      style={{ color: getPlayerNameColor(m.playerId) }}
                    >
                      [{m.playerName}]:
                    </span>
                  )}
                  <span>{m.text}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Emoji Picker Popover */}
            {emojiOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-full rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="mb-1.5 flex gap-1 border-b border-slate-100 pb-1.5">
                  {EMOJI_TABS.map((t, i) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => setEmojiTab(i)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors ${
                        emojiTab === i ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-8 gap-0.5">
                  {EMOJI_TABS[emojiTab].emojis.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => insertEmoji(em)}
                      className="flex h-8 w-full items-center justify-center rounded-md text-lg hover:bg-slate-100 transition-transform hover:scale-110"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Emoji Reaction Bar */}
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-2 py-1">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onSendChat(em)}
                  title={`Send ${em}`}
                  className="rounded px-1 py-0.5 text-sm hover:bg-white hover:shadow-sm transition-transform hover:scale-110"
                >
                  {em}
                </button>
              ))}
            </div>

            {/* Chat Input */}
            <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5 border-t border-slate-100 p-2">
              <button
                type="button"
                aria-label="Open emoji picker"
                onClick={() => setEmojiOpen((o) => !o)}
                className={`rounded-lg p-1.5 transition-colors ${
                  emojiOpen ? 'bg-amber-100 text-amber-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <Smile className="h-4 w-4" />
              </button>
              <input
                ref={chatInputRef}
                type="text"
                maxLength={140}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                onFocus={() => onChatFocusChange(true)}
                onBlur={() => onChatFocusChange(false)}
                placeholder="Chat or :fire: (Enter)"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="rounded-lg bg-slate-900 p-1.5 text-white hover:bg-slate-800 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Bottom-Center Collapsible Unified Action Dock */}
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 max-w-[95vw]">
        <button
          type="button"
          onClick={() => setDockOpen((o) => !o)}
          className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-slate-900/12 bg-[#ffffff]/94 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 shadow-sm hover:text-slate-900"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-2xl border border-slate-900/12 bg-[#ffffff]/95 p-2 shadow-lg">
            {/* Build palette sub-row when Build mode is active */}
            {buildMode && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 border-b border-slate-100 pb-2">
                {BLOCK_PALETTE.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    title={b.label}
                    onClick={() => onSelectMaterial(b.id, b.color)}
                    style={{ backgroundColor: b.color }}
                    className={`h-7 w-7 rounded-md border-2 transition-transform ${
                      !eraseMode && selectedMaterial === b.id ? 'scale-110 border-slate-900 shadow-sm' : 'border-black/15 hover:scale-105'
                    }`}
                  />
                ))}
                <button
                  type="button"
                  onClick={onToggleErase}
                  title="Erase block (or right-click)"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                    eraseMode ? 'border-red-500 bg-red-50 text-red-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Erase
                </button>
                <button
                  type="button"
                  onClick={onClearBlocks}
                  title="Clear all blocks in room"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            )}

            {/* Main action row */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleBuild}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  buildMode ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                <Hammer className="h-3.5 w-3.5" />
                {buildMode ? 'Building' : 'Build'}
              </button>

              <span className="h-5 w-px bg-slate-200" aria-hidden="true" />

              {EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => onEmote(em.id)}
                  className="whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
                >
                  {em.label}
                </button>
              ))}

              <span className="h-5 w-px bg-slate-200" aria-hidden="true" />

              <button
                type="button"
                title="Customize Avatar"
                onClick={() => setAvatarOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Shirt className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Avatar</span>
              </button>

              <button
                type="button"
                title="Open Blox Studio (Clothing & Game Editor)"
                onClick={() => setStudioOpen('clothing')}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Palette className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Studio</span>
              </button>

              <button
                type="button"
                title="Respawn at Checkpoint"
                onClick={onReset}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                title={muted ? 'Unmute Sound' : 'Mute Sound'}
                onClick={onToggleMute}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Controls hint (bottom-right desktop) */}
      <div className="pointer-events-none fixed right-3 bottom-3 z-10 hidden text-right text-[11px] font-medium text-slate-900/70 lg:block">
        <span className="rounded-md bg-white/75 px-2 py-1 shadow-sm">
          WASD move · Space jump · M mic · B build · Enter chat
        </span>
      </div>

      {/* Touch / Mobile Virtual Controls */}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 flex items-end justify-between px-4 sm:hidden">
        <div
          ref={joyBaseRef}
          onTouchStart={handleJoyStart}
          onTouchMove={handleJoyMove}
          onTouchEnd={handleJoyEnd}
          onTouchCancel={handleJoyEnd}
          className="pointer-events-auto relative h-24 w-24 rounded-full border-2 border-white/60 bg-slate-900/25"
        >
          <div
            className="absolute top-1/2 left-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85 shadow"
            style={{ transform: `translate(calc(-50% + ${joyKnob.x}px), calc(-50% + ${joyKnob.y}px))` }}
          />
        </div>
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            onJump();
          }}
          className="pointer-events-auto h-16 w-16 rounded-full border-2 border-white/70 bg-green-600/90 text-xs font-bold text-white shadow-lg"
        >
          Jump
        </button>
      </div>

      {/* Full Roblox-style Avatar Editor & NBucks Shop */}
      {avatarOpen && (
        <AvatarEditor
          name={selfName}
          avatar={selfAvatar}
          ownedItems={ownedItems}
          nbucks={nbucks}
          onBuyItem={onBuyItem}
          onSave={(nextName, nextAvatar) => {
            onSaveAvatar(nextName, nextAvatar);
            setAvatarOpen(false);
          }}
          onClose={() => setAvatarOpen(false)}
        />
      )}

      {/* Soblox Studio: Clothing Editor & Game Editor */}
      {studioOpen && (
        <SobloxStudio
          initialTab={studioOpen}
          avatar={selfAvatar}
          customGames={customGames}
          onSaveAvatarClothing={(nextAvatar) => {
            onSaveAvatar(selfName, nextAvatar);
          }}
          onSaveCustomGame={onSaveCustomGame}
          onDeleteCustomGame={onDeleteCustomGame}
          onLaunchGame={onLaunchGame}
          onClose={() => setStudioOpen(null)}
        />
      )}
    </>
  );
}
