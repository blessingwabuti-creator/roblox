import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AvatarConfig,
  BlockMaterialId,
  EmoteId,
  MapDefinition,
  MapId,
  PlacedBlock,
  PlatformDef,
  PlayerState,
  Vec3,
} from '../../shared/types.ts';
import { BLOCK_SIZE } from '../../shared/types.ts';
import { MAPS, getMovingPlatformOffset } from '../../shared/maps.ts';
import { createAvatar, type AvatarRig } from './avatar.ts';
import { buildWorld, createPlacedBlockMesh, type BuiltWorld } from './worldBuilder.ts';
import { sfx } from './sound.ts';

export interface NameplateProjection {
  id: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  isSelf: boolean;
  bubble?: string;
}

export interface EngineCallbacks {
  onMoveEmit: (pos: Vec3, yaw: number, vy: number, moving: boolean, grounded: boolean) => void;
  onCoinCollect: (coinId: string) => void;
  onCheckpoint: (index: number, label: string) => void;
  onFinish: () => void;
  onPlaceBlock: (x: number, y: number, z: number, material: BlockMaterialId, color: string) => void;
  onRemoveBlock: (id: string) => void;
  onNameplates: (items: NameplateProjection[]) => void;
  onToast: (text: string) => void;
  onWebglLost?: () => void;
}

interface RemotePlayerVisual {
  state: PlayerState;
  rig: AvatarRig;
  targetPos: THREE.Vector3;
  targetYaw: number;
  bubbleText: string | null;
  bubbleUntil: number;
}

