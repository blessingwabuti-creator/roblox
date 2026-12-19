import * as THREE from 'three';
import type {
  AvatarConfig,
  BackAccessoryId,
  EmoteId,
  HairStyle,
  HatStyle,
} from '../../shared/types.ts';
import {
  getContactShadowTexture,
  getFaceTexture,
  getPantsTexture,
  getShirtTexture,
} from './textures.ts';

const customTexCache = new Map<string, THREE.CanvasTexture>();

function getCustomClothingTexture(dataUrl: string, onReady?: (tex: THREE.CanvasTexture) => void): THREE.CanvasTexture | null {
  const existing = customTexCache.get(dataUrl);
  if (existing) return existing;
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return null;
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    customTexCache.set(dataUrl, tex);
    onReady?.(tex);
  };
  img.src = dataUrl;
  return null;
}

export interface AvatarRig {
  root: THREE.Group;
  body: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  hatGroup: THREE.Group;
  hairGroup: THREE.Group;
  backGroup: THREE.Group;
  shadow: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  shirtFrontMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  walkPhase: number;
  emotePhase: number;
  landSquash: number;
  config: AvatarConfig;
  updateConfig: (cfg: AvatarConfig) => void;
  animate: (dt: number, moving: boolean, grounded: boolean, vy: number, emote: EmoteId | null) => void;
  dispose: () => void;
}

function buildHair(style: HairStyle, hairColor: string): THREE.Group {
  const g = new THREE.Group();
  if (style === 'none') return g;
  const mat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.72, metalness: 0.04 });

  if (style === 'spikes') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.9), mat);
    cap.position.y = 0.36;
    cap.castShadow = true;
    g.add(cap);
    const spikes = [
      [-0.25, 0.56, 0.12, 0.22],
      [0.05, 0.62, 0.04, -0.1],
      [0.28, 0.54, 0.14, -0.28],
      [-0.12, 0.54, -0.22, 0.15],
      [0.2, 0.52, -0.2, -0.18],
    ];
    for (const [x, y, z, rz] of spikes) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), mat);
      sp.position.set(x, y, z);
      sp.rotation.z = rz;
      sp.castShadow = true;
      g.add(sp);
    }
  } else if (style === 'afro') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.64, 14, 12), mat);
    puff.position.set(0, 0.32, -0.06);
    puff.scale.set(1.06, 0.92, 1.0);
    puff.castShadow = true;
    g.add(puff);
  } else if (style === 'bob') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.26, 0.94), mat);
    top.position.y = 0.36;
    top.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.86, 0.24), mat);
    back.position.set(0, -0.04, -0.38);
    back.castShadow = true;
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.78), mat);
    left.position.set(-0.44, 0.02, -0.02);
    const right = left.clone();
    right.position.x = 0.44;
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.14), mat);
    bangs.position.set(0, 0.28, 0.42);
    g.add(top, back, left, right, bangs);
  } else if (style === 'swoop') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.92), mat);
    top.position.y = 0.36;
    const wave = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.24, 0.44), mat);
    wave.position.set(0.08, 0.42, 0.34);
    wave.rotation.z = -0.18;
    wave.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.22), mat);
    back.position.set(0, 0.06, -0.36);
    g.add(top, wave, back);
  } else if (style === 'puffs') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.9), mat);
    top.position.y = 0.36;
    const leftP = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mat);
    leftP.position.set(-0.56, 0.48, -0.08);
    leftP.castShadow = true;
    const rightP = leftP.clone();
    rightP.position.x = 0.56;
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.14), mat);
    bangs.position.set(0, 0.28, 0.41);
    g.add(top, leftP, rightP, bangs);
  }

  return g;
}

