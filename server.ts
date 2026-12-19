import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import type {
  AvatarConfig,
  BlockMaterialId,
  ChatMessage,
  ClientMessage,
  EmoteId,
  MapId,
  PlacedBlock,
  PlayerState,
  ServerMessage,
} from './shared/types.ts';
import { MAPS, MAP_LIST } from './shared/maps.ts';
import {
  CATALOG_BY_KEY,
  normalizeAvatar,
} from './shared/catalog.ts';
import {
  addNBucksToAccount,
  buyItemForAccount,
  changeAccountPasscode,
  deleteCustomGameForAccount,
  getAccountById,
  getAccountBySessionToken,
  loadAccountsFromDisk,
  loginAccount,
  registerAccount,
  revokeSession,
  saveCustomGameForAccount,
  toPublicAccount,
  updateAccountProfile,
} from './server/accounts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_BLOCKS_PER_ROOM = 500;
const MAX_MESSAGES_PER_ROOM = 60;
const COIN_RESPAWN_MS = 20000;
const VALID_MAPS = new Set<MapId>(MAP_LIST.map((m) => m.id));
const VALID_MATERIALS = new Set<BlockMaterialId>([
  'grass',
  'brick',
  'wood',
  'stone',
  'gold',
  'glass',
  'bounce',
  'lava',
  'blue',
  'coral',
  'mint',
  'purple',
]);
const VALID_EMOTES = new Set<EmoteId>(['wave', 'dance', 'cheer', 'spin']);

interface RoomState {
  code: string;
  mapId: MapId;
  players: Map<string, PlayerState>;
  sockets: Map<string, WebSocket>;
  blocks: Map<string, PlacedBlock>;
  messages: ChatMessage[];
  collectedCoins: Map<string, ReturnType<typeof setTimeout>>;
}

const rooms = new Map<string, RoomState>();

function sanitizeRoomCode(raw: string): string {
  const cleaned = (raw || 'PLAZA').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  return cleaned || 'PLAZA';
}

function sanitizeText(raw: string, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeColor(raw: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : fallback;
}

function sanitizeAvatar(raw: Partial<AvatarConfig> | undefined): AvatarConfig {
  return normalizeAvatar(raw);
}

function getOrCreateRoom(code: string, initialMapId?: MapId): RoomState {
  let room = rooms.get(code);
  if (!room) {
    const mapId: MapId = initialMapId && VALID_MAPS.has(initialMapId) ? initialMapId : 'plaza';
    room = {
      code,
      mapId,
      players: new Map(),
      sockets: new Map(),
      blocks: new Map(),
      messages: [
        {
          id: randomUUID(),
          playerId: 'system',
          playerName: 'Blox',
          text: `Welcome to room ${code}. Share the invite link so friends can join.`,
          timestamp: Date.now(),
          system: true,
        },
      ],
      collectedCoins: new Map(),
    };
    rooms.set(code, room);
  }
  return room;
}

function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: RoomState, msg: ServerMessage, excludeId?: string) {
  const payload = JSON.stringify(msg);
  for (const [id, sock] of room.sockets.entries()) {
    if (excludeId && id === excludeId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(payload);
    }
  }
}

function addSystemMessage(room: RoomState, text: string) {
  const message: ChatMessage = {
    id: randomUUID(),
    playerId: 'system',
    playerName: 'Blox',
    text,
    timestamp: Date.now(),
    system: true,
  };
  room.messages.push(message);
  if (room.messages.length > MAX_MESSAGES_PER_ROOM) {
    room.messages.shift();
  }
  broadcast(room, { type: 'chat:message', message });
}

function cleanupRoomIfEmpty(code: string) {
  if (code === 'PLAZA') return; // Keep default lobby state alive briefly
  const room = rooms.get(code);
  if (room && room.players.size === 0) {
    for (const timer of room.collectedCoins.values()) {
      clearTimeout(timer);
    }
    rooms.delete(code);
  }
}