// Reusable scratch math objects (zero GC in loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export class SobloxEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private maxAniso: number;
  private isSoftwareGl: boolean;
  private callbacks: EngineCallbacks;

  private currentMap: MapDefinition = MAPS.plaza;
  private world: BuiltWorld;
  private blockMeshes = new Map<string, THREE.Mesh>();
  private blockData = new Map<string, PlacedBlock>();
  private collectedCoins = new Set<string>();

  // Local player state
  private playing = false;
  private selfId: string | null = null;
  private selfName = 'Player';
  private selfRig: AvatarRig;
  private selfPos = new THREE.Vector3(0, 1.5, 12);
  private selfVel = new THREE.Vector3(0, 0, 0);
  private selfYaw = Math.PI;
  private selfGrounded = true;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private selfMoving = false;
  private selfEmote: EmoteId | null = null;
  private selfEmoteUntil = 0;
  private selfBubble: string | null = null;
  private selfBubbleUntil = 0;
  private currentCheckpoint = 0;
  private lastFinishAt = 0;
  private spawnPos = new THREE.Vector3(0, 1.5, 12);

  // Remote players
  private remotes = new Map<string, RemotePlayerVisual>();

  // Camera orbit state
  private camYaw = Math.PI; // Looking north toward center plaza
  private camPitch = 0.36;
  private camDist = 13.5;
  private camLookPos = new THREE.Vector3(0, 2.5, 0);
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragDist = 0;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private chatFocused = false;

  // Build mode state
  private buildMode = false;
  private eraseMode = false;
  private selectedMaterial: BlockMaterialId = 'brick';
  private selectedColor = '#d9534f';
  private ghostMesh: THREE.Mesh;
  private hoverPlacePos: THREE.Vector3 | null = null;
  private hoverRemoveId: string | null = null;
  private lastHoverRaycastAt = 0;

  // Loop & timers
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private lastMoveEmitAt = 0;
  private lastPlateAt = 0;
  private finishParticles: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];

  // Moving platform delta tracking
  private prevPlatformOffsets = new Map<string, { dx: number; dy: number; dz: number }>();

  constructor(container: HTMLElement, initialAvatar: AvatarConfig, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Detect software WebGL strictly for rendering cost (pixel ratio, AA, shadows, frame pacing)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.currentMap.fogColor);
    this.scene.fog = new THREE.Fog(this.currentMap.fogColor, this.currentMap.fogNear, this.currentMap.fogFar);

    // Mandatory studio environment map for crisp PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 320);

    // Balanced warm sun key light + cool sky hemisphere fill + soft rim light
    this.hemiLight = new THREE.HemisphereLight('#bae6fd', '#4d7c0f', 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6dc', 1.65);
    this.sunLight.position.set(32, 54, 28);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.45);
    rimLight.position.set(-28, 18, -32);
    this.scene.add(rimLight);

    // Build initial world
    this.world = buildWorld(this.currentMap, this.maxAniso);
    this.scene.add(this.world.group);

    // Local avatar
    this.selfRig = createAvatar(initialAvatar);
    this.selfPos.set(this.currentMap.spawn.x, this.currentMap.spawn.y, this.currentMap.spawn.z);
    this.spawnPos.copy(this.selfPos);
    this.selfRig.root.position.copy(this.selfPos);
    this.scene.add(this.selfRig.root);

    // Build mode ghost preview cube
    const ghostGeo = new THREE.BoxGeometry(BLOCK_SIZE + 0.04, BLOCK_SIZE + 0.04, BLOCK_SIZE + 0.04);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.42,
      wireframe: false,
      depthWrite: false,
    });
    this.ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(ghostGeo),
      new THREE.LineBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.65 }),
    );
    this.ghostMesh.add(edges);
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebglLost?.();
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.chatFocused) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);
    if (e.code === 'Space' && this.playing) {
      e.preventDefault();
      this.jumpBuffer = 0.14;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (!this.playing) return;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.dragDist = 0;

    // Right click or middle click always orbits or quick-erases in build mode
    if (e.button === 2) {
      if (this.buildMode) {
        this.updateBuildRaycast(e.clientX, e.clientY);
        if (this.hoverRemoveId) {
          this.callbacks.onRemoveBlock(this.hoverRemoveId);
          sfx.removeBlock();
          return;
        }
      }
      this.isDraggingCam = true;
      return;
    }

    if (e.button === 0) {
      this.isDraggingCam = true;
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.playing) return;

    if (this.isDraggingCam) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.dragDist += Math.hypot(dx, dy);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * 0.0062;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0052, 0.08, 1.25);
    }

    if (this.buildMode) {
      const now = performance.now();
      if (now - this.lastHoverRaycastAt > 35) {
        this.lastHoverRaycastAt = now;
        this.updateBuildRaycast(e.clientX, e.clientY);
      }
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    const wasClick = this.dragDist < 7;
    this.isDraggingCam = false;

    if (!this.playing || !this.buildMode || !wasClick || e.button !== 0) return;

    this.updateBuildRaycast(e.clientX, e.clientY);
    if (this.eraseMode) {
      if (this.hoverRemoveId) {
        this.callbacks.onRemoveBlock(this.hoverRemoveId);
        sfx.removeBlock();
      }
    } else if (this.hoverPlacePos) {
      this.callbacks.onPlaceBlock(
        this.hoverPlacePos.x,
        this.hoverPlacePos.y,
        this.hoverPlacePos.z,
        this.selectedMaterial,
        this.selectedColor,
      );
      sfx.placeBlock();
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (!this.playing) return;
    e.preventDefault();
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.012, 5.5, 28);
  };

  private updateBuildRaycast(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);

    const targets = [...this.world.raycastTargets, ...Array.from(this.blockMeshes.values())];
    const hits = _raycaster.intersectObjects(targets, false);

    if (hits.length === 0) {
      this.ghostMesh.visible = false;
      this.hoverPlacePos = null;
      this.hoverRemoveId = null;
      return;
    }

    const hit = hits[0];
    const hitBlockId = hit.object.userData?.blockId as string | undefined;
    this.hoverRemoveId = hitBlockId ?? null;

    if (this.eraseMode) {
      if (hitBlockId && this.blockMeshes.has(hitBlockId)) {
        const bm = this.blockMeshes.get(hitBlockId)!;
        this.ghostMesh.position.copy(bm.position);
        (this.ghostMesh.material as THREE.MeshBasicMaterial).color.set('#ef4444');
        this.ghostMesh.scale.setScalar(1.03);
        this.ghostMesh.visible = true;
      } else {
        this.ghostMesh.visible = false;
      }
      this.hoverPlacePos = null;
      return;
    }

    const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    _v1.copy(hit.point).addScaledVector(normal, BLOCK_SIZE * 0.5);
    const gx = Math.round(_v1.x / BLOCK_SIZE) * BLOCK_SIZE;
    const gy = Math.round((_v1.y - 1) / BLOCK_SIZE) * BLOCK_SIZE + 1;
    const gz = Math.round(_v1.z / BLOCK_SIZE) * BLOCK_SIZE;

    const b = this.currentMap.buildBounds;
    if (gx < b.minX || gx > b.maxX || gy < b.minY || gy > b.maxY || gz < b.minZ || gz > b.maxZ) {
      this.ghostMesh.visible = false;
      this.hoverPlacePos = null;
      return;
    }

    this.hoverPlacePos = new THREE.Vector3(gx, gy, gz);
    this.ghostMesh.position.set(gx, gy, gz);
    (this.ghostMesh.material as THREE.MeshBasicMaterial).color.set(this.selectedColor);
    this.ghostMesh.scale.setScalar(1);
    this.ghostMesh.visible = true;
  }

  // ---- Public API called by React ----

  public setPlaying(playing: boolean, selfId?: string, selfName?: string) {
    this.playing = playing;
    if (selfId) this.selfId = selfId;
    if (selfName) this.selfName = selfName;
    if (playing) {
      this.camYaw = Math.PI;
      this.camPitch = 0.34;
    }
  }

  public setChatFocused(focused: boolean) {
    this.chatFocused = focused;
    if (focused) this.keys.clear();
  }

  public setJoystick(x: number, y: number) {
    this.joyX = x;
    this.joyY = y;
  }

  public triggerJump() {
    if (this.playing) this.jumpBuffer = 0.14;
  }

  public triggerEmote(emote: EmoteId) {
    this.selfEmote = emote;
    this.selfEmoteUntil = Date.now() + 2600;
    sfx.emote();
  }

  public setBuildOptions(enabled: boolean, erase: boolean, material: BlockMaterialId, color: string) {
    this.buildMode = enabled;
    this.eraseMode = erase;
    this.selectedMaterial = material;
    this.selectedColor = color;
    if (!enabled) {
      this.ghostMesh.visible = false;
      this.hoverPlacePos = null;
      this.hoverRemoveId = null;
    }
  }

  public setSelfAvatar(name: string, config: AvatarConfig) {
    this.selfName = name;
    this.selfRig.updateConfig(config);
  }

  public showBubble(playerId: string, text: string) {
    const until = Date.now() + 4500;
    if (playerId === this.selfId) {
      this.selfBubble = text;
      this.selfBubbleUntil = until;
      return;
    }
    const remote = this.remotes.get(playerId);
    if (remote) {
      remote.bubbleText = text;
      remote.bubbleUntil = until;
    }
  }

  public resetToCheckpoint() {
    this.selfPos.copy(this.spawnPos);
    this.selfPos.y += 1.2;
    this.selfVel.set(0, 0, 0);
    this.selfGrounded = false;
    sfx.respawn();
  }

  public loadMap(mapId: MapId, blocks: PlacedBlock[], collectedCoinIds: string[]) {
    const nextMap = MAPS[mapId];
    this.currentMap = nextMap;

    // Tear down old world group
    this.scene.remove(this.world.group);
    this.world.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });

    this.scene.background = new THREE.Color(nextMap.fogColor);
    this.scene.fog = new THREE.Fog(nextMap.fogColor, nextMap.fogNear, nextMap.fogFar);

    this.world = buildWorld(nextMap, this.maxAniso);
    this.scene.add(this.world.group);
    this.prevPlatformOffsets.clear();

    // Sync blocks
    this.clearBlocksLocal();
    for (const b of blocks) {
      this.addBlockLocal(b);
    }

    // Sync coins
    this.collectedCoins.clear();
    for (const cid of collectedCoinIds) {
      this.setCoinCollected(cid, true);
    }

    // Move local player to spawn
    this.currentCheckpoint = 0;
    this.spawnPos.set(nextMap.spawn.x, nextMap.spawn.y, nextMap.spawn.z);
    this.selfPos.copy(this.spawnPos);
    this.selfVel.set(0, 0, 0);
    this.selfRig.root.position.copy(this.selfPos);
  }

  public addBlockLocal(block: PlacedBlock) {
    if (this.blockMeshes.has(block.id)) return;
    const mesh = createPlacedBlockMesh(block, this.maxAniso);
    this.scene.add(mesh);
    this.blockMeshes.set(block.id, mesh);
    this.blockData.set(block.id, block);
  }

  public removeBlockLocal(id: string) {
    const mesh = this.blockMeshes.get(id);
    if (!mesh) return;
    this.scene.remove(mesh);
    mesh.geometry.dispose();
    if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
    else mesh.material.dispose();
    this.blockMeshes.delete(id);
    this.blockData.delete(id);
  }

  public clearBlocksLocal() {
    for (const id of Array.from(this.blockMeshes.keys())) {
      this.removeBlockLocal(id);
    }
  }

  public setCoinCollected(coinId: string, collected: boolean) {
    const mesh = this.world.coinMeshes.get(coinId);
    if (collected) {
      this.collectedCoins.add(coinId);
      if (mesh) mesh.visible = false;
    } else {
      this.collectedCoins.delete(coinId);
      if (mesh) mesh.visible = true;
    }
  }

  public syncPlayers(players: PlayerState[], selfId: string) {
    this.selfId = selfId;
    const activeIds = new Set<string>();
    for (const p of players) {
      if (p.id === selfId) {
        this.selfName = p.name;
        this.selfPos.set(p.position.x, p.position.y, p.position.z);
        this.selfYaw = p.yaw;
        this.selfRig.updateConfig(p.avatar);
        this.selfRig.root.position.copy(this.selfPos);
        continue;
      }
      activeIds.add(p.id);
      this.addOrUpdateRemote(p);
    }
    for (const id of Array.from(this.remotes.keys())) {
      if (!activeIds.has(id)) this.removeRemote(id);
    }
  }

  public addOrUpdateRemote(player: PlayerState) {
    if (player.id === this.selfId) return;
    const existing = this.remotes.get(player.id);
    if (existing) {
      existing.state = { ...player };
      existing.targetPos.set(player.position.x, player.position.y, player.position.z);
      existing.targetYaw = player.yaw;
      existing.rig.updateConfig(player.avatar);
      return;
    }
    const rig = createAvatar(player.avatar);
    rig.root.position.set(player.position.x, player.position.y, player.position.z);
    rig.root.rotation.y = player.yaw;
    this.scene.add(rig.root);
    this.remotes.set(player.id, {
      state: { ...player },
      rig,
      targetPos: new THREE.Vector3(player.position.x, player.position.y, player.position.z),
      targetYaw: player.yaw,
      bubbleText: null,
      bubbleUntil: 0,
    });
  }

  public moveRemote(id: string, pos: Vec3, yaw: number, vy: number, moving: boolean, grounded: boolean) {
    const r = this.remotes.get(id);
    if (!r) return;
    r.targetPos.set(pos.x, pos.y, pos.z);
    r.targetYaw = yaw;
    r.state.vy = vy;
    r.state.moving = moving;
    r.state.grounded = grounded;
  }

  public emoteRemote(id: string, emote: EmoteId, emoteUntil: number) {
    const r = this.remotes.get(id);
    if (!r) return;
    r.state.emote = emote;
    r.state.emoteUntil = emoteUntil;
  }

  public removeRemote(id: string) {
    const r = this.remotes.get(id);
    if (!r) return;
    this.scene.remove(r.rig.root);
    r.rig.dispose();
    this.remotes.delete(id);
  }

  private spawnCelebration(origin: THREE.Vector3) {
    const colors = ['#facc15', '#22c55e', '#38bdf8', '#fb7185', '#a78bfa'];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.28),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] }),
      );
      m.position.copy(origin);
      m.position.y += 2.2;
      const angle = (i / 20) * Math.PI * 2;
      const speed = 3 + Math.random() * 4;
      const vel = new THREE.Vector3(Math.cos(angle) * speed, 6 + Math.random() * 5, Math.sin(angle) * speed);
      this.scene.add(m);
      this.finishParticles.push({ mesh: m, vel, life: 1.4 });
    }
  }

  // ---- Physics & Tick ----

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.updateWorldAnimations(dt);
    if (this.playing) {
      this.updateLocalPlayer(dt, now);
    } else {
      // Gentle scenic orbit on join screen
      this.selfRig.animate(dt, false, true, 0, 'wave');
      const orbitA = this.elapsed * 0.14 + 0.55;
      this.camera.position.set(Math.sin(orbitA) * 32, 16 + Math.sin(this.elapsed * 0.3) * 1.5, Math.cos(orbitA) * 32);
      this.camera.lookAt(0, 3.2, -2);
    }

    this.updateRemotePlayers(dt);
    this.updateParticles(dt);

    // Keep sun shadow camera centered near local player for crisp shadows
    this.sunLight.position.set(this.selfPos.x + 28, 52, this.selfPos.z + 24);
    this.sunLight.target.position.set(this.selfPos.x, Math.max(0, this.selfPos.y), this.selfPos.z);

    this.renderer.render(this.scene, this.camera);

    // Project overhead nameplates / chat bubbles (~30Hz)
    if (this.playing && now - this.lastPlateAt > 30) {
      this.lastPlateAt = now;
      this.emitNameplates();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateWorldAnimations(dt: number) {
    // Moving platforms
    for (const mp of this.world.movingPlatformMeshes) {
      const off = getMovingPlatformOffset(mp.def, this.elapsed);
      mp.mesh.position.set(mp.def.x + off.dx, mp.def.y + off.dy, mp.def.z + off.dz);
    }

    // Coins spin & bob
    for (const [id, coin] of this.world.coinMeshes.entries()) {
      if (!coin.visible) continue;
      coin.rotation.y += dt * 2.5;
      const baseY = typeof coin.userData.baseY === 'number' ? coin.userData.baseY : coin.position.y;
      coin.position.y = baseY + Math.sin(this.elapsed * 3.2 + id.length) * 0.2;
    }

    // Clouds drift
    for (const c of this.world.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > c.range) c.group.position.x = -c.range;
    }

    // Fountain water droplets
    for (const d of this.world.fountainDrops) {
      const { angle, phase } = d.userData as { angle: number; phase: number };
      const t = (this.elapsed * 1.15 + phase) % 1;
      const r = t * 1.65;
      d.position.set(Math.cos(angle) * r, 2.25 + Math.sin(t * Math.PI) * 1.15 - t * 1.5, Math.sin(angle) * r);
    }

    // Summit crown spin
    if (this.world.crownMesh) {
      this.world.crownMesh.rotation.y += dt * 1.2;
      this.world.crownMesh.position.y = 2.65 + Math.sin(this.elapsed * 2.5) * 0.22;
    }
  }

  private updateLocalPlayer(dt: number, now: number) {
    // Camera keyboard rotation Q/E
    if (this.keys.has('KeyQ')) this.camYaw += dt * 2.1;
    if (this.keys.has('KeyE')) this.camYaw -= dt * 2.1;

    // Movement input relative to camera yaw
    let inF = 0;
    let inR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inR -= 1;

    if (Math.abs(this.joyX) > 0.08 || Math.abs(this.joyY) > 0.08) {
      inR += this.joyX;
      inF -= this.joyY;
    }

    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    _v1.set(0, 0, 0).addScaledVector(_forward, inF).addScaledVector(_right, inR);
    const inputLen = _v1.length();
    const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const maxSpeed = isSprinting ? 14.2 : 9.8;

    if (inputLen > 0.02) {
      _v1.normalize();
      const targetVx = _v1.x * maxSpeed * Math.min(1, inputLen);
      const targetVz = _v1.z * maxSpeed * Math.min(1, inputLen);
      const accel = this.selfGrounded ? 18 : 9;
      this.selfVel.x = THREE.MathUtils.damp(this.selfVel.x, targetVx, accel, dt);
      this.selfVel.z = THREE.MathUtils.damp(this.selfVel.z, targetVz, accel, dt);
      const targetYaw = Math.atan2(_v1.x, _v1.z);
      let diff = targetYaw - this.selfYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.selfYaw += diff * Math.min(1, dt * 14);
      this.selfMoving = true;
      // Moving cancels emote
      if (this.selfEmote && Date.now() < this.selfEmoteUntil) {
        this.selfEmote = null;
      }
    } else {
      const friction = this.selfGrounded ? 16 : 5;
      this.selfVel.x = THREE.MathUtils.damp(this.selfVel.x, 0, friction, dt);
      this.selfVel.z = THREE.MathUtils.damp(this.selfVel.z, 0, friction, dt);
      this.selfMoving = Math.hypot(this.selfVel.x, this.selfVel.z) > 0.6;
    }

    // Coyote time & jump buffer
    if (this.selfGrounded) this.coyoteTimer = 0.13;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.selfVel.y = 14.5;
      this.selfGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.selfEmote = null;
      sfx.jump();
    }

    // Gravity
    this.selfVel.y -= 34 * dt;
    if (this.selfVel.y < -38) this.selfVel.y = -38;

    const wasGrounded = this.selfGrounded;
    const prevY = this.selfPos.y;

    this.selfPos.x += this.selfVel.x * dt;
    this.selfPos.z += this.selfVel.z * dt;
    this.selfPos.y += this.selfVel.y * dt;

    // Collide with static/moving platforms + placed blocks
    const radius = 0.52;
    let landedOn: { p?: PlatformDef; block?: PlacedBlock } | null = null;
    this.selfGrounded = false;

    const checkBox = (bx: number, by: number, bz: number, bw: number, bh: number, bd: number, platform?: PlatformDef, block?: PlacedBlock) => {
      const halfW = bw / 2 + radius;
      const halfD = bd / 2 + radius;
      const top = by + bh / 2;
      const bottom = by - bh / 2;

      if (Math.abs(this.selfPos.x - bx) > halfW || Math.abs(this.selfPos.z - bz) > halfD) return;

      // Landing on top surface
      if (this.selfVel.y <= 0 && prevY >= top - 0.55 && this.selfPos.y <= top + 0.06) {
        this.selfPos.y = top;
        this.selfVel.y = 0;
        this.selfGrounded = true;
        landedOn = { p: platform, block };
        return;
      }

      // Simple horizontal push-out if inside vertical body span
      if (this.selfPos.y < top - 0.35 && this.selfPos.y + 2.8 > bottom) {
        const overlapX = halfW - Math.abs(this.selfPos.x - bx);
        const overlapZ = halfD - Math.abs(this.selfPos.z - bz);
        if (overlapX < overlapZ) {
          this.selfPos.x += this.selfPos.x > bx ? overlapX : -overlapX;
          this.selfVel.x = 0;
        } else {
          this.selfPos.z += this.selfPos.z > bz ? overlapZ : -overlapZ;
          this.selfVel.z = 0;
        }
      }
    };

    for (const p of this.currentMap.platforms) {
      let cx = p.x;
      let cy = p.y;
      let cz = p.z;
      if (p.kind === 'moving') {
        const off = getMovingPlatformOffset(p, this.elapsed);
        const prevOff = this.prevPlatformOffsets.get(p.id);
        cx += off.dx;
        cy += off.dy;
        cz += off.dz;
        // Carry player if standing on this moving platform
        if (
          prevOff &&
          wasGrounded &&
          Math.abs(this.selfPos.x - (p.x + prevOff.dx)) <= p.w / 2 + radius &&
          Math.abs(this.selfPos.z - (p.z + prevOff.dz)) <= p.d / 2 + radius &&
          Math.abs(this.selfPos.y - (p.y + prevOff.dy + p.h / 2)) < 0.45
        ) {
          this.selfPos.x += off.dx - prevOff.dx;
          this.selfPos.z += off.dz - prevOff.dz;
        }
        this.prevPlatformOffsets.set(p.id, off);
      }
      checkBox(cx, cy, cz, p.w, p.h, p.d, p, undefined);
    }

    for (const b of this.blockData.values()) {
      checkBox(b.x, b.y, b.z, BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE, undefined, b);
    }

    // Trigger landing squash & special tile interactions
    if (this.selfGrounded && !wasGrounded) {
      this.selfRig.landSquash = 0.85;
    }

    if (landedOn) {
      const hitP = (landedOn as { p?: PlatformDef }).p;
      const hitB = (landedOn as { block?: PlacedBlock }).block;

      if (hitP?.kind === 'lava' || hitB?.material === 'lava') {
        this.resetToCheckpoint();
        this.callbacks.onToast('Oops! Back to your checkpoint.');
      } else if (hitP?.kind === 'bounce' || hitB?.material === 'bounce') {
        this.selfVel.y = 22.5;
        this.selfGrounded = false;
        sfx.bounce();
      } else if (hitP?.kind === 'checkpoint' && hitP.checkpointIndex !== undefined) {
        if (hitP.checkpointIndex > this.currentCheckpoint) {
          this.currentCheckpoint = hitP.checkpointIndex;
          this.spawnPos.set(hitP.x, hitP.y + hitP.h / 2 + 1, hitP.z);
          sfx.checkpoint();
          this.callbacks.onCheckpoint(hitP.checkpointIndex, hitP.label || `Stage ${hitP.checkpointIndex}`);
        }
      } else if (hitP?.kind === 'finish') {
        if (now - this.lastFinishAt > 4000) {
          this.lastFinishAt = now;
          sfx.win();
          this.spawnCelebration(this.selfPos);
          this.currentCheckpoint = 0;
          this.spawnPos.set(this.currentMap.spawn.x, this.currentMap.spawn.y, this.currentMap.spawn.z);
          this.callbacks.onFinish();
        }
      }
    }

    // Coin collection check
    for (const c of this.currentMap.coins) {
      if (this.collectedCoins.has(c.id)) continue;
      const dist = Math.hypot(this.selfPos.x - c.x, this.selfPos.y + 1.2 - c.y, this.selfPos.z - c.z);
      if (dist < 1.95) {
        this.setCoinCollected(c.id, true);
        sfx.coin();
        this.callbacks.onCoinCollect(c.id);
      }
    }

    // Fall into ocean respawn
    if (this.selfPos.y < this.currentMap.fallRespawnY) {
      this.resetToCheckpoint();
    }

    // Keep player within generous ocean bounds
    this.selfPos.x = THREE.MathUtils.clamp(this.selfPos.x, -72, 72);
    this.selfPos.z = THREE.MathUtils.clamp(this.selfPos.z, -72, 72);

    // Apply transform & animation
    this.selfRig.root.position.copy(this.selfPos);
    this.selfRig.root.rotation.y = this.selfYaw;
    const activeEmote = this.selfEmote && Date.now() < this.selfEmoteUntil ? this.selfEmote : null;
    if (!activeEmote) this.selfEmote = null;
    this.selfRig.animate(dt, this.selfMoving, this.selfGrounded, this.selfVel.y, activeEmote);

    // Smooth third-person camera tracking
    _camTarget.set(this.selfPos.x, this.selfPos.y + 2.4, this.selfPos.z);
    this.camLookPos.x = THREE.MathUtils.damp(this.camLookPos.x, _camTarget.x, 12, dt);
    this.camLookPos.y = THREE.MathUtils.damp(this.camLookPos.y, _camTarget.y, 10, dt);
    this.camLookPos.z = THREE.MathUtils.damp(this.camLookPos.z, _camTarget.z, 12, dt);

    const horiz = Math.cos(this.camPitch) * this.camDist;
    _camDesired.set(
      this.camLookPos.x + Math.sin(this.camYaw) * horiz,
      this.camLookPos.y + Math.sin(this.camPitch) * this.camDist,
      this.camLookPos.z + Math.cos(this.camYaw) * horiz,
    );
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 14, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.max(0.6, _camDesired.y), 14, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 14, dt);
    this.camera.lookAt(this.camLookPos);

    // Throttled network movement emit (~20Hz)
    if (now - this.lastMoveEmitAt > 50) {
      this.lastMoveEmitAt = now;
      this.callbacks.onMoveEmit(
        { x: this.selfPos.x, y: this.selfPos.y, z: this.selfPos.z },
        this.selfYaw,
        this.selfVel.y,
        this.selfMoving,
        this.selfGrounded,
      );
    }
  }

  private updateRemotePlayers(dt: number) {
    const nowMs = Date.now();
    for (const r of this.remotes.values()) {
      r.rig.root.position.x = THREE.MathUtils.damp(r.rig.root.position.x, r.targetPos.x, 12, dt);
      r.rig.root.position.y = THREE.MathUtils.damp(r.rig.root.position.y, r.targetPos.y, 12, dt);
      r.rig.root.position.z = THREE.MathUtils.damp(r.rig.root.position.z, r.targetPos.z, 12, dt);

      let diff = r.targetYaw - r.rig.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.rig.root.rotation.y += diff * Math.min(1, dt * 12);

      const emote = r.state.emote && nowMs < r.state.emoteUntil ? r.state.emote : null;
      r.rig.animate(dt, r.state.moving, r.state.grounded, r.state.vy, emote);
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.finishParticles.length - 1; i >= 0; i--) {
      const p = this.finishParticles[i];
      p.life -= dt;
      p.vel.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 5;
      p.mesh.rotation.y += dt * 4;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.finishParticles.splice(i, 1);
      }
    }
  }

  private emitNameplates() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const nowMs = Date.now();
    const out: NameplateProjection[] = [];

    const project = (id: string, name: string, pos: THREE.Vector3, isSelf: boolean, bubble: string | null, bubbleUntil: number) => {
      _v2.set(pos.x, pos.y + 3.9, pos.z);
      _v2.project(this.camera);
      const visible = _v2.z >= -1 && _v2.z <= 1 && _v2.x >= -1.15 && _v2.x <= 1.15 && _v2.y >= -1.15 && _v2.y <= 1.15;
      out.push({
        id,
        name,
        x: (_v2.x * 0.5 + 0.5) * w,
        y: (-_v2.y * 0.5 + 0.5) * h,
        visible,
        isSelf,
        bubble: bubble && nowMs < bubbleUntil ? bubble : undefined,
      });
    };

    if (this.selfId) {
      project(this.selfId, this.selfName, this.selfPos, true, this.selfBubble, this.selfBubbleUntil);
    }
    for (const [id, r] of this.remotes.entries()) {
      project(id, r.state.name, r.rig.root.position, false, r.bubbleText, r.bubbleUntil);
    }

    this.callbacks.onNameplates(out);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.selfRig.dispose();
    for (const r of this.remotes.values()) r.rig.dispose();
    this.remotes.clear();
    this.clearBlocksLocal();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