function buildHat(style: HatStyle, accentColor: string): THREE.Group {
  const g = new THREE.Group();
  if (style === 'none') return g;
  const metalMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.24, metalness: 0.86 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, metalness: 0.05 });

  if (style === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.62, metalness: 0.02 });
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.34, 0.94), capMat);
    crown.position.y = 0.45;
    crown.castShadow = true;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.09, 0.54), capMat);
    brim.position.set(0, 0.31, 0.54);
    brim.castShadow = true;
    const button = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }));
    button.position.y = 0.65;
    g.add(crown, brim, button);
  } else if (style === 'crown') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.92), metalMat);
    base.position.y = 0.48;
    base.castShadow = true;
    g.add(base);
    const pointOffsets = [
      [-0.36, 0.36],
      [0, 0.36],
      [0.36, 0.36],
      [-0.36, -0.36],
      [0, -0.36],
      [0.36, -0.36],
      [-0.36, 0],
      [0.36, 0],
    ];
    for (const [px, pz] of pointOffsets) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 4), metalMat);
      spire.position.set(px, 0.74, pz);
      spire.rotation.y = Math.PI / 4;
      g.add(spire);
    }
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.15, metalness: 0.2, emissive: '#991b1b', emissiveIntensity: 0.35 }),
    );
    gem.position.set(0, 0.5, 0.48);
    g.add(gem);
  } else if (style === 'wizard') {
    const wizMat = new THREE.MeshStandardMaterial({ color: '#4338ca', roughness: 0.68, metalness: 0.05 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.1, 16), wizMat);
    brim.position.y = 0.4;
    brim.castShadow = true;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.05, 12), wizMat);
    cone.position.set(0, 0.94, -0.04);
    cone.rotation.x = -0.14;
    cone.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 20), metalMat);
    band.position.y = 0.48;
    band.rotation.x = Math.PI / 2;
    g.add(brim, cone, band);
  } else if (style === 'headphones') {
    const earMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.35, metalness: 0.45 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.06, 8, 20, Math.PI), darkMat);
    band.position.y = 0.16;
    const leftCup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), earMat);
    leftCup.rotation.z = Math.PI / 2;
    leftCup.position.set(-0.51, 0.02, 0);
    const rightCup = leftCup.clone();
    rightCup.position.x = 0.51;
    g.add(band, leftCup, rightCup);
  } else if (style === 'halo') {
    const haloMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#facc15',
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.4,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 10, 24), haloMat);
    ring.position.y = 0.78;
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  } else if (style === 'tophat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.72, 0.09, 16), darkMat);
    brim.position.y = 0.4;
    brim.castShadow = true;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.72, 16), darkMat);
    tube.position.y = 0.78;
    tube.castShadow = true;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.445, 0.445, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 }),
    );
    ribbon.position.y = 0.52;
    g.add(brim, tube, ribbon);
  } else if (style === 'bunny') {
    const outerMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.75 });
    const innerMat = new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.65 });
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.14), outerMat);
      ear.position.set(side * 0.24, 0.78, 0);
      ear.rotation.z = side * -0.1;
      ear.castShadow = true;
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.04), innerMat);
      inner.position.set(side * 0.24, 0.76, 0.07);
      inner.rotation.z = side * -0.1;
      g.add(ear, inner);
    }
  } else if (style === 'viking') {
    const helmMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.35, metalness: 0.78 });
    const hornMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), helmMat);
    dome.position.y = 0.28;
    dome.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 16), metalMat);
    band.position.y = 0.3;
    g.add(dome, band);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 8), hornMat);
      horn.position.set(side * 0.62, 0.54, 0);
      horn.rotation.z = side * -1.05;
      horn.castShadow = true;
      g.add(horn);
    }
  } else if (style === 'cowboy') {
    const brownMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.08, 16), brownMat);
    brim.position.y = 0.38;
    brim.castShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.82), brownMat);
    top.position.y = 0.62;
    top.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.79, 0.12, 0.85),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 }),
    );
    band.position.y = 0.48;
    g.add(brim, top, band);
  } else if (style === 'beanie') {
    const knitMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.88 });
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.96), knitMat);
    cuff.position.y = 0.38;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), knitMat);
    dome.position.y = 0.46;
    dome.castShadow = true;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 }));
    pom.position.y = 0.98;
    g.add(cuff, dome, pom);
  } else if (style === 'astronaut') {
    const shellMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28, metalness: 0.15 });
    const visorMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.08, metalness: 0.85, transparent: true, opacity: 0.82 });
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.0, 1.04), shellMat);
    helmet.position.y = 0.04;
    helmet.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.6, 0.12), visorMat);
    visor.position.set(0, 0.06, 0.5);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.8 }));
    ant.position.set(0.45, 0.65, 0);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.5 }));
    tip.position.set(0.45, 0.92, 0);
    g.add(helmet, visor, ant, tip);
  }

  return g;
}

