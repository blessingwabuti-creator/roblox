import type {
  AvatarConfig,
  BlockMaterialId,
  ClientMessage,
  EmoteId,
  MapId,
  ServerMessage,
  Vec3,
} from '../../shared/types.ts';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

interface NetHandlers {
  onMessage: (msg: ServerMessage) => void;
  onStatusChange: (status: ConnectionStatus) => void;
}

export class SobloxNetClient {
  private ws: WebSocket | null = null;
  private handlers: NetHandlers;
  private status: ConnectionStatus = 'idle';
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private intentionalClose = false;
  private lastJoin: {
    room: string;
    name: string;
    avatar: AvatarConfig;
    mapId?: MapId;
    ownedItems?: string[];
    startingNBucks?: number;
    authToken?: string;
  } | null = null;

  constructor(handlers: NetHandlers) {
    this.handlers = handlers;
  }

  private setStatus(status: ConnectionStatus) {
    if (this.status !== status) {
      this.status = status;
      this.handlers.onStatusChange(status);
    }
  }

  public connect(
    room: string,
    name: string,
    avatar: AvatarConfig,
    mapId?: MapId,
    ownedItems?: string[],
    startingNBucks?: number,
    authToken?: string,
  ) {
    this.lastJoin = { room, name, avatar, mapId, ownedItems, startingNBucks, authToken };
    this.intentionalClose = false;
    this.clearReconnect();

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.setStatus('connected');
      if (this.lastJoin) {
        this.send({
          type: 'join',
          room: this.lastJoin.room,
          name: this.lastJoin.name,
          avatar: this.lastJoin.avatar,
          mapId: this.lastJoin.mapId,
          ownedItems: this.lastJoin.ownedItems,
          startingNBucks: this.lastJoin.startingNBucks,
          authToken: this.lastJoin.authToken,
        });
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMessage;
        this.handlers.onMessage(msg);
      } catch {
        // ignore malformed
      }
    };

    ws.onerror = () => {
      // onclose will handle reconnect
    };

    ws.onclose = () => {
      this.ws = null;
      if (this.intentionalClose) {
        this.setStatus('disconnected');
        return;
      }
      this.setStatus('reconnecting');
      const delay = Math.min(8000, 600 * Math.pow(1.6, this.reconnectAttempts));
      this.reconnectAttempts += 1;
      this.reconnectTimer = window.setTimeout(() => {
        if (!this.intentionalClose && this.lastJoin) {
          this.connect(
            this.lastJoin.room,
            this.lastJoin.name,
            this.lastJoin.avatar,
            this.lastJoin.mapId,
            this.lastJoin.ownedItems,
            this.lastJoin.startingNBucks,
            this.lastJoin.authToken,
          );
        }
      }, delay);
    };
  }

  public disconnect() {
    this.intentionalClose = true;
    this.clearReconnect();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  private clearReconnect() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private send(msg: ClientMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public sendMove(position: Vec3, yaw: number, vy: number, moving: boolean, grounded: boolean) {
    this.send({ type: 'player:move', position, yaw, vy, moving, grounded });
  }

  public sendEmote(emote: EmoteId) {
    this.send({ type: 'player:emote', emote });
  }

  public sendCustomize(name: string, avatar: AvatarConfig) {
    if (this.lastJoin) {
      this.lastJoin = { ...this.lastJoin, name, avatar };
    }
    this.send({ type: 'player:customize', name, avatar });
  }

  public sendBuyItem(itemKey: string) {
    this.send({ type: 'shop:buy', itemKey });
  }

  public sendPlaceBlock(x: number, y: number, z: number, material: BlockMaterialId, color: string) {
    this.send({ type: 'block:place', x, y, z, material, color });
  }

  public sendRemoveBlock(id: string) {
    this.send({ type: 'block:remove', id });
  }

  public sendClearBlocks() {
    this.send({ type: 'room:clear_blocks' });
  }

  public sendCollectCoin(coinId: string) {
    this.send({ type: 'coin:collect', coinId });
  }

  public sendCheckpoint(index: number) {
    this.send({ type: 'checkpoint:reach', index });
  }

  public sendFinish() {
    this.send({ type: 'obby:finish' });
  }

  public sendChat(text: string) {
    this.send({ type: 'chat:send', text });
  }

  public sendChangeMap(mapId: MapId) {
    if (this.lastJoin) {
      this.lastJoin = { ...this.lastJoin, mapId };
    }
    this.send({ type: 'room:change_map', mapId });
  }

  public sendRtcState(enabled: boolean) {
    this.send({ type: 'rtc:state', enabled });
  }

  public sendRtcOffer(targetId: string, sdp: RTCSessionDescriptionInit) {
    this.send({ type: 'rtc:offer', targetId, sdp });
  }

  public sendRtcAnswer(targetId: string, sdp: RTCSessionDescriptionInit) {
    this.send({ type: 'rtc:answer', targetId, sdp });
  }

  public sendRtcIce(targetId: string, candidate: RTCIceCandidateInit) {
    this.send({ type: 'rtc:ice', targetId, candidate });
  }
}
