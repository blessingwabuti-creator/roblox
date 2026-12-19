import * as THREE from 'three';
import type { MapDefinition, PlacedBlock, PlatformDef, PropDef, TreeDef } from '../../shared/types.ts';
import { BLOCK_SIZE } from '../../shared/types.ts';
import { getNBucksTexture, getSignTexture, getSkyTexture, getTiledTexture } from './textures.ts';

export interface BuiltWorld {
  group: THREE.Group;
  movingPlatformMeshes: { def: PlatformDef; mesh: THREE.Mesh }[];
  coinMeshes: Map<string, THREE.Group>;
  clouds: { group: THREE.Group; speed: number; range: number }[];
  waterMesh: THREE.Mesh;
  fountainDrops: THREE.Mesh[];
  crownMesh: THREE.Group | null;
  checkpointRings: Map<number, THREE.Mesh>;
  raycastTargets: THREE.Object3D[];
}

function buildTree(t: TreeDef): THREE.Group {
  const g = new THREE.Group();
  const s = t.scale ?? 1;

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.88, metalness: 0.02 });
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.9), trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Root flares for grounded look
  const rootFl = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.3), trunkMat);
  rootFl.position.y = 0.2;
  g.add(rootFl);

  if (t.variant === 'pine') {
    const greens = ['#15803d', '#16a34a', '#22c55e'];
    for (let i = 0; i < 3; i++) {
      const w = 3.2 - i * 0.78;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(w, 1.35, w),
        new THREE.MeshStandardMaterial({ color: greens[i], roughness: 0.78, metalness: 0.02 }),
      );
      tier.position.y = 2.8 + i * 1.15;
      tier.castShadow = true;
      tier.receiveShadow = true;
      g.add(tier);
    }
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.8, 0.9),
      new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.75 }),
    );
    tip.position.y = 6.0;
    g.add(tip);
  } else {
    const leafMat1 = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.78 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.74 });
    const baseCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 3.2), leafMat1);
    baseCanopy.position.y = 3.6;
    baseCanopy.castShadow = true;
    baseCanopy.receiveShadow = true;
    const topCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.2, 2.3), leafMat2);
    topCanopy.position.y = 4.9;
    topCanopy.castShadow = true;
    g.add(baseCanopy, topCanopy);
  }

  g.position.set(t.x, t.y, t.z);
  g.scale.setScalar(s);
  return g;
}