function buildBackAccessory(style: BackAccessoryId, accentColor: string): THREE.Group {
  const g = new THREE.Group();
  if (style === 'none') return g;
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.2 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.24, metalness: 0.85 });

  if (style === 'backpack') {
    const packMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.72 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.82, 0.34), packMat);
    body.position.set(0, 1.72, -0.45);
    body.castShadow = true;
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.14), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.75 }));
    pocket.position.set(0, 1.54, -0.66);
    g.add(body, pocket);
  } else if (style === 'jetpack') {
    const tankMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.78 });
    const nozzleMat = new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.5, roughness: 0.35 });
    for (const sx of [-0.24, 0.24]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.86, 10), tankMat);
      tank.position.set(sx, 1.76, -0.44);
      tank.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 }));
      cap.position.set(sx, 2.2, -0.44);
      const noz = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 8), nozzleMat);
      noz.position.set(sx, 1.24, -0.44);
      noz.rotation.x = Math.PI;
      g.add(tank, cap, noz);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.18), darkMat);
    bridge.position.set(0, 1.8, -0.34);
    g.add(bridge);
  } else if (style === 'wings') {
    const wingMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55, emissive: '#e0f2fe', emissiveIntensity: 0.2 });
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(side * 0.28, 1.92, -0.36);
      wing.rotation.y = side * -0.42;
      for (let i = 0; i < 3; i++) {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(0.95 - i * 0.2, 0.26, 0.08), wingMat);
        feather.position.set(side * (0.48 - i * 0.08), -i * 0.24, 0);
        feather.rotation.z = side * (0.35 - i * 0.22);
        feather.castShadow = true;
        wing.add(feather);
      }
      g.add(wing);
    }
  } else if (style === 'cape') {
    const capeMat = new THREE.MeshStandardMaterial({ color: accentColor === '#dc2626' ? '#1d4ed8' : '#dc2626', roughness: 0.72, side: THREE.DoubleSide });
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.45, 0.06), capeMat);
    cape.position.set(0, 1.42, -0.42);
    cape.rotation.x = 0.2;
    cape.castShadow = true;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.1), new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.85, roughness: 0.25 }));
    clasp.position.set(0, 2.15, -0.31);
    g.add(cape, clasp);
  } else if (style === 'sword') {
    const hiltMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.8, roughness: 0.28 });
    const sword = new THREE.Group();
    sword.position.set(0, 1.72, -0.4);
    sword.rotation.z = 0.75;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.08), metalMat);
    blade.castShadow = true;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.14), hiltMat);
    guard.position.y = 0.72;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8), darkMat);
    grip.position.y = 0.96;
    sword.add(blade, guard, grip);
    g.add(sword);
  } else if (style === 'guitar') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.32, metalness: 0.25 });
    const neckMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.72 });
    const guitar = new THREE.Group();
    guitar.position.set(0, 1.72, -0.42);
    guitar.rotation.z = -0.68;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14), bodyMat);
    lower.rotation.x = Math.PI / 2;
    lower.position.y = -0.25;
    lower.castShadow = true;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.08), neckMat);
    neck.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.08), darkMat);
    head.position.y = 0.98;
    guitar.add(lower, neck, head);
    g.add(guitar);
  }

  return g;
}

