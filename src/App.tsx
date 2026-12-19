import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type {
  AvatarConfig,
  BlockMaterialId,
  ChatMessage,
  CustomGameDef,
  EmoteId,
  MapId,
  PlayerState,
  ServerMessage,
} from '../shared/types.ts';
import { BLOCK_PALETTE } from '../shared/types.ts';
import {
  DEFAULT_AVATAR,
  DEFAULT_OWNED_KEYS,
  STARTER_NBUCKS,
  type CatalogItem,
} from '../shared/catalog.ts';
import {
  buyBloxItem,
  changeBloxPasscode,
  deleteBloxCustomGame,
  loginBloxAccount,
  logoutBloxAccount,
  registerBloxAccount,
  saveBloxCustomGame,
  updateBloxProfile,
  type BloxAccount,
  type SavedFriend,
} from './authApi.ts';
import { SobloxEngine, type NameplateProjection } from './game/engine.ts';
import { SobloxNetClient, type ConnectionStatus } from './game/net.ts';
import { VoiceChatManager } from './game/voice.ts';
import { sfx } from './game/sound.ts';
import { AuthGate } from './components/AuthGate.tsx';
import { JoinScreen } from './components/JoinScreen.tsx';
import { Hud } from './components/Hud.tsx';

function getInitialRoomFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const r = params.get('room');
    if (r) return r.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'PLAZA';
  } catch {
    // ignore
  }
  return 'PLAZA';
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Blox ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#f4f6f8] p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-[#e3e5e8] bg-white p-6 shadow-xl">
            <h2 className="font-display text-2xl font-extrabold text-[#191b1d]">
              Oops, Blox hit a bump
            </h2>
            <p className="mt-2 text-sm text-[#606162]">
              Please reload the page to jump back into Blox.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 w-full rounded-xl bg-[#191b1d] py-2.5 text-sm font-bold text-white hover:bg-[#393b3d]"
            >
              Reload Blox
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function BloxApp() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const nameplateLayerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SobloxEngine | null>(null);
  const netRef = useRef<SobloxNetClient | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const plateElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const selfIdRef = useRef<string | null>(null);
  const voiceRef = useRef<VoiceChatManager | null>(null);
  const playersRef = useRef<PlayerState[]>([]);
  // Session token held strictly in memory (never saved to localStorage or sessionStorage)
  const authTokenRef = useRef<string | null>(null);

  const initialRoom = useRef(getInitialRoomFromUrl());

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [account, setAccount] = useState<BloxAccount | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [joined, setJoined] = useState(false);
  const [room, setRoom] = useState(initialRoom.current);
  const [mapId, setMapId] = useState<MapId>('plaza');
  const [selfId, setSelfId] = useState<string | null>(null);
  const [selfName, setSelfName] = useState('');
  const [username, setUsername] = useState('');
  const [selfAvatar, setSelfAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [ownedItems, setOwnedItems] = useState<string[]>([...DEFAULT_OWNED_KEYS]);
  const [nbucks, setNbucks] = useState<number>(STARTER_NBUCKS);
  const [savedFriends, setSavedFriends] = useState<SavedFriend[]>([]);
  const [customGames, setCustomGames] = useState<CustomGameDef[]>([]);
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [activeRooms, setActiveRooms] = useState<
    {
      code: string;
      mapId: MapId;
      playerCount: number;
      players?: { id: string; name: string; avatar: AvatarConfig }[];
    }[]
  >([]);
  const [toast, setToast] = useState<string | null>(null);
  const [webglLost, setWebglLost] = useState(false);

  // Build, voice & audio UI state
  const [buildMode, setBuildMode] = useState(false);
  const [eraseMode, setEraseMode] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<BlockMaterialId>('brick');
  const [selectedColor, setSelectedColor] = useState(BLOCK_PALETTE[2].color);
  const [muted, setMuted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(() => new Set());

  const profileRef = useRef({
    name: selfName,
    avatar: selfAvatar,
    ownedItems,
    nbucks,
  });
  useEffect(() => {
    profileRef.current = { name: selfName, avatar: selfAvatar, ownedItems, nbucks };
  }, [selfName, selfAvatar, ownedItems, nbucks]);

  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  useEffect(() => {
    selfIdRef.current = selfId;
    voiceRef.current?.setSelfId(selfId);
  }, [selfId]);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const applyAccountSnapshot = useCallback((next: BloxAccount) => {
    setAccount(next);
    setSelfName(next.displayName);
    setUsername(next.username);
    setSelfAvatar(next.avatar);
    setOwnedItems(next.ownedItems);
    setNbucks(next.nbucks);
    setSavedFriends(next.savedFriends);
    setCustomGames(next.customGames);
    engineRef.current?.setSelfAvatar(next.displayName, next.avatar);
  }, []);

  // Direct DOM manipulation for buttery 60fps overhead nameplates & chat bubbles
  const updateNameplatesDom = useCallback((items: NameplateProjection[]) => {
    const layer = nameplateLayerRef.current;
    if (!layer) return;
    const active = new Set<string>();
    const map = plateElementsRef.current;

    for (const item of items) {
      active.add(item.id);
      let el = map.get(item.id);
      if (!el) {
        el = document.createElement('div');
        el.style.position = 'absolute';
        el.style.transform = 'translate(-50%, -100%)';
        el.style.willChange = 'transform';
        el.className = 'flex flex-col items-center gap-1 select-none';

        const bubble = document.createElement('div');
        bubble.dataset.role = 'bubble';
        bubble.className =
          'hidden max-w-[190px] rounded-xl border border-slate-900/15 bg-white px-2.5 py-1 text-center text-[11px] font-medium text-slate-900 shadow-md break-words';

        const label = document.createElement('div');
        label.dataset.role = 'label';
        label.className = 'rounded-md px-1.5 py-0.5 text-[11px] font-bold shadow-sm whitespace-nowrap';

        el.appendChild(bubble);
        el.appendChild(label);
        layer.appendChild(el);
        map.set(item.id, el);
      }

      if (!item.visible) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'flex';
      el.style.left = `${item.x}px`;
      el.style.top = `${item.y}px`;

      const labelEl = el.querySelector('[data-role="label"]') as HTMLDivElement;
      labelEl.textContent = item.name;
      if (item.isSelf) {
        labelEl.className =
          'rounded-md bg-blue-600/90 px-1.5 py-0.5 text-[11px] font-bold text-white shadow-sm whitespace-nowrap';
      } else {
        labelEl.className =
          'rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[11px] font-bold text-white shadow-sm whitespace-nowrap';
      }

      const bubbleEl = el.querySelector('[data-role="bubble"]') as HTMLDivElement;
      if (item.bubble) {
        bubbleEl.textContent = item.bubble;
        bubbleEl.classList.remove('hidden');
      } else {
        bubbleEl.classList.add('hidden');
      }
    }

    for (const [id, el] of map.entries()) {
      if (!active.has(id)) {
        el.remove();
        map.delete(id);
      }
    }
  }, []);

  // Fetch live rooms list for join screen only when signed in
  useEffect(() => {
    if (!account || joined) return;
    let alive = true;
    const load = () => {
      fetch('/api/rooms')
        .then((r) => r.json())
        .then((data) => {
          if (alive && Array.isArray(data?.rooms)) setActiveRooms(data.rooms);
        })
        .catch(() => {});
    };
    load();
    const t = window.setInterval(load, 5000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [account, joined]);

  // Mount Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const net = new SobloxNetClient({
      onStatusChange: (s) => setStatus(s),
      onMessage: (msg: ServerMessage) => {
        const engine = engineRef.current;
        switch (msg.type) {
          case 'init': {
            selfIdRef.current = msg.selfId;
            voiceRef.current?.setSelfId(msg.selfId);
            setSelfId(msg.selfId);
            setRoom(msg.room);
            setMapId(msg.mapId);
            setPlayers(msg.players);
            setMessages(msg.messages);
            engine?.loadMap(msg.mapId, msg.blocks, msg.collectedCoinIds);
            engine?.syncPlayers(msg.players, msg.selfId);
            const me = msg.players.find((p) => p.id === msg.selfId);
            if (me) {
              setNbucks(me.coins);
              setOwnedItems(me.ownedItems);
            }
            engine?.setPlaying(true, msg.selfId, me?.name);
            break;
          }

          case 'player:joined':
            setPlayers((prev) => (prev.some((p) => p.id === msg.player.id) ? prev : [...prev, msg.player]));
            engine?.addOrUpdateRemote(msg.player);
            voiceRef.current?.onPeerJoined(msg.player.id);
            break;

          case 'player:left':
            setPlayers((prev) => prev.filter((p) => p.id !== msg.id));
            engine?.removeRemote(msg.id);
            voiceRef.current?.removePeer(msg.id);
            break;

          case 'player:moved':
            engine?.moveRemote(msg.id, msg.position, msg.yaw, msg.vy, msg.moving, msg.grounded);
            break;

          case 'player:emoted':
            engine?.emoteRemote(msg.id, msg.emote, msg.emoteUntil);
            break;

          case 'player:updated':
            setPlayers((prev) => prev.map((p) => (p.id === msg.player.id ? msg.player : p)));
            if (msg.player.id === selfIdRef.current) {
              setNbucks(msg.player.coins);
              setOwnedItems(msg.player.ownedItems);
              engine?.setSelfAvatar(msg.player.name, msg.player.avatar);
            } else {
              engine?.addOrUpdateRemote(msg.player);
            }
            break;

          case 'block:placed':
            engine?.addBlockLocal(msg.block);
            break;

          case 'block:removed':
            engine?.removeBlockLocal(msg.id);
            break;

          case 'blocks:cleared':
            engine?.clearBlocksLocal();
            break;

          case 'coin:collected':
            engine?.setCoinCollected(msg.coinId, true);
            setPlayers((prev) => prev.map((p) => (p.id === msg.playerId ? { ...p, coins: msg.coins } : p)));
            if (msg.playerId === selfIdRef.current) {
              setNbucks(msg.coins);
            }
            break;

          case 'coin:respawned':
            engine?.setCoinCollected(msg.coinId, false);
            break;

          case 'chat:message':
            setMessages((prev) => [...prev.slice(-60), msg.message]);
            if (!msg.message.system) {
              engine?.showBubble(msg.message.playerId, msg.message.text);
              sfx.chat();
            }
            break;

          case 'room:map_changed':
            setMapId(msg.mapId);
            setPlayers(msg.players);
            engine?.loadMap(msg.mapId, msg.blocks, msg.collectedCoinIds);
            showToast('Switched world!');
            break;

          case 'rtc:state':
            setPlayers((prev) => prev.map((p) => (p.id === msg.id ? { ...p, voiceEnabled: msg.enabled } : p)));
            if (msg.enabled) voiceRef.current?.onPeerVoiceEnabled(msg.id);
            break;

          case 'rtc:offer':
            if (msg.sdp) {
              voiceRef.current?.handleOffer(msg.fromId, msg.sdp as RTCSessionDescriptionInit);
            }
            break;

          case 'rtc:answer':
            if (msg.sdp) {
              voiceRef.current?.handleAnswer(msg.fromId, msg.sdp as RTCSessionDescriptionInit);
            }
            break;

          case 'rtc:ice':
            if (msg.candidate) {
              voiceRef.current?.handleIce(msg.fromId, msg.candidate as RTCIceCandidateInit);
            }
            break;

          case 'error':
            showToast(msg.message);
            break;
        }
      },
    });
    netRef.current = net;

    const voice = new VoiceChatManager({
      sendOffer: (targetId, sdp) => net.sendRtcOffer(targetId, sdp),
      sendAnswer: (targetId, sdp) => net.sendRtcAnswer(targetId, sdp),
      sendIce: (targetId, candidate) => net.sendRtcIce(targetId, candidate),
      sendState: (enabled) => net.sendRtcState(enabled),
      onSpeakingChange: (ids) => setSpeakingIds(ids),
      onError: (message) => showToast(message),
    });
    voiceRef.current = voice;

    const engine = new SobloxEngine(mount, DEFAULT_AVATAR, {
      onMoveEmit: (pos, yaw, vy, moving, grounded) => net.sendMove(pos, yaw, vy, moving, grounded),
      onCoinCollect: (coinId) => net.sendCollectCoin(coinId),
      onCheckpoint: (idx, label) => {
        net.sendCheckpoint(idx);
        showToast(`Checkpoint reached: ${label}`);
      },
      onFinish: () => {
        net.sendFinish();
        showToast('Summit reached! +10 NBucks');
      },
      onPlaceBlock: (x, y, z, material, color) => net.sendPlaceBlock(x, y, z, material, color),
      onRemoveBlock: (id) => net.sendRemoveBlock(id),
      onNameplates: updateNameplatesDom,
      onToast: showToast,
      onWebglLost: () => setWebglLost(true),
    });
    engineRef.current = engine;

    return () => {
      voice.dispose();
      voiceRef.current = null;
      net.disconnect();
      engine.dispose();
      engineRef.current = null;
      netRef.current = null;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [showToast, updateNameplatesDom]);

  useEffect(() => {
    engineRef.current?.setBuildOptions(buildMode, eraseMode, selectedMaterial, selectedColor);
  }, [buildMode, eraseMode, selectedMaterial, selectedColor]);

  const handleRegister = useCallback(
    async (input: { username: string; passcode: string; displayName?: string }) => {
      setAuthError(null);
      const result = await registerBloxAccount(input);
      setAuthToken(result.token);
      authTokenRef.current = result.token;
      applyAccountSnapshot(result.account);
      showToast(`Welcome to Blox, @${result.account.username}!`);
      return result;
    },
    [applyAccountSnapshot, showToast],
  );

  const handleLogin = useCallback(
    async (input: { username: string; passcode: string }) => {
      setAuthError(null);
      const result = await loginBloxAccount(input);
      setAuthToken(result.token);
      authTokenRef.current = result.token;
      applyAccountSnapshot(result.account);
      showToast(`Welcome back, @${result.account.username}!`);
      return result;
    },
    [applyAccountSnapshot, showToast],
  );

  const handleBuyItem = useCallback(
    (item: CatalogItem): boolean => {
      if (ownedItems.includes(item.key)) return true;
      if (nbucks < item.price) return false;
      sfx.coin();
      if (joined) {
        netRef.current?.sendBuyItem(item.key);
        return true;
      }
      const token = authTokenRef.current;
      if (!token) return false;
      void buyBloxItem(token, item.key)
        .then((updated) => {
          applyAccountSnapshot(updated);
          showToast(`Bought ${item.label}!`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Could not buy item.');
        });
      return true;
    },
    [applyAccountSnapshot, joined, nbucks, ownedItems, showToast],
  );

  const handleUpdateProfileLocal = useCallback(
    (name: string, avatar: AvatarConfig) => {
      setSelfName(name);
      setSelfAvatar(avatar);
      engineRef.current?.setSelfAvatar(name || 'Player', avatar);
      const token = authTokenRef.current;
      if (token) {
        void updateBloxProfile(token, { displayName: name || 'Player', avatar })
          .then((updated) => applyAccountSnapshot(updated))
          .catch(() => showToast('Could not save your avatar right now.'));
      }
    },
    [applyAccountSnapshot, showToast],
  );

  const handleChangePasscode = useCallback(
    async (currentPasscode: string, newPasscode: string) => {
      const token = authTokenRef.current;
      if (!token) throw new Error('Please log in again.');
      await changeBloxPasscode(token, currentPasscode, newPasscode);
      showToast('Passcode updated!');
    },
    [showToast],
  );

  const handleSaveFriends = useCallback(
    (nextFriends: SavedFriend[]) => {
      setSavedFriends(nextFriends);
      const token = authTokenRef.current;
      if (token) {
        void updateBloxProfile(token, { savedFriends: nextFriends })
          .then((updated) => applyAccountSnapshot(updated))
          .catch(() => showToast('Could not save friends right now.'));
      }
    },
    [applyAccountSnapshot, showToast],
  );

  const handleJoin = useCallback(
    (opts: { name: string; room: string; avatar: AvatarConfig; mapId: MapId; openBuild?: boolean }) => {
      const token = authTokenRef.current;
      if (!token) {
        showToast('Please sign in with your Blox account first.');
        return;
      }
      setSelfName(opts.name);
      setSelfAvatar(opts.avatar);
      setRoom(opts.room);
      setMapId(opts.mapId);
      setBuildMode(Boolean(opts.openBuild));
      setEraseMode(false);
      setJoined(true);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('room', opts.room);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore
      }
      engineRef.current?.setSelfAvatar(opts.name, opts.avatar);
      netRef.current?.connect(
        opts.room,
        opts.name,
        opts.avatar,
        opts.mapId,
        profileRef.current.ownedItems,
        profileRef.current.nbucks,
        token,
      );
    },
    [showToast],
  );

  const handleLeave = useCallback(() => {
    voiceRef.current?.disable();
    setVoiceEnabled(false);
    setSpeakingIds(new Set());
    netRef.current?.disconnect();
    engineRef.current?.setPlaying(false);
    selfIdRef.current = null;
    setSelfId(null);
    setJoined(false);
    setBuildMode(false);
    setEraseMode(false);
    setPlayers([]);
    setMessages([]);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    if (nameplateLayerRef.current) {
      nameplateLayerRef.current.innerHTML = '';
      plateElementsRef.current.clear();
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    const token = authTokenRef.current;
    handleLeave();
    authTokenRef.current = null;
    setAuthToken(null);
    setAccount(null);
    setSelfName('');
    setUsername('');
    setSelfAvatar(DEFAULT_AVATAR);
    setOwnedItems([...DEFAULT_OWNED_KEYS]);
    setNbucks(STARTER_NBUCKS);
    setSavedFriends([]);
    setCustomGames([]);
    await logoutBloxAccount(token);
  }, [handleLeave]);

  const handleToggleVoice = useCallback(async () => {
    const voice = voiceRef.current;
    if (!voice) return;
    if (voice.isEnabled()) {
      voice.disable();
      setVoiceEnabled(false);
      showToast('Mic muted');
    } else {
      const peerIds = playersRef.current.map((p) => p.id);
      const ok = await voice.enable(peerIds);
      if (ok) {
        setVoiceEnabled(true);
        showToast('Voice chat on! Friends can hear you.');
      }
    }
  }, [showToast]);

  const handleSaveCustomGame = useCallback(
    (game: CustomGameDef) => {
      const token = authTokenRef.current;
      if (!token) return;
      void saveBloxCustomGame(token, game)
        .then((updated) => {
          applyAccountSnapshot(updated);
          showToast(`Saved "${game.name}"!`);
        })
        .catch(() => showToast('Could not save game right now.'));
    },
    [applyAccountSnapshot, showToast],
  );

  const handleDeleteCustomGame = useCallback(
    (id: string) => {
      const token = authTokenRef.current;
      if (!token) return;
      void deleteBloxCustomGame(token, id)
        .then((updated) => applyAccountSnapshot(updated))
        .catch(() => showToast('Could not delete game right now.'));
    },
    [applyAccountSnapshot, showToast],
  );

  const handleLaunchGame = useCallback(
    (nextMapId: MapId, roomCode: string, openBuild?: boolean) => {
      handleJoin({
        name: profileRef.current.name || username || 'Player',
        room: roomCode,
        avatar: profileRef.current.avatar,
        mapId: nextMapId,
        openBuild,
      });
    },
    [handleJoin, username],
  );

  const handleSaveAvatar = useCallback(
    (name: string, avatar: AvatarConfig) => {
      setSelfName(name);
      setSelfAvatar(avatar);
      engineRef.current?.setSelfAvatar(name, avatar);
      netRef.current?.sendCustomize(name, avatar);
      const token = authTokenRef.current;
      if (token) {
        void updateBloxProfile(token, { displayName: name || 'Player', avatar })
          .then((updated) => applyAccountSnapshot(updated))
          .catch(() => {});
      }
      showToast('Avatar saved!');
    },
    [applyAccountSnapshot, showToast],
  );

  const handleToggleBuild = useCallback(() => {
    setBuildMode((b) => {
      if (b) setEraseMode(false);
      return !b;
    });
  }, []);

  const handleSelectMaterial = useCallback((id: BlockMaterialId, color: string) => {
    setSelectedMaterial(id);
    setSelectedColor(color);
    setEraseMode(false);
  }, []);

  const handleEmote = useCallback((emote: EmoteId) => {
    engineRef.current?.triggerEmote(emote);
    netRef.current?.sendEmote(emote);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      sfx.muted = next;
      return next;
    });
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-300">
      {/* Isolated WebGL mount container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {webglLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-100 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="font-display text-2xl font-bold text-slate-900">Graphics context paused</h2>
            <p className="mt-2 text-sm text-slate-600">Reload the page to restore the 3D Blox world.</p>
          </div>
        </div>
      )}

      {!account || !authToken ? (
        <AuthGate
          onRegister={handleRegister}
          onLogin={handleLogin}
          externalError={authError}
        />
      ) : !joined ? (
        <JoinScreen
          initialName={selfName}
          username={username}
          initialRoom={room}
          initialAvatar={selfAvatar}
          initialMap={mapId}
          ownedItems={ownedItems}
          nbucks={nbucks}
          customGames={customGames}
          savedFriends={savedFriends}
          activeRooms={activeRooms}
          onBuyItem={handleBuyItem}
          onUpdateProfile={handleUpdateProfileLocal}
          onChangePasscode={handleChangePasscode}
          onSaveFriends={handleSaveFriends}
          onSaveCustomGame={handleSaveCustomGame}
          onDeleteCustomGame={handleDeleteCustomGame}
          onSignOut={handleSignOut}
          onJoin={handleJoin}
        />
      ) : (
        <Hud
          room={room}
          mapId={mapId}
          selfId={selfId}
          selfName={selfName}
          selfAvatar={selfAvatar}
          ownedItems={ownedItems}
          nbucks={nbucks}
          customGames={customGames}
          players={players}
          messages={messages}
          status={status}
          buildMode={buildMode}
          eraseMode={eraseMode}
          selectedMaterial={selectedMaterial}
          muted={muted}
          voiceEnabled={voiceEnabled}
          speakingIds={speakingIds}
          toast={toast}
          onToggleBuild={handleToggleBuild}
          onToggleErase={() => setEraseMode((e) => !e)}
          onSelectMaterial={handleSelectMaterial}
          onClearBlocks={() => netRef.current?.sendClearBlocks()}
          onEmote={handleEmote}
          onSendChat={(text) => netRef.current?.sendChat(text)}
          onChatFocusChange={(focused) => engineRef.current?.setChatFocused(focused)}
          onChangeMap={(nextMap) => netRef.current?.sendChangeMap(nextMap)}
          onReset={() => engineRef.current?.resetToCheckpoint()}
          onToggleMute={handleToggleMute}
          onToggleVoice={handleToggleVoice}
          onBuyItem={handleBuyItem}
          onSaveAvatar={handleSaveAvatar}
          onSaveCustomGame={handleSaveCustomGame}
          onDeleteCustomGame={handleDeleteCustomGame}
          onLaunchGame={handleLaunchGame}
          onLeave={handleLeave}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onJump={() => engineRef.current?.triggerJump()}
          nameplateLayerRef={nameplateLayerRef}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BloxApp />
    </AppErrorBoundary>
  );
}