function buildProp(p: PropDef, maxAniso: number, fountainDrops: THREE.Mesh[]): { group: THREE.Group; crown?: THREE.Group } {
  const g = new THREE.Group();
  let crown: THREE.Group | undefined;

  if (p.kind === 'arch') {
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 });
    for (const sx of [-3.2, 3.2]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), accentMat);
      base.position.set(sx, 0.4, 0);
      base.castShadow = true;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.76, 4.4, 0.76), pillarMat);
      col.position.set(sx, 2.9, 0);
      col.castShadow = true;
      g.add(base, col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.9, 0.65), accentMat);
    beam.position.set(0, 5.2, 0);
    beam.castShadow = true;
    g.add(beam);

    const signTex = getSignTexture('BLOX', 'PLAY · BUILD · RACE', '#16a34a', '#ffffff');
    const faceMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.6), faceMat);
    front.position.set(0, 5.2, 0.35);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.6), faceMat);
    back.position.set(0, 5.2, -0.35);
    back.rotation.y = Math.PI;
    g.add(front, back);
  } else if (p.kind === 'fountain') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.65, 16), stoneMat);
    rim.position.y = 0.32;
    rim.receiveShadow = true;
    rim.castShadow = true;
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
    });
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.56, 16), waterMat);
    water.position.y = 0.36;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.0, 10), stoneMat);
    pillar.position.y = 1.1;
    pillar.castShadow = true;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.55, 0.35, 12), stoneMat);
    bowl.position.y = 2.0;
    bowl.castShadow = true;
    g.add(rim, water, pillar, bowl);

    const dropMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#7dd3fc', emissiveIntensity: 0.35, roughness: 0.1 });
    for (let i = 0; i < 6; i++) {
      const drop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), dropMat);
      drop.userData = { angle: (i / 6) * Math.PI * 2, phase: i / 6 };
      g.add(drop);
      fountainDrops.push(drop);
    }
  } else if (p.kind === 'house') {
    const wallColor = p.color ?? '#ef4444';
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 4.2, 5.4),
      new THREE.MeshStandardMaterial({
        map: getTiledTexture('studs', 3, 2, maxAniso),
        color: '#f8fafc',
        roughness: 0.65,
      }),
    );
    walls.position.y = 2.1;
    walls.castShadow = true;
    walls.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5.2, 2.6, 4),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.55 }),
    );
    roof.position.y = 5.4;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 2.2, 0.16),
      new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.78 }),
    );
    door.position.set(0, 1.1, 2.72);
    const winMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#e0f2fe', emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.2 });
    for (const wx of [-1.85, 1.85]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.14), winMat);
      win.position.set(wx, 2.4, 2.72);
      g.add(win);
    }
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.8, 0.9),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.85 }),
    );
    chimney.position.set(1.5, 5.3, -1.0);
    g.add(walls, roof, door, chimney);
  } else if (p.kind === 'stall') {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#b47b47', roughness: 0.82 });
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 1.6), woodMat);
    counter.position.y = 0.55;
    counter.castShadow = true;
    g.add(counter);
    for (const sx of [-1.9, 1.9]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.24), woodMat);
      post.position.set(sx, 1.5, 0.55);
      post.castShadow = true;
      const postB = post.clone();
      postB.position.z = -0.55;
      g.add(post, postB);
    }
    const stripeCount = 5;
    for (let i = 0; i < stripeCount; i++) {
      const aw = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.22, 2.3),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? p.color ?? '#f59e0b' : '#ffffff', roughness: 0.65 }),
      );
      aw.position.set(-1.84 + i * 0.92, 3.05, 0.08);
      aw.rotation.x = 0.18;
      aw.castShadow = true;
      g.add(aw);
    }
  } else if (p.kind === 'bench') {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.6 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.82), woodMat);
    seat.position.y = 0.55;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.16), woodMat);
    back.position.set(0, 0.98, -0.34);
    back.castShadow = true;
    for (const lx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.72), ironMat);
      leg.position.set(lx, 0.275, 0);
      g.add(leg);
    }
    g.add(seat, back);
  } else if (p.kind === 'lamp') {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.4, 8), poleMat);
    base.position.y = 0.2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.8, 8), poleMat);
    pole.position.y = 2.1;
    pole.castShadow = true;
    const globe = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.55, 0.55),
      new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.65, roughness: 0.2 }),
    );
    globe.position.y = 4.15;
    g.add(base, pole, globe);
  } else if (p.kind === 'flower') {
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.55, 0.14),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.8 }),
    );
    stem.position.y = 0.275;
    const blossom = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.28, 0.52),
      new THREE.MeshStandardMaterial({ color: p.color ?? '#facc15', roughness: 0.6 }),
    );
    blossom.position.y = 0.62;
    g.add(stem, blossom);
  } else if (p.kind === 'rock') {
    const mat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.9 });
    const a = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), mat);
    a.position.y = 0.5;
    a.scale.set(1.2, 0.7, 1.0);
    a.castShadow = true;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), mat);
    b.position.set(0.75, 0.35, 0.45);
    g.add(a, b);
    g.scale.setScalar(p.scale ?? 1);
  } else if (p.kind === 'crown_pedestal') {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.4, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4, metalness: 0.1 }),
    );
    ped.position.y = 0.7;
    ped.castShadow = true;
    g.add(ped);

    const cGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.22, metalness: 0.9, emissive: '#ca8a04', emissiveIntensity: 0.2 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.78, 0.42, 8), goldMat);
    cGroup.add(base);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 4), goldMat);
      tip.position.set(Math.cos(ang) * 0.65, 0.45, Math.sin(ang) * 0.65);
      cGroup.add(tip);
    }
    cGroup.position.y = 2.6;
    g.add(cGroup);
    crown = cGroup;
  } else if (p.kind === 'sign_obby' || p.kind === 'sign_build') {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.2, 0.24),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 }),
    );
    post.position.y = 1.1;
    post.castShadow = true;
    const isObby = p.kind === 'sign_obby';
    const tex = getSignTexture(
      isObby ? 'SKY OBBY →' : '← BUILD ZONE',
      isObby ? 'RACE TO THE CROWN' : 'PRESS B TO BUILD',
      isObby ? '#f59e0b' : '#2563eb',
      '#ffffff',
    );
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.3, 0.18),
      [
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }),
      ],
    );
    board.position.y = 2.25;
    board.castShadow = true;
    g.add(post, board);
  }

  g.position.set(p.x, p.y, p.z);
  if (p.rotY) g.rotation.y = p.rotY;
  return { group: g, crown };
}

function createCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    metalness: 0.85,
    roughness: 0.18,
    emissive: '#16a34a',
    emissiveIntensity: 0.2,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: getNBucksTexture(),
    metalness: 0.45,
    roughness: 0.24,
    emissive: '#16a34a',
    emissiveIntensity: 0.22,
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 20), [rimMat, faceMat, faceMat]);
  coin.rotation.z = Math.PI / 2;
  coin.castShadow = true;
  g.add(coin);
  return g;
}

export function buildWorld(map: MapDefinition, maxAniso: number): BuiltWorld {
  const group = new THREE.Group();
  const movingPlatformMeshes: { def: PlatformDef; mesh: THREE.Mesh }[] = [];
  const coinMeshes = new Map<string, THREE.Group>();
  const clouds: { group: THREE.Group; speed: number; range: number }[] = [];
  const fountainDrops: THREE.Mesh[] = [];
  const checkpointRings = new Map<number, THREE.Mesh>();
  const raycastTargets: THREE.Object3D[] = [];
  let crownMesh: THREE.Group | null = null;

  // Sky gradient dome
  const skyGeo = new THREE.SphereGeometry(210, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: getSkyTexture(map.skyTop, map.skyHorizon), side: THREE.BackSide, fog: false });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // Crisp shimmering ocean extending to horizon fog
  const waterGeo = new THREE.PlaneGeometry(420, 420);
  const isSkyWorld =
    map.id === 'obby' || map.id === 'speed' || map.id === 'candy' || map.id === 'arena';
  const waterColor =
    map.id === 'lava'
      ? '#ea580c'
      : map.id === 'space'
        ? '#1e1b4b'
        : map.id === 'candy'
          ? '#fbcfe8'
          : isSkyWorld
            ? '#7dd3fc'
            : '#0ea5e9';
  const waterMat = new THREE.MeshStandardMaterial({
    color: waterColor,
    roughness: map.id === 'lava' ? 0.45 : 0.22,
    metalness: 0.12,
    transparent: true,
    opacity: isSkyWorld ? 0.55 : map.id === 'space' ? 0.72 : 0.88,
    emissive: map.id === 'lava' ? '#c2410c' : '#000000',
    emissiveIntensity: map.id === 'lava' ? 0.35 : 0,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = map.waterY;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Platforms
  for (const p of map.platforms) {
    const repX = Math.max(1, p.w / (p.texture === 'grid' ? 2 : 4));
    const repZ = Math.max(1, p.d / (p.texture === 'grid' ? 2 : 4));
    const geo = new THREE.BoxGeometry(p.w, p.h, p.d);
    const topTex = p.texture ? getTiledTexture(p.texture, repX, repZ, maxAniso) : null;
    const isLava = p.kind === 'lava';
    const isBounce = p.kind === 'bounce';
    const topColor = p.texture === 'grass' || p.texture === 'sand' || p.texture === 'stone' || p.texture === 'checkered' || p.texture === 'grid' || p.texture === 'gold' || p.texture === 'bounce'
      ? '#ffffff'
      : p.color;

    const topMat = new THREE.MeshStandardMaterial({
      color: topColor,
      map: topTex,
      roughness: isLava ? 0.35 : p.texture === 'gold' ? 0.25 : 0.62,
      metalness: p.texture === 'gold' ? 0.72 : 0.04,
      emissive: isLava ? '#ef4444' : isBounce ? '#65a30d' : '#000000',
      emissiveIntensity: isLava ? 0.55 : isBounce ? 0.22 : 0,
    });

    const sideColor = p.texture === 'grass' ? '#8b5e34' : p.texture === 'grid' ? '#cbd5e1' : p.color;
    const sideMat = new THREE.MeshStandardMaterial({
      color: sideColor,
      roughness: 0.78,
      metalness: p.texture === 'gold' ? 0.6 : 0.02,
      emissive: isLava ? '#ea580c' : '#000000',
      emissiveIntensity: isLava ? 0.35 : 0,
    });

    const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    mesh.position.set(p.x, p.y, p.z);
    mesh.receiveShadow = true;
    mesh.castShadow = p.h >= 0.4;
    mesh.userData = { isBuildSurface: true, platformId: p.id };
    group.add(mesh);

    if (p.kind !== 'lava') {
      raycastTargets.push(mesh);
    }

    if (p.kind === 'moving') {
      movingPlatformMeshes.push({ def: p, mesh });
    }

    if ((p.kind === 'checkpoint' || p.kind === 'finish') && p.checkpointIndex !== undefined) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(Math.min(p.w, p.d) * 0.42, 0.14, 8, 28),
        new THREE.MeshStandardMaterial({
          color: p.kind === 'finish' ? '#facc15' : '#38bdf8',
          emissive: p.kind === 'finish' ? '#eab308' : '#0ea5e9',
          emissiveIntensity: 0.45,
          roughness: 0.25,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, p.y + p.h / 2 + 0.08, p.z);
      group.add(ring);
      checkpointRings.set(p.checkpointIndex, ring);
    }
  }

  // Trees
  for (const t of map.trees) {
    group.add(buildTree(t));
  }

  // Props
  for (const p of map.props) {
    const { group: propGroup, crown } = buildProp(p, maxAniso, fountainDrops);
    group.add(propGroup);
    if (crown) crownMesh = crown;
  }

  // Coins
  for (const c of map.coins) {
    const coin = createCoinMesh();
    coin.position.set(c.x, c.y, c.z);
    coin.userData.baseY = c.y;
    group.add(coin);
    coinMeshes.set(c.id, coin);
  }

  // Drifting blocky clouds high in the sky
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0 });
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const w = 6 + (i % 4) * 2.5;
    const puff1 = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, 4.5), cloudMat);
    const puff2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 1.8, 3.6), cloudMat);
    puff2.position.set(w * 0.14, 1.6, 0);
    cg.add(puff1, puff2);
    cg.position.set((Math.sin(i * 1.9) * 85), 32 + (i % 4) * 4.5, Math.cos(i * 2.3) * 85);
    group.add(cg);
    clouds.push({ group: cg, speed: 0.9 + (i % 4) * 0.35, range: 110 });
  }

  return {
    group,
    movingPlatformMeshes,
    coinMeshes,
    clouds,
    waterMesh,
    fountainDrops,
    crownMesh,
    checkpointRings,
    raycastTargets,
  };
}