async function startServer() {
  loadAccountsFromDisk();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  const extractBearerToken = (req: express.Request): string | null => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    return authHeader.slice(7).trim() || null;
  };

  const requireAuth = (req: express.Request, res: express.Response) => {
    const token = extractBearerToken(req);
    const account = token ? getAccountBySessionToken(token) : null;
    if (!token || !account) {
      res.status(401).json({ error: 'Please sign in with your Blox username and passcode.' });
      return null;
    }
    return { token, account };
  };

  // --- Username + Passcode Account Routes ---
  app.post('/api/auth/register', (req, res) => {
    const body = req.body ?? {};
    const result = registerAccount({
      username: body.username,
      passcode: body.passcode,
      displayName: body.displayName,
      avatar: body.avatar,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ token: result.token, account: result.account });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body ?? {};
    const result = loginAccount({
      username: body.username,
      passcode: body.passcode,
      clientIp: req.ip,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, account: result.account });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) revokeSession(token);
    res.json({ ok: true });
  });

  app.get('/api/account/me', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    res.json({ account: toPublicAccount(session.account) });
  });

  app.patch('/api/account/profile', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const updated = updateAccountProfile(session.account, {
      displayName: body.displayName,
      avatar: body.avatar,
      savedFriends: body.savedFriends,
    });
    res.json({ account: updated });
  });

  app.post('/api/account/change-passcode', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const result = changeAccountPasscode(
      session.account,
      body.currentPasscode,
      body.newPasscode,
      session.token,
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/account/buy', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const itemKey = String(req.body?.itemKey ?? '');
    const result = buyItemForAccount(session.account, itemKey);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ account: result.account });
  });

  app.post('/api/account/games', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const updated = saveCustomGameForAccount(session.account, req.body ?? {});
    res.json({ account: updated });
  });

  app.delete('/api/account/games/:id', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const updated = deleteCustomGameForAccount(session.account, req.params.id);
    res.json({ account: updated });
  });

  // Live room directory endpoint (only real active rooms!)
  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.players.size > 0 || r.code === 'PLAZA')
      .map((r) => ({
        code: r.code,
        mapId: r.mapId,
        playerCount: r.players.size,
        players: Array.from(r.players.values())
          .slice(0, 8)
          .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar })),
      }))
      .sort((a, b) => b.playerCount - a.playerCount)
      .slice(0, 40);
    res.json({ rooms: list });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoom: RoomState | null = null;
    let playerId: string | null = null;
    let boundAccountId: string | null = null;
    let lastChatAt = 0;
    let lastBlockAt = 0;

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'join') {
        // Leave previous room if rejoining
        if (currentRoom && playerId) {
          currentRoom.players.delete(playerId);
          currentRoom.sockets.delete(playerId);
          broadcast(currentRoom, { type: 'player:left', id: playerId });
          cleanupRoomIfEmpty(currentRoom.code);
        }

        const roomCode = sanitizeRoomCode(msg.room);
        const room = getOrCreateRoom(roomCode, msg.mapId);
        const map = MAPS[room.mapId];
        const newId = randomUUID();

        // Bind to verified server-side account when authToken is valid so NBucks cannot be spoofed
        const authAccount = msg.authToken ? getAccountBySessionToken(msg.authToken) : null;
        if (!authAccount) {
          send(ws, { type: 'error', message: 'Please sign in with your Blox account to play.' });
          return;
        }
        boundAccountId = authAccount.id;

        const safeName = sanitizeText(msg.name, 18) || authAccount.displayName || authAccount.username;
        const avatar = sanitizeAvatar(msg.avatar ?? authAccount.avatar);
        const ownedItems = [...authAccount.ownedItems];
        const startingNBucks = authAccount.nbucks;

        // Spread spawn slightly so friends don't overlap on the exact same pixel
        const spawnAngle = Math.random() * Math.PI * 2;
        const spawnDist = room.players.size > 0 ? 1.5 + Math.random() * 1.5 : 0;

        const player: PlayerState = {
          id: newId,
          name: safeName,
          avatar,
          ownedItems,
          position: {
            x: map.spawn.x + Math.cos(spawnAngle) * spawnDist,
            y: map.spawn.y,
            z: map.spawn.z + Math.sin(spawnAngle) * spawnDist,
          },
          yaw: Math.PI, // Facing north into plaza / obby
          vy: 0,
          moving: false,
          grounded: true,
          emote: null,
          emoteUntil: 0,
          coins: startingNBucks,
          wins: 0,
          checkpoint: 0,
          voiceEnabled: false,
        };

        currentRoom = room;
        playerId = newId;
        room.players.set(newId, player);
        room.sockets.set(newId, ws);

        send(ws, {
          type: 'init',
          selfId: newId,
          room: room.code,
          mapId: room.mapId,
          players: Array.from(room.players.values()),
          blocks: Array.from(room.blocks.values()),
          messages: room.messages,
          collectedCoinIds: Array.from(room.collectedCoins.keys()),
        });

        broadcast(room, { type: 'player:joined', player }, newId);
        addSystemMessage(room, `${safeName} joined the room.`);
        return;
      }

      if (!currentRoom || !playerId) return;
      const player = currentRoom.players.get(playerId);
      if (!player) return;

      switch (msg.type) {
        case 'player:move': {
          const x = Number(msg.position?.x);
          const y = Number(msg.position?.y);
          const z = Number(msg.position?.z);
          if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
          player.position.x = Math.max(-90, Math.min(90, x));
          player.position.y = Math.max(-20, Math.min(80, y));
          player.position.z = Math.max(-90, Math.min(90, z));
          player.yaw = Number.isFinite(msg.yaw) ? msg.yaw : 0;
          player.vy = Number.isFinite(msg.vy) ? Math.max(-60, Math.min(60, msg.vy)) : 0;
          player.moving = Boolean(msg.moving);
          player.grounded = Boolean(msg.grounded);

          broadcast(
            currentRoom,
            {
              type: 'player:moved',
              id: playerId,
              position: player.position,
              yaw: player.yaw,
              vy: player.vy,
              moving: player.moving,
              grounded: player.grounded,
            },
            playerId,
          );
          break;
        }

        case 'player:emote': {
          if (!VALID_EMOTES.has(msg.emote)) return;
          player.emote = msg.emote;
          player.emoteUntil = Date.now() + 2600;
          broadcast(currentRoom, {
            type: 'player:emoted',
            id: playerId,
            emote: msg.emote,
            emoteUntil: player.emoteUntil,
          });
          break;
        }

        case 'player:customize': {
          const safeName = sanitizeText(msg.name, 18);
          if (safeName) player.name = safeName;
          player.avatar = sanitizeAvatar(msg.avatar);
          if (boundAccountId) {
            const acct = getAccountById(boundAccountId);
            if (acct) {
              updateAccountProfile(acct, { displayName: player.name, avatar: player.avatar });
            }
          }
          broadcast(currentRoom, { type: 'player:updated', player });
          break;
        }

        case 'shop:buy': {
          const itemKey = String(msg.itemKey ?? '');
          const item = CATALOG_BY_KEY.get(itemKey);
          if (!item) return;
          if (player.ownedItems.includes(itemKey)) return;
          if (boundAccountId) {
            const acct = getAccountById(boundAccountId);
            if (!acct) return;
            const res = buyItemForAccount(acct, itemKey);
            if (!res.ok) {
              send(ws, { type: 'error', message: res.error });
              return;
            }
            player.coins = res.account.nbucks;
            player.ownedItems = [...res.account.ownedItems];
          } else {
            if (player.coins < item.price) {
              send(ws, { type: 'error', message: `Need ${item.price} NBucks for ${item.label}.` });
              return;
            }
            player.coins -= item.price;
            player.ownedItems.push(itemKey);
          }
          broadcast(currentRoom, { type: 'player:updated', player });
          break;
        }

        case 'block:place': {
          const now = Date.now();
          if (now - lastBlockAt < 65) return;
          lastBlockAt = now;
          if (currentRoom.blocks.size >= MAX_BLOCKS_PER_ROOM) {
            send(ws, { type: 'error', message: `Block limit reached (${MAX_BLOCKS_PER_ROOM}).` });
            return;
          }
          const bounds = MAPS[currentRoom.mapId].buildBounds;
          const x = Math.round(Number(msg.x) / 2) * 2;
          const y = Math.round((Number(msg.y) - 1) / 2) * 2 + 1;
          const z = Math.round(Number(msg.z) / 2) * 2;
          if (
            !Number.isFinite(x) ||
            !Number.isFinite(y) ||
            !Number.isFinite(z) ||
            x < bounds.minX ||
            x > bounds.maxX ||
            y < bounds.minY ||
            y > bounds.maxY ||
            z < bounds.minZ ||
            z > bounds.maxZ
          ) {
            return;
          }
          if (!VALID_MATERIALS.has(msg.material)) return;
          const id = `${x}_${y}_${z}`;
          if (currentRoom.blocks.has(id)) return;
          const block: PlacedBlock = {
            id,
            x,
            y,
            z,
            material: msg.material,
            color: sanitizeColor(msg.color, '#4ade80'),
            ownerId: playerId,
          };
          currentRoom.blocks.set(id, block);
          broadcast(currentRoom, { type: 'block:placed', block });
          break;
        }

        case 'block:remove': {
          const id = String(msg.id ?? '');
          if (!currentRoom.blocks.has(id)) return;
          currentRoom.blocks.delete(id);
          broadcast(currentRoom, { type: 'block:removed', id });
          break;
        }

        case 'room:clear_blocks': {
          currentRoom.blocks.clear();
          broadcast(currentRoom, { type: 'blocks:cleared' });
          addSystemMessage(currentRoom, `${player.name} cleared all placed blocks.`);
          break;
        }

        case 'coin:collect': {
          const coinId = String(msg.coinId ?? '');
          const map = MAPS[currentRoom.mapId];
          const validCoin = map.coins.find((c) => c.id === coinId);
          if (!validCoin) return;
          if (currentRoom.collectedCoins.has(coinId)) return;

          if (boundAccountId) {
            const updatedBalance = addNBucksToAccount(boundAccountId, 1);
            if (updatedBalance !== null) player.coins = updatedBalance;
          } else {
            player.coins += 1;
          }
          const roomRef = currentRoom;
          const timer = setTimeout(() => {
            roomRef.collectedCoins.delete(coinId);
            broadcast(roomRef, { type: 'coin:respawned', coinId });
          }, COIN_RESPAWN_MS);
          currentRoom.collectedCoins.set(coinId, timer);

          broadcast(currentRoom, {
            type: 'coin:collected',
            coinId,
            playerId,
            coins: player.coins,
          });
          break;
        }

        case 'checkpoint:reach': {
          const idx = Math.floor(Number(msg.index));
          if (!Number.isFinite(idx) || idx < 0 || idx > 10) return;
          if (idx > player.checkpoint) {
            player.checkpoint = idx;
            broadcast(currentRoom, { type: 'player:updated', player });
          }
          break;
        }

        case 'obby:finish': {
          player.wins += 1;
          if (boundAccountId) {
            const updatedBalance = addNBucksToAccount(boundAccountId, 10);
            if (updatedBalance !== null) player.coins = updatedBalance;
          } else {
            player.coins += 10;
          }
          player.checkpoint = 0;
          broadcast(currentRoom, { type: 'player:updated', player });
          addSystemMessage(currentRoom, `${player.name} reached the Summit! (+10 NBucks)`);
          break;
        }

        case 'chat:send': {
          const now = Date.now();
          if (now - lastChatAt < 350) return;
          lastChatAt = now;
          const text = sanitizeText(msg.text, 140);
          if (!text) return;
          const message: ChatMessage = {
            id: randomUUID(),
            playerId,
            playerName: player.name,
            text,
            timestamp: now,
          };
          currentRoom.messages.push(message);
          if (currentRoom.messages.length > MAX_MESSAGES_PER_ROOM) {
            currentRoom.messages.shift();
          }
          broadcast(currentRoom, { type: 'chat:message', message });
          break;
        }

        case 'room:change_map': {
          if (!VALID_MAPS.has(msg.mapId) || msg.mapId === currentRoom.mapId) return;
          currentRoom.mapId = msg.mapId;
          currentRoom.blocks.clear();
          for (const timer of currentRoom.collectedCoins.values()) {
            clearTimeout(timer);
          }
          currentRoom.collectedCoins.clear();
          const newMap = MAPS[msg.mapId];
          let i = 0;
          for (const p of currentRoom.players.values()) {
            const angle = (i / Math.max(1, currentRoom.players.size)) * Math.PI * 2;
            const r = currentRoom.players.size > 1 ? 2 : 0;
            p.position = {
              x: newMap.spawn.x + Math.cos(angle) * r,
              y: newMap.spawn.y,
              z: newMap.spawn.z + Math.sin(angle) * r,
            };
            p.vy = 0;
            p.checkpoint = 0;
            i++;
          }
          broadcast(currentRoom, {
            type: 'room:map_changed',
            mapId: msg.mapId,
            blocks: [],
            collectedCoinIds: [],
            players: Array.from(currentRoom.players.values()),
          });
          addSystemMessage(currentRoom, `${player.name} switched the world to ${newMap.name}.`);
          break;
        }

        case 'rtc:state': {
          const enabled = Boolean(msg.enabled);
          player.voiceEnabled = enabled;
          broadcast(currentRoom, { type: 'rtc:state', id: playerId, enabled });
          break;
        }

        case 'rtc:offer': {
          if (typeof msg.targetId !== 'string' || !msg.sdp) return;
          const targetSock = currentRoom.sockets.get(msg.targetId);
          if (targetSock && targetSock.readyState === WebSocket.OPEN) {
            send(targetSock, { type: 'rtc:offer', fromId: playerId, sdp: msg.sdp });
          }
          break;
        }

        case 'rtc:answer': {
          if (typeof msg.targetId !== 'string' || !msg.sdp) return;
          const targetSock = currentRoom.sockets.get(msg.targetId);
          if (targetSock && targetSock.readyState === WebSocket.OPEN) {
            send(targetSock, { type: 'rtc:answer', fromId: playerId, sdp: msg.sdp });
          }
          break;
        }

        case 'rtc:ice': {
          if (typeof msg.targetId !== 'string' || !msg.candidate) return;
          const targetSock = currentRoom.sockets.get(msg.targetId);
          if (targetSock && targetSock.readyState === WebSocket.OPEN) {
            send(targetSock, { type: 'rtc:ice', fromId: playerId, candidate: msg.candidate });
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      if (currentRoom && playerId) {
        const leaving = currentRoom.players.get(playerId);
        currentRoom.players.delete(playerId);
        currentRoom.sockets.delete(playerId);
        broadcast(currentRoom, { type: 'player:left', id: playerId });
        if (leaving) {
          addSystemMessage(currentRoom, `${leaving.name} left the room.`);
        }
        cleanupRoomIfEmpty(currentRoom.code);
      }
    });
  });

  // Mount Vite middleware in dev, serve dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Blox server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Blox server:', err);
  process.exit(1);
});
