/**
 * Lightweight WebRTC peer-to-peer mesh voice chat manager.
 * Uses the existing Soblox WebSocket server purely for signaling (SDP + ICE).
 */
export interface VoiceCallbacks {
  sendOffer: (targetId: string, sdp: RTCSessionDescriptionInit) => void;
  sendAnswer: (targetId: string, sdp: RTCSessionDescriptionInit) => void;
  sendIce: (targetId: string, candidate: RTCIceCandidateInit) => void;
  sendState: (enabled: boolean) => void;
  onSpeakingChange: (speakingIds: Set<string>) => void;
  onError: (message: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

interface PeerEntry {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  analyser?: AnalyserNode;
}

export class VoiceChatManager {
  private cb: VoiceCallbacks;
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private peers = new Map<string, PeerEntry>();
  private enabled = false;
  private selfId: string | null = null;
  private pollTimer: number | null = null;
  private lastSpeakingKey = '';

  constructor(cb: VoiceCallbacks) {
    this.cb = cb;
  }

  public setSelfId(id: string | null) {
    this.selfId = id;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public async enable(peerIds: string[]): Promise<boolean> {
    if (this.enabled) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.cb.onError('Voice chat is not supported in this browser.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.localStream = stream;
      this.enabled = true;
      this.setupLocalAnalyser(stream);
      this.startSpeakingPoll();
      this.cb.sendState(true);

      // Initiate offers to all existing peers in room
      for (const id of peerIds) {
        if (id !== this.selfId) {
          this.ensurePeerAndOffer(id);
        }
      }
      return true;
    } catch {
      this.cb.onError('Microphone access denied. Allow mic permissions to use voice chat.');
      return false;
    }
  }

  public disable() {
    this.enabled = false;
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    this.localAnalyser = null;
    this.cb.sendState(false);

    for (const [id] of this.peers.entries()) {
      this.removePeer(id);
    }
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.cb.onSpeakingChange(new Set());
  }

  public onPeerJoined(peerId: string) {
    if (!this.enabled || peerId === this.selfId) return;
    // Deterministic initiator avoids glare when both have mic enabled
    if (this.selfId && this.selfId < peerId) {
      this.ensurePeerAndOffer(peerId);
    }
  }

  public onPeerVoiceEnabled(peerId: string) {
    if (!this.enabled || peerId === this.selfId) return;
    if (!this.peers.has(peerId) && this.selfId && this.selfId < peerId) {
      this.ensurePeerAndOffer(peerId);
    }
  }

  public removePeer(peerId: string) {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    try {
      entry.pc.close();
    } catch {
      // ignore
    }
    entry.audioEl.srcObject = null;
    entry.audioEl.remove();
    this.peers.delete(peerId);
  }

  public async handleOffer(fromId: string, sdp: RTCSessionDescriptionInit) {
    const entry = this.createPeer(fromId);
    try {
      await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await entry.pc.createAnswer();
      await entry.pc.setLocalDescription(answer);
      this.cb.sendAnswer(fromId, answer);
    } catch {
      // ignore failed negotiation
    }
  }

  public async handleAnswer(fromId: string, sdp: RTCSessionDescriptionInit) {
    const entry = this.peers.get(fromId);
    if (!entry) return;
    try {
      await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    } catch {
      // ignore
    }
  }

  public async handleIce(fromId: string, candidate: RTCIceCandidateInit) {
    const entry = this.peers.get(fromId);
    if (!entry) return;
    try {
      await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // ignore
    }
  }

  private getAudioCtx(): AudioContext | null {
    if (!this.audioCtx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.audioCtx = new AC();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private setupLocalAnalyser(stream: MediaStream) {
    const ctx = this.getAudioCtx();
    if (!ctx) return;
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    this.localAnalyser = analyser;
  }

  private createPeer(peerId: string): PeerEntry {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    const entry: PeerEntry = { pc, audioEl };
    this.peers.set(peerId, entry);

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.cb.sendIce(peerId, e.candidate.toJSON());
      }
    };

    pc.ontrack = (e) => {
      const remoteStream = e.streams[0];
      if (!remoteStream) return;
      audioEl.srcObject = remoteStream;
      audioEl.play().catch(() => {});
      const ctx = this.getAudioCtx();
      if (ctx) {
        try {
          const src = ctx.createMediaStreamSource(remoteStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          entry.analyser = analyser;
        } catch {
          // ignore
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(peerId);
      }
    };

    return entry;
  }

  private async ensurePeerAndOffer(peerId: string) {
    const entry = this.createPeer(peerId);
    try {
      const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
      await entry.pc.setLocalDescription(offer);
      this.cb.sendOffer(peerId, offer);
    } catch {
      // ignore
    }
  }

  private startSpeakingPoll() {
    if (this.pollTimer !== null) return;
    const buf = new Uint8Array(128);
    const rms = (analyser?: AnalyserNode | null): number => {
      if (!analyser) return 0;
      analyser.getByteFrequencyData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i];
      return sum / buf.length;
    };

    this.pollTimer = window.setInterval(() => {
      const speaking = new Set<string>();
      if (this.enabled && this.selfId && rms(this.localAnalyser) > 18) {
        speaking.add(this.selfId);
      }
      for (const [id, entry] of this.peers.entries()) {
        if (rms(entry.analyser) > 18) {
          speaking.add(id);
        }
      }
      const key = Array.from(speaking).sort().join(',');
      if (key !== this.lastSpeakingKey) {
        this.lastSpeakingKey = key;
        this.cb.onSpeakingChange(speaking);
      }
    }, 160);
  }

  public dispose() {
    this.disable();
  }
}