export function createPlacedBlockMesh(block: PlacedBlock, maxAniso: number): THREE.Mesh {
  const geo = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
  const isGlass = block.material === 'glass';
  const isLava = block.material === 'lava';
  const isBounce = block.material === 'bounce';
  const isGold = block.material === 'gold';

  const texKind =
    block.material === 'grass'
      ? 'grass'
      : block.material === 'brick'
        ? 'brick'
        : block.material === 'wood'
          ? 'wood'
          : block.material === 'stone'
            ? 'stone'
            : block.material === 'lava'
              ? 'lava'
              : block.material === 'bounce'
                ? 'bounce'
                : block.material === 'gold'
                  ? 'gold'
                  : 'studs';

  const tex = isGlass ? null : getTiledTexture(texKind, 1, 1, maxAniso);
  const mat = new THREE.MeshStandardMaterial({
    color: texKind === 'grass' || texKind === 'bounce' || texKind === 'gold' || texKind === 'stone' || texKind === 'wood' || texKind === 'brick' ? '#ffffff' : block.color,
    map: tex,
    roughness: isGlass ? 0.08 : isGold ? 0.24 : 0.58,
    metalness: isGold ? 0.78 : isGlass ? 0.1 : 0.04,
    transparent: isGlass,
    opacity: isGlass ? 0.45 : 1,
    emissive: isLava ? '#ef4444' : isBounce ? '#65a30d' : '#000000',
    emissiveIntensity: isLava ? 0.5 : isBounce ? 0.18 : 0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(block.x, block.y, block.z);
  mesh.castShadow = !isGlass;
  mesh.receiveShadow = true;
  mesh.userData = { isPlacedBlock: true, blockId: block.id, isBuildSurface: true };
  return mesh;
}