export function createAvatar(config: AvatarConfig): AvatarRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Soft grounded contact shadow plane
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Classic toy-vinyl PBR materials
  const skinMat = new THREE.MeshStandardMaterial({ color: config.skinColor, roughness: 0.42, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: config.shirtColor, roughness: 0.68, metalness: 0.02 });
  const shirtFrontMat = new THREE.MeshStandardMaterial({
    map: getShirtTexture(config.shirtColor, config.shirtStyle),
    roughness: 0.68,
    metalness: 0.02,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: getPantsTexture(config.pantsColor, config.pantsStyle, config.skinColor),
    roughness: 0.74,
    metalness: 0.02,
  });
  if (config.customShirtDataUrl) {
    const cached = getCustomClothingTexture(config.customShirtDataUrl, (tex) => {
      shirtFrontMat.map = tex;
      shirtFrontMat.needsUpdate = true;
    });
    if (cached) shirtFrontMat.map = cached;
  }
  if (config.customPantsDataUrl) {
    const cached = getCustomClothingTexture(config.customPantsDataUrl, (tex) => {
      pantsMat.map = tex;
      pantsMat.needsUpdate = true;
    });
    if (cached) pantsMat.map = cached;
  }
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4, metalness: 0.05 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85, metalness: 0.05 });
  const beltMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6, metalness: 0.2 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: getFaceTexture(config.skinColor, config.face),
    roughness: 0.42,
    metalness: 0.02,
  });

  // Torso
  const torsoMats = [shirtMat, shirtMat, shirtMat, shirtMat, shirtFrontMat, shirtFrontMat];
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.08, 0.58), torsoMats);
  torso.position.y = 1.7;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Belt detail accent
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.6), beltMat);
  belt.position.y = 1.22;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.05), buckleMat);
  buckle.position.set(0, 1.22, 0.31);
  body.add(buckle);

  // Back accessory group attached to body
  let backGroup = buildBackAccessory(config.back, config.shirtColor);
  body.add(backGroup);

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.y = 2.62;
  body.add(headPivot);

  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.84), headMats);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Neck peg
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.18, 10), skinMat);
  neck.position.y = -0.38;
  headPivot.add(neck);

  // Hair & Hat containers
  let hairGroup = buildHair(config.hair, config.hairColor);
  headPivot.add(hairGroup);
  let hatGroup = buildHat(config.hat, config.shirtColor);
  headPivot.add(hatGroup);

  // Arms
  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.74, 2.1, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.44), shirtMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat);
    hand.position.y = -0.72;
    hand.castShadow = true;
    pivot.add(sleeve, hand);
    return pivot;
  };
  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  body.add(leftArmPivot, rightArmPivot);

  // Legs
  const buildLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, 1.15, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.9, 0.5), pantsMat);
    leg.position.y = -0.45;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.2, 0.6), shoeMat);
    shoe.position.set(0, -0.98, 0.05);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.62), soleMat);
    sole.position.set(0, -1.11, 0.05);
    pivot.add(leg, shoe, sole);
    return pivot;
  };
  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  body.add(leftLegPivot, rightLegPivot);

  let currentConfig: AvatarConfig = { ...config };

  const rig: AvatarRig = {
    root,
    body,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    hatGroup,
    hairGroup,
    backGroup,
    shadow,
    skinMat,
    shirtMat,
    shirtFrontMat,
    pantsMat,
    faceMat,
    walkPhase: Math.random() * 10,
    emotePhase: 0,
    landSquash: 0,
    config: currentConfig,
    updateConfig(next: AvatarConfig) {
      const prev = currentConfig;
      currentConfig = { ...next };
      rig.config = currentConfig;

      skinMat.color.set(next.skinColor);
      shirtMat.color.set(next.shirtStyle === 'tux' ? '#0f172a' : next.shirtColor);

      if (next.customShirtDataUrl) {
        const targetUrl = next.customShirtDataUrl;
        const cached = getCustomClothingTexture(targetUrl, (tex) => {
          if (currentConfig.customShirtDataUrl === targetUrl) {
            shirtFrontMat.map = tex;
            shirtFrontMat.needsUpdate = true;
          }
        });
        shirtFrontMat.map = cached ?? getShirtTexture(next.shirtColor, next.shirtStyle);
      } else {
        shirtFrontMat.map = getShirtTexture(next.shirtColor, next.shirtStyle);
      }
      shirtFrontMat.needsUpdate = true;

      if (next.customPantsDataUrl) {
        const targetUrl = next.customPantsDataUrl;
        const cached = getCustomClothingTexture(targetUrl, (tex) => {
          if (currentConfig.customPantsDataUrl === targetUrl) {
            pantsMat.map = tex;
            pantsMat.needsUpdate = true;
          }
        });
        pantsMat.map = cached ?? getPantsTexture(next.pantsColor, next.pantsStyle, next.skinColor);
      } else {
        pantsMat.map = getPantsTexture(next.pantsColor, next.pantsStyle, next.skinColor);
      }
      pantsMat.needsUpdate = true;

      faceMat.map = getFaceTexture(next.skinColor, next.face);
      faceMat.needsUpdate = true;

      if (next.hair !== prev.hair || next.hairColor !== prev.hairColor) {
        headPivot.remove(hairGroup);
        hairGroup = buildHair(next.hair, next.hairColor);
        headPivot.add(hairGroup);
        rig.hairGroup = hairGroup;
      }

      if (next.hat !== prev.hat || next.shirtColor !== prev.shirtColor) {
        headPivot.remove(hatGroup);
        hatGroup = buildHat(next.hat, next.shirtColor);
        headPivot.add(hatGroup);
        rig.hatGroup = hatGroup;
      }

      if (next.back !== prev.back || next.shirtColor !== prev.shirtColor) {
        body.remove(backGroup);
        backGroup = buildBackAccessory(next.back, next.shirtColor);
        body.add(backGroup);
        rig.backGroup = backGroup;
      }
    },
    animate(dt: number, moving: boolean, grounded: boolean, vy: number, emote: EmoteId | null) {
      rig.landSquash = THREE.MathUtils.damp(rig.landSquash, 0, 12, dt);
      const sy = 1 - rig.landSquash * 0.22;
      const sxz = 1 + rig.landSquash * 0.14;
      body.scale.set(sxz, sy, sxz);

      if (emote && !moving) {
        rig.emotePhase += dt * 7;
        const p = rig.emotePhase;
        if (emote === 'wave') {
          rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -2.55, 14, dt);
          rightArmPivot.rotation.z = Math.sin(p * 1.4) * 0.35 + 0.35;
          leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, 0, 10, dt);
          leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, 0, 10, dt);
          headPivot.rotation.z = Math.sin(p * 0.7) * 0.12;
          body.position.y = Math.abs(Math.sin(p * 0.7)) * 0.08;
          return;
        }
        if (emote === 'dance') {
          body.position.y = Math.abs(Math.sin(p * 1.3)) * 0.22;
          body.rotation.y = Math.sin(p * 0.65) * 0.32;
          leftArmPivot.rotation.z = -Math.abs(Math.sin(p * 1.3)) * 0.7 - 0.2;
          rightArmPivot.rotation.z = Math.abs(Math.cos(p * 1.3)) * 0.7 + 0.2;
          leftArmPivot.rotation.x = Math.sin(p * 1.3) * 0.5;
          rightArmPivot.rotation.x = -Math.sin(p * 1.3) * 0.5;
          leftLegPivot.rotation.x = Math.sin(p * 1.3) * 0.3;
          rightLegPivot.rotation.x = -Math.sin(p * 1.3) * 0.3;
          headPivot.rotation.z = Math.sin(p * 0.65) * 0.2;
          return;
        }
        if (emote === 'cheer') {
          body.position.y = Math.abs(Math.sin(p * 1.5)) * 0.38;
          leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, -2.9, 14, dt);
          rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -2.9, 14, dt);
          leftArmPivot.rotation.z = -0.25 - Math.sin(p * 1.5) * 0.15;
          rightArmPivot.rotation.z = 0.25 + Math.sin(p * 1.5) * 0.15;
          leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, 0, 10, dt);
          rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, 0, 10, dt);
          return;
        }
        if (emote === 'spin') {
          body.rotation.y += dt * 11;
          leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, -1.2, 12, dt);
          rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, 1.2, 12, dt);
          body.position.y = Math.abs(Math.sin(p * 0.9)) * 0.2;
          return;
        }
      } else {
        rig.emotePhase = 0;
        body.rotation.y = THREE.MathUtils.damp(body.rotation.y, 0, 10, dt);
        headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, 0, 10, dt);
        leftArmPivot.rotation.z = THREE.MathUtils.damp(leftArmPivot.rotation.z, -0.04, 12, dt);
        rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, 0.04, 12, dt);
      }

      if (!grounded) {
        const armRaise = vy > 0 ? -2.2 : -0.7;
        leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, armRaise, 10, dt);
        rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, armRaise, 10, dt);
        leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, vy > 0 ? -0.35 : 0.25, 10, dt);
        rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, vy > 0 ? 0.35 : -0.25, 10, dt);
        body.position.y = THREE.MathUtils.damp(body.position.y, 0, 10, dt);
        return;
      }

      if (moving) {
        rig.walkPhase += dt * 11.5;
        const swing = Math.sin(rig.walkPhase) * 0.78;
        leftLegPivot.rotation.x = swing;
        rightLegPivot.rotation.x = -swing;
        leftArmPivot.rotation.x = -swing * 0.85;
        rightArmPivot.rotation.x = swing * 0.85;
        body.position.y = Math.abs(Math.cos(rig.walkPhase)) * 0.1;
        headPivot.rotation.x = Math.sin(rig.walkPhase * 2) * 0.04;
      } else {
        rig.walkPhase += dt * 2.1;
        leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, 0, 12, dt);
        rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, 0, 12, dt);
        leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, Math.sin(rig.walkPhase) * 0.06, 8, dt);
        rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, -Math.sin(rig.walkPhase) * 0.06, 8, dt);
        body.position.y = THREE.MathUtils.damp(body.position.y, Math.sin(rig.walkPhase) * 0.03, 8, dt);
        headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, 0, 8, dt);
      }
    },
    dispose() {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      skinMat.dispose();
      shirtMat.dispose();
      shirtFrontMat.dispose();
      pantsMat.dispose();
      shoeMat.dispose();
      soleMat.dispose();
      beltMat.dispose();
      buckleMat.dispose();
      faceMat.dispose();
      shadowMat.dispose();
    },
  };

  return rig;
}
