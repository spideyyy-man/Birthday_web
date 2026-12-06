import * as THREE from 'three';
import type { BirthdayContentConfig } from '../config/birthdayContent';
import { SCENE_THEMES, type SceneId } from '../config/themeTokens';
import type { GiftLifecyclePhase } from '../core/experienceState';
import {
  computeEvidenceScrollState,
  computeGiftScrollState,
  computeLetterChoreography,
  computeStudyScrollState,
  smoothstep,
} from '../core/scrollChoreography';
import {
  createArchivalPaperTexture,
  createBurgundyWallTexture,
  createCabernetVelvetWallTexture,
  createContactShadowTexture,
  createFrostingBumpTexture,
  createHandwrittenNoteTexture,
  createLiveTypewriterPaper,
  createNebulaCloudTexture,
  createNostalgicArchiveBackdropTexture,
  createSoftGlowTexture,
  createTwilightGardenSkyTexture,
  createTypewriterKeycapAtlas,
  createWishPaperTexture,
  createWoodGrainTextures,
} from './proceduralTextures';

export interface SceneInteractionState {
  reducedMotion: boolean;
  // Ch 1 — Synchronized physical typewriter + stamp
  ch1SentenceIndex: number;
  ch1TotalSentences: number;
  ch1VisibleText: string;
  ch1TextOpacity: number;
  ch1KeyPulse: number;
  ch1IsTyping: boolean;
  ch1StampState: 'hidden' | 'dropping' | 'stamped';
  ch1TransitionZoom: boolean;
  // Ch 2 — Evidence Archive
  selectedEvidenceId: string | null;
  // Ch 3 — Character Study
  selectedStarId: string | null;
  discoveredStarIds: string[];
  starConnectionOrder: string[];
  // Ch 4 — Good Wishes (Twilight Garden)
  activeGiftId: string | null;
  giftPhase: GiftLifecyclePhase;
  hoveredGiftId: string | null;
  openedWishIds: string[];
  allWishesExplored: boolean;
  // Ch 5A — Personal Letter (Golden Hour Revelation)
  letterStage: 'sealed' | 'opening' | 'reading';
  letterTypingProgress: number;
  letterExitFolding: boolean;
  // Ch 5B — Birthday Finale
  finaleDiscoveryStage: 'intro' | 'ready' | 'celebrating';
  extinguishedCandles: boolean[];
  celebrationTriggered: boolean;
}

export interface ChapterSceneHandle {
  sceneId: SceneId;
  root: THREE.Group;
  interactables: THREE.Object3D[];
  defaultFov: number;
  update: (
    elapsed: number,
    delta: number,
    state: SceneInteractionState,
    camera: THREE.PerspectiveCamera,
    pointer: { x: number; y: number },
    scrollProgress: number
  ) => void;
  dispose: () => void;
}

// Reusable scratch math objects (zero GC allocations inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function disposeObjectTree(root: THREE.Object3D, extraTextures: THREE.Texture[] = []): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();

  extraTextures.forEach((t) => {
    if (!disposedTex.has(t)) {
      disposedTex.add(t);
      t.dispose();
    }
  });

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine || (obj as THREE.Sprite).isSprite) {
      const m = obj as THREE.Mesh;
      if (m.geometry && !disposedGeos.has(m.geometry)) {
        disposedGeos.add(m.geometry);
        m.geometry.dispose();
      }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (!mat || disposedMats.has(mat)) return;
        disposedMats.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        [std.map, std.bumpMap, std.roughnessMap, std.normalMap, std.emissiveMap].forEach((t) => {
          if (t && !disposedTex.has(t)) {
            disposedTex.add(t);
            t.dispose();
          }
        });
        mat.dispose();
      });
    }
  });
}

function addContactShadow(
  parent: THREE.Object3D,
  radius: number,
  y: number,
  texture: THREE.CanvasTexture
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

/* ============================================================================
 * ENVIRONMENT 1 — INVESTIGATION ROOM
 * Palette: Dark Walnut #211A1B · Deep Burgundy #542D35 · Vintage Red #A34F46
 *          Antique Brass #C29A65 · Paper Cream #E8DCC7
 * Physical typewriter with live CanvasTexture paper, depressing keys, and
 * physical descending wooden/brass rubber APPROVED stamp.
 * ========================================================================== */
function buildChapter1Scene(
  content: BirthdayContentConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ChapterSceneHandle {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];

  const wood = createWoodGrainTextures(maxAnisotropy);
  const wallTex = createBurgundyWallTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const livePaper = createLiveTypewriterPaper(maxAnisotropy);
  textures.push(wood.map, wood.bumpMap, wallTex, shadowTex, livePaper.texture);

  // Rich moody detective office lighting (no milky washout)
  const hemi = new THREE.HemisphereLight(0xf3dec0, 0x1a0c10, 0.42);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffd796, 1.55);
  keyLight.position.set(-2.2, 5.2, 4.2);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  root.add(keyLight);

  const lampPoint = new THREE.PointLight(0xffbe62, 11.4, 10, 1.6);
  lampPoint.position.set(-1.6, 2.35, 0.35);
  root.add(lampPoint);

  // Subtle brass accent light that awakens over the physical Evidence Case File after approval
  const caseFileLight = new THREE.PointLight(0xe5b869, 0, 3.6, 1.8);
  caseFileLight.position.set(1.78, 2.08, 0.42);
  root.add(caseFileLight);

  const rimLight = new THREE.DirectionalLight(0x702235, 0.95);
  rimLight.position.set(4.2, 3.6, -3.5);
  root.add(rimLight);

  // Room architecture: Rich Deep Burgundy paneled office wall + Dark Walnut floor
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.04,
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 11), wallMat);
  backWall.position.set(0, 4.2, -3.6);
  backWall.receiveShadow = true;
  root.add(backWall);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd09e48,
    metalness: 0.88,
    roughness: 0.22,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb8bec6,
    metalness: 0.82,
    roughness: 0.26,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    bumpMap: wood.bumpMap,
    bumpScale: 0.024,
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.08,
  });

  const trimRail = new THREE.Mesh(new THREE.BoxGeometry(20, 0.075, 0.1), brassMat);
  trimRail.position.set(0, 2.32, -3.52);
  root.add(trimRail);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 22),
    new THREE.MeshStandardMaterial({ color: 0x170e10, roughness: 0.86, metalness: 0.05 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // Executive Walnut Desk (grounded at y=0)
  const deskGroup = new THREE.Group();
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 2.7), darkWoodMat);
  deskTop.position.set(0, 1.16, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  // Rich Deep Oxblood Burgundy leather desk blotter with brass corner trim
  const blotter = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.028, 1.75),
    new THREE.MeshStandardMaterial({ color: 0x4b1824, roughness: 0.78, metalness: 0.06 })
  );
  blotter.position.set(0, 1.255, 0.12);
  blotter.receiveShadow = true;
  deskGroup.add(blotter);

  [-2.05, 2.05].forEach((x) => {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.08, 2.2), darkWoodMat);
    ped.position.set(x, 0.54, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    deskGroup.add(ped);

    [0.34, 0.76].forEach((hy) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.06), brassMat);
      handle.position.set(x, hy, 1.13);
      deskGroup.add(handle);
    });
  });
  addContactShadow(deskGroup, 3.6, 0.015, shadowTex);
  root.add(deskGroup);

  const deskY = 1.24;

  // Heirloom Refined Physical Vintage Typewriter (centered hero prop)
  const typewriterGroup = new THREE.Group();
  typewriterGroup.position.set(0.0, deskY + 0.02, 0.08);
  typewriterGroup.rotation.y = 0.02;

  const enamelBodyMat = new THREE.MeshStandardMaterial({
    color: 0x161214,
    roughness: 0.24,
    metalness: 0.48,
  });
  const matteWellMat = new THREE.MeshStandardMaterial({
    color: 0x0e0c0d,
    roughness: 0.82,
    metalness: 0.22,
  });
  const keyCapDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1718,
    roughness: 0.28,
    metalness: 0.16,
  });
  const qwertyChars = [
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
    'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P',
    'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L',
    'Z', 'X', 'C', 'V', 'B', 'N', 'M',
  ] as const;
  const keyAtlasTex = createTypewriterKeycapAtlas(qwertyChars, maxAnisotropy);
  textures.push(keyAtlasTex);
  const keyFaceMat = new THREE.MeshStandardMaterial({
    map: keyAtlasTex,
    roughness: 0.34,
    metalness: 0.14,
  });
  const spacebarCapMat = new THREE.MeshStandardMaterial({
    color: 0x2c2322,
    roughness: 0.36,
    metalness: 0.2,
  });

  // Sculpted chassis base + stepped keyboard bezel + angled side cheeks
  const twLowerBase = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 1.14), enamelBodyMat);
  twLowerBase.position.set(0, 0.07, 0.02);
  twLowerBase.castShadow = true;

  const twKeyboardWell = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.62), matteWellMat);
  twKeyboardWell.position.set(0, 0.13, 0.24);
  twKeyboardWell.rotation.x = 0.18;

  const twSideLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 1.1), enamelBodyMat);
  twSideLeft.position.set(-0.67, 0.18, 0.0);
  const twSideRight = twSideLeft.clone();
  twSideRight.position.x = 0.67;

  const twUpperHood = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.28, 0.56), enamelBodyMat);
  twUpperHood.position.set(0, 0.30, -0.22);
  twUpperHood.castShadow = true;

  const twBrassBand = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.036, 0.58), brassMat);
  twBrassBand.position.set(0, 0.43, -0.22);

  // Front antique brass nameplate on hood
  const twBadge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.02), brassMat);
  twBadge.position.set(0, 0.33, 0.065);

  // Dual vintage ribbon spool caps flanking the striking basket
  [-0.44, 0.44].forEach((sx) => {
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 20), enamelBodyMat);
    spool.position.set(sx, 0.44, -0.08);
    const spoolCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 16), brassMat);
    spoolCap.position.set(sx, 0.455, -0.08);
    typewriterGroup.add(spool, spoolCap);
  });

  // Visible curved steel typebar striking basket (15 hammers that flick up on keystrokes!)
  const hammerCount = 15;
  const hammerGeo = new THREE.BoxGeometry(0.014, 0.22, 0.012);
  const hammersMesh = new THREE.InstancedMesh(hammerGeo, steelMat, hammerCount);
  const hammerStates = Array.from({ length: hammerCount }, (_, idx) => {
    const t = idx / (hammerCount - 1) - 0.5;
    return {
      x: t * 0.54,
      angleZ: -t * 0.72,
      strike: 0,
    };
  });
  typewriterGroup.add(hammersMesh);

  // Moving carriage group (shifts subtly while typing!)
  const carriageGroup = new THREE.Group();
  carriageGroup.position.set(0, 0.48, -0.28);

  const roller = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 1.56, 24),
    new THREE.MeshStandardMaterial({ color: 0x151213, roughness: 0.84, metalness: 0.1 })
  );
  roller.rotation.z = Math.PI / 2;

  const paperBailBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.48, 12), steelMat);
  paperBailBar.rotation.z = Math.PI / 2;
  paperBailBar.position.set(0, 0.085, 0.075);

  const knobL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 20), brassMat);
  knobL.rotation.z = Math.PI / 2;
  knobL.position.set(-0.84, 0, 0);
  const knobR = knobL.clone();
  knobR.position.x = 0.84;

  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.026, 0.032), brassMat);
  lever.position.set(-0.64, 0.12, 0.15);
  lever.rotation.y = 0.35;

  // Larger, full-screen-readable Live Paper Sheet fed inside the physical typewriter!
  const fedPaper = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 1.52),
    new THREE.MeshBasicMaterial({
      map: livePaper.texture,
      color: 0xf7f0e4,
      side: THREE.DoubleSide,
    })
  );
  fedPaper.position.set(0, 0.70, -0.05);
  fedPaper.rotation.x = -0.11;
  fedPaper.userData = { kind: 'dossier', id: 'ch1-paper', label: 'Click to complete sentence' };
  interactables.push(fedPaper);

  // Physical 3D Rubber Stamp (enters from above on final approval!)
  const stampGroup = new THREE.Group();
  stampGroup.position.set(0.12, 1.72, 0.32);
  stampGroup.rotation.set(0.95, 0, -0.12);
  stampGroup.visible = false;

  const stampHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.094, 0.36, 16),
    darkWoodMat
  );
  stampHandle.position.y = 0.23;
  const stampKnob = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), darkWoodMat);
  stampKnob.position.y = 0.42;
  const stampFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.104, 0.052, 16), brassMat);
  stampFerrule.position.y = 0.062;
  const stampMount = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.062, 0.20), darkWoodMat);
  stampMount.position.y = 0.02;
  const stampRubber = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.034, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x9e221f, roughness: 0.68, metalness: 0.04 })
  );
  stampRubber.position.y = -0.024;
  stampGroup.add(stampHandle, stampKnob, stampFerrule, stampMount, stampRubber);

  carriageGroup.add(roller, paperBailBar, knobL, knobR, lever, fedPaper, stampGroup);

  // Refined 36-Key Staggered Vintage QWERTY Typewriter Keyboard (brass rims + obsidian caps + crisp letter faces + brass-trimmed Spacebar!)
  const rowCounts = [10, 10, 9, 7];
  const keyBases: Array<{ x: number; y: number; z: number; press: number; char: string }> = [];
  let charCursor = 0;
  rowCounts.forEach((count, row) => {
    const spacing = 0.108;
    const rowWidth = (count - 1) * spacing;
    const stagger = row % 2 === 1 ? 0.022 : 0;
    for (let col = 0; col < count; col++) {
      keyBases.push({
        x: -rowWidth / 2 + col * spacing + stagger,
        y: 0.285 - row * 0.042,
        z: 0.08 + row * 0.112,
        press: 0,
        char: qwertyChars[charCursor] ?? 'A',
      });
      charCursor++;
    }
  });

  const totalKeys = keyBases.length;
  // Layer 1: Angled steel key stems
  const stemGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.12, 8);
  const keyStemsMesh = new THREE.InstancedMesh(stemGeo, steelMat, totalKeys);
  // Layer 2: Polished Antique Brass outer bezel ring around each circular key
  const rimGeo = new THREE.CylinderGeometry(0.044, 0.046, 0.026, 20);
  const keyRimsMesh = new THREE.InstancedMesh(rimGeo, brassMat, totalKeys);
  // Layer 3: Glossy deep obsidian keycap body
  const capGeo = new THREE.CylinderGeometry(0.036, 0.037, 0.029, 20);
  const keyCapsMesh = new THREE.InstancedMesh(capGeo, keyCapDarkMat, totalKeys);

  // Layer 4: Crisp individual QWERTY letter faces mapped into the 6x6 vintage keycap atlas
  const keyFacesGroup = new THREE.Group();
  const keyFaceMeshes: THREE.Mesh[] = [];
  const atlasCols = 6;
  const cellStep = 1 / atlasCols;
  for (let idx = 0; idx < totalKeys; idx++) {
    const faceGeo = new THREE.CircleGeometry(0.0355, 20);
    const uvAttr = faceGeo.attributes.uv;
    const col = idx % atlasCols;
    const row = Math.floor(idx / atlasCols);
    // Flip Y for canvas top-down coordinates
    const u0 = col * cellStep;
    const v0 = 1 - (row + 1) * cellStep;
    for (let vi = 0; vi < uvAttr.count; vi++) {
      const u = uvAttr.getX(vi);
      const v = uvAttr.getY(vi);
      uvAttr.setXY(vi, u0 + u * cellStep, v0 + v * cellStep);
    }
    uvAttr.needsUpdate = true;
    const faceMesh = new THREE.Mesh(faceGeo, keyFaceMat);
    keyFacesGroup.add(faceMesh);
    keyFaceMeshes.push(faceMesh);
  }

  // Dedicated curved vintage Spacebar with warm ebonite cap & antique brass rail trim
  const spacebarGroup = new THREE.Group();
  const spacebarBaseY = 0.126;
  spacebarGroup.position.set(0, spacebarBaseY, 0.53);
  const spacebarCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.036, 0.072), spacebarCapMat);
  const spacebarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.014, 0.078), brassMat);
  spacebarTrim.position.y = -0.014;
  const spacebarInlay = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.005, 0.012), brassMat);
  spacebarInlay.position.set(0, 0.019, 0.022);
  [-0.2, 0.2].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.04, 0.12), steelMat);
    arm.position.set(ax, -0.02, -0.06);
    spacebarGroup.add(arm);
  });
  spacebarGroup.add(spacebarCap, spacebarTrim, spacebarInlay);
  let spacebarPress = 0;

  const updateKeyMatrices = (motion: number) => {
    keyBases.forEach((k, idx) => {
      const py = k.y - k.press * 0.032 * motion;
      const tilt = 0.18 + k.press * 0.12 * motion;

      // Stem
      _v1.set(k.x, py - 0.06, k.z);
      _euler.set(0.08, 0, 0);
      _q.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _m4.compose(_v1, _q, _scale);
      keyStemsMesh.setMatrixAt(idx, _m4);

      // Brass rim
      _v1.set(k.x, py, k.z);
      _euler.set(tilt, 0, 0);
      _q.setFromEuler(_euler);
      _m4.compose(_v1, _q, _scale);
      keyRimsMesh.setMatrixAt(idx, _m4);

      // Dark obsidian cap
      _v1.set(k.x, py + 0.002, k.z);
      _m4.compose(_v1, _q, _scale);
      keyCapsMesh.setMatrixAt(idx, _m4);

      // QWERTY letter face disc aligned flush with top of keycap
      const face = keyFaceMeshes[idx];
      face.position.set(k.x, py + 0.0175, k.z + 0.003);
      face.rotation.set(-Math.PI / 2 + tilt, 0, 0);
    });
    keyStemsMesh.instanceMatrix.needsUpdate = true;
    keyRimsMesh.instanceMatrix.needsUpdate = true;
    keyCapsMesh.instanceMatrix.needsUpdate = true;
  };
  updateKeyMatrices(1);

  typewriterGroup.add(
    twLowerBase,
    twKeyboardWell,
    twSideLeft,
    twSideRight,
    twUpperHood,
    twBrassBand,
    twBadge,
    carriageGroup,
    keyStemsMesh,
    keyRimsMesh,
    keyCapsMesh,
    keyFacesGroup,
    spacebarGroup
  );
  addContactShadow(typewriterGroup, 1.05, 0.008, shadowTex);
  root.add(typewriterGroup);

  // Classic Emerald Banker's Desk Lamp (left flank, rich deep emerald glass)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-1.95, deskY, -0.22);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.33, 0.09, 20), brassMat);
  lampBase.position.y = 0.045;
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.08, 14), brassMat);
  lampStem.position.y = 0.58;
  const lampNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 12), brassMat);
  lampNeck.position.set(0.14, 1.15, 0.08);
  lampNeck.rotation.z = -0.65;
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.32, 20, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x0c593a,
      emissive: 0x063823,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.14,
      side: THREE.DoubleSide,
    })
  );
  lampShade.position.set(0.28, 1.14, 0.14);
  lampShade.rotation.z = -0.28;
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xffdf9e })
  );
  lampBulb.position.set(0.27, 1.04, 0.14);
  lampGroup.add(lampBase, lampStem, lampNeck, lampShade, lampBulb);
  addContactShadow(lampGroup, 0.42, 0.008, shadowTex);
  root.add(lampGroup);

  // Physical Interactive 3D Evidence Case File sitting on the right side of the walnut desk
  const caseFileGroup = new THREE.Group();
  caseFileGroup.position.set(1.78, deskY + 0.025, 0.28);
  caseFileGroup.rotation.y = -0.26;

  const manilaBackMat = new THREE.MeshStandardMaterial({
    color: 0xb9986d,
    roughness: 0.84,
    metalness: 0.02,
  });
  const manilaCoverMat = new THREE.MeshStandardMaterial({
    color: 0xcab087,
    roughness: 0.78,
    metalness: 0.03,
  });
  const folderRibbonMat = new THREE.MeshStandardMaterial({
    color: 0x7b252e,
    roughness: 0.62,
    metalness: 0.06,
  });

  // Folder back + protruding index tab
  const folderBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.024, 1.24), manilaBackMat);
  folderBack.position.set(0, 0.012, 0);
  folderBack.castShadow = true;
  folderBack.receiveShadow = true;

  const folderTab = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.34), manilaBackMat);
  folderTab.position.set(0.51, 0.012, -0.32);

  // Stack of evidence papers & protruding photo corner tucked inside the folder
  const innerDocs = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.026, 1.12),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc7, roughness: 0.88, metalness: 0.0 })
  );
  innerDocs.position.set(-0.01, 0.034, 0.01);

  const peekingPhoto = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.01, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x2d3540, roughness: 0.42, metalness: 0.05 })
  );
  peekingPhoto.position.set(0.24, 0.052, -0.34);
  peekingPhoto.rotation.y = 0.24;

  // Hinged top cover flap that gently lifts open once APPROVED stamp lands
  const folderCoverPivot = new THREE.Group();
  folderCoverPivot.position.set(-0.48, 0.052, 0);

  const folderCover = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.018, 1.24), manilaCoverMat);
  folderCover.position.set(0.48, 0.009, 0);
  folderCover.castShadow = true;

  const folderLabelStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.006, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc7, roughness: 0.85, metalness: 0.0 })
  );
  folderLabelStrip.position.set(0.48, 0.02, -0.18);

  const folderStampMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.005, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x9b3a34, roughness: 0.72, metalness: 0.02 })
  );
  folderStampMark.position.set(0.62, 0.021, 0.24);
  folderStampMark.rotation.y = -0.14;

  const folderTie = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.012, 0.048), folderRibbonMat);
  folderTie.position.set(0.48, 0.022, 0.04);

  const brassClip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.14), brassMat);
  brassClip.position.set(0.84, 0.024, -0.48);

  folderCoverPivot.add(folderCover, folderLabelStrip, folderStampMark, folderTie, brassClip);

  // Invisible generous raycast target over the entire Case File
  const caseFileHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.34, 1.42),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  caseFileHit.position.set(0.04, 0.14, 0);
  caseFileHit.userData = {
    kind: 'casefile',
    id: 'ch1-casefile',
    label: 'Open Evidence Case File',
  };
  interactables.push(caseFileHit);

  caseFileGroup.add(folderBack, folderTab, innerDocs, peekingPhoto, folderCoverPivot, caseFileHit);
  addContactShadow(caseFileGroup, 0.78, 0.006, shadowTex);
  root.add(caseFileGroup);

  // Floating antique brass dust motes concentrated inside the illuminated lamp light cone
  const dustCount = 34;
  const dustGeo = new THREE.SphereGeometry(0.012, 6, 6);
  const dustMat = new THREE.MeshBasicMaterial({
    color: 0xd9ad62,
    transparent: true,
    opacity: 0.34,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
  dustMesh.frustumCulled = false;
  const dustSeeds = Array.from({ length: dustCount }, (_, i) => ({
    x: -2.25 + (((i * 73) % 100) / 100) * 3.6,
    y: 1.42 + (((i * 37) % 100) / 100) * 1.85,
    z: -0.95 + (((i * 53) % 100) / 100) * 2.1,
    speed: 0.16 + (((i * 19) % 100) / 260),
    phase: i * 0.72,
    scale: 0.5 + (((i * 29) % 100) / 150),
  }));
  root.add(dustMesh);

  let introProgress = 0;
  let lastKeyPulse = -1;
  let lastDrawSig = '';
  let stampDropElapsed = 0;

  return {
    sceneId: 1,
    root,
    interactables,
    defaultFov: 36,
    update: (elapsed, delta, state, camera, pointer) => {
      const motion = state.reducedMotion ? 0 : 1;
      introProgress = state.reducedMotion ? 1 : Math.min(1, introProgress + delta * 0.48);
      const ease = 1 - Math.pow(1 - introProgress, 3);

      // Update live paper canvas ONLY when text/opacity/stamp changes
      const sig = `${state.ch1SentenceIndex}|${state.ch1VisibleText}|${state.ch1TextOpacity.toFixed(2)}|${state.ch1IsTyping ? 1 : 0}|${state.ch1StampState === 'stamped' ? 1 : 0}`;
      if (sig !== lastDrawSig) {
        lastDrawSig = sig;
        livePaper.draw({
          organisationName: content.organisationName,
          caseNumber: content.caseNumber,
          recipientName: content.recipientName,
          sentenceIndex: state.ch1SentenceIndex,
          totalSentences: state.ch1TotalSentences,
          visibleText: state.ch1VisibleText,
          textOpacity: state.ch1TextOpacity,
          isTyping: state.ch1IsTyping,
          stamped: state.ch1StampState === 'stamped',
        });
      }

      // Trigger mechanical key depression (matching actual QWERTY letter!) + steel hammer strike
      if (state.ch1KeyPulse !== lastKeyPulse) {
        lastKeyPulse = state.ch1KeyPulse;
        const lastChar = (state.ch1VisibleText[state.ch1VisibleText.length - 1] ?? '').toUpperCase();
        if (lastChar === ' ') {
          spacebarPress = 1.0;
        } else {
          const matchedIdx = keyBases.findIndex((k) => k.char === lastChar);
          const hitIdx =
            matchedIdx >= 0 ? matchedIdx : (state.ch1KeyPulse * 7 + 3) % keyBases.length;
          keyBases[hitIdx].press = 1.0;
          const hammerIdx = (state.ch1KeyPulse * 5 + 2) % hammerStates.length;
          hammerStates[hammerIdx].strike = 1.0;
        }
      }

      let anyKeyMoving = false;
      keyBases.forEach((k) => {
        if (k.press > 0.005) {
          k.press = Math.max(0, k.press - delta * 12);
          anyKeyMoving = true;
        }
      });
      if (anyKeyMoving || state.ch1IsTyping) {
        updateKeyMatrices(motion);
      }

      if (spacebarPress > 0.005) {
        spacebarPress = Math.max(0, spacebarPress - delta * 12);
      }
      spacebarGroup.position.y = spacebarBaseY - spacebarPress * 0.028 * motion;

      // Animate steel typebar hammers swinging toward the platen
      hammerStates.forEach((h, idx) => {
        if (h.strike > 0.005) {
          h.strike = Math.max(0, h.strike - delta * 14);
        }
        const pitch = -0.95 + h.strike * 1.05 * motion;
        _v1.set(h.x, 0.36 + h.strike * 0.06 * motion, -0.06 - h.strike * 0.08 * motion);
        _euler.set(pitch, 0, h.angleZ * (1 - h.strike * 0.85));
        _q.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _m4.compose(_v1, _q, _scale);
        hammersMesh.setMatrixAt(idx, _m4);
      });
      hammersMesh.instanceMatrix.needsUpdate = true;

      // Subtle carriage tracking & paper feed as sentence types
      const charProgress = Math.min(1, state.ch1VisibleText.length / 95);
      const targetCarriageX = state.ch1IsTyping ? (0.14 - (charProgress % 0.36) * 0.78) * motion : 0;
      const damp = state.reducedMotion ? 1 : 1 - Math.exp(-5.0 * delta);
      carriageGroup.position.x = THREE.MathUtils.lerp(carriageGroup.position.x, targetCarriageX, damp);
      const targetPaperY = 0.64 + state.ch1SentenceIndex * 0.035 + charProgress * 0.04;
      fedPaper.position.y = THREE.MathUtils.lerp(fedPaper.position.y, targetPaperY, damp);

      // Subtle natural banker's lamp warmth variation
      lampPoint.intensity = 11.2 + Math.sin(elapsed * 2.2) * 0.32 * motion;

      // Physical 7-step 3D rubber stamp sequence onto the lower APPROVED seal
      let stampRecoil = 0;
      if (state.ch1StampState === 'dropping' || (state.ch1StampState === 'stamped' && stampDropElapsed > 0)) {
        stampDropElapsed += delta;
        if (stampDropElapsed < 1.12 && !state.reducedMotion) {
          stampGroup.visible = true;
          if (stampDropElapsed < 0.22) {
            // 1. Stamp enters & aligns above visible lower paper area
            const t = stampDropElapsed / 0.22;
            const e = 1 - Math.pow(1 - t, 3);
            stampGroup.position.set(
              THREE.MathUtils.lerp(0.68, 0.04, e),
              THREE.MathUtils.lerp(1.26, 0.58, e),
              THREE.MathUtils.lerp(0.76, 0.42, e)
            );
            stampGroup.rotation.set(
              THREE.MathUtils.lerp(0.75, Math.PI / 2 - 0.12, e),
              0,
              THREE.MathUtils.lerp(-0.25, -0.06, e)
            );
          } else if (stampDropElapsed < 0.42) {
            // 2. Accelerates smoothly straight onto the paper face
            const t = (stampDropElapsed - 0.22) / 0.20;
            const p = t * t * t;
            stampGroup.position.set(
              0.04,
              THREE.MathUtils.lerp(0.58, 0.24, p),
              THREE.MathUtils.lerp(0.42, 0.05, p)
            );
            stampGroup.rotation.set(Math.PI / 2 - 0.11, 0, -0.06);
          } else if (stampDropElapsed < 0.58) {
            // 3. Impact dwell & micro-recoil right as Vintage Red ink transfers to paper
            const bt = (stampDropElapsed - 0.42) / 0.16;
            stampRecoil = Math.sin(bt * Math.PI);
            const bounce = stampRecoil * 0.032;
            stampGroup.position.set(0.04, 0.24 + bounce * 0.5, 0.05 + bounce);
            stampGroup.rotation.set(Math.PI / 2 - 0.11, 0, -0.06);
          } else {
            // 4. Lifts cleanly away to reveal the freshly inked APPROVED stamp
            const lt = (stampDropElapsed - 0.58) / 0.54;
            const easeOut = 1 - Math.pow(1 - lt, 3);
            stampGroup.position.set(
              THREE.MathUtils.lerp(0.04, 1.48, easeOut),
              THREE.MathUtils.lerp(0.24, 1.42, easeOut),
              THREE.MathUtils.lerp(0.05, 0.92, easeOut)
            );
            stampGroup.rotation.set(
              THREE.MathUtils.lerp(Math.PI / 2 - 0.11, 0.55, easeOut),
              0,
              THREE.MathUtils.lerp(-0.06, 0.22, easeOut)
            );
          }
        } else {
          stampGroup.visible = false;
        }
      } else {
        stampDropElapsed = 0;
        stampGroup.visible = false;
      }

      // Apply subtle carriage absorption during stamp contact
      carriageGroup.position.z = -0.28 - stampRecoil * 0.018 * motion;

      // Case File subtly opens its cover & warms with brass rim light once APPROVED stamp lands
      const fileReady = state.ch1StampState === 'stamped';
      const targetFlapAngle = state.ch1TransitionZoom
        ? 0.95
        : fileReady
          ? 0.24 + Math.sin(elapsed * 1.6) * 0.035 * motion
          : 0.0;
      folderCoverPivot.rotation.z = THREE.MathUtils.lerp(
        folderCoverPivot.rotation.z,
        targetFlapAngle,
        damp
      );
      caseFileLight.intensity = THREE.MathUtils.lerp(
        caseFileLight.intensity,
        fileReady ? 2.6 + Math.sin(elapsed * 1.8) * 0.35 * motion : 0,
        damp
      );

      // Deliberate cinematographer framing:
      // 1. Medium-wide three-quarter shot establishing desk, lamp, wall, typewriter & folder
      // 2. Smooth glide closer during active typing
      // 3. Balanced post-stamp composition showing stamped sheet + glowing Evidence Case File
      // 4. Tactile dive toward the Case File when clicked to enter Evidence
      const camDamp = state.reducedMotion ? 1 : 1 - Math.exp(-2.8 * delta);
      const portraitBoost = camera.aspect < 1.0 ? (1.0 - camera.aspect) * 3.15 : 0;
      if (state.ch1TransitionZoom) {
        _v1.set(1.32, 2.08, 1.72);
        _v2.set(1.78, 1.32, 0.28);
      } else if (fileReady) {
        _v1.set(
          -0.68 + pointer.x * 0.14,
          2.36 + portraitBoost * 0.18 + pointer.y * 0.06,
          3.88 + portraitBoost
        );
        _v2.set(0.36, 1.82 + portraitBoost * 0.14, 0.05);
      } else {
        const zTarget = THREE.MathUtils.lerp(4.92, 3.04, ease) + portraitBoost;
        const yTarget =
          THREE.MathUtils.lerp(2.58, 2.22, ease) + portraitBoost * 0.16 + pointer.y * 0.06;
        const xTarget = THREE.MathUtils.lerp(-1.68, -0.34, ease) + pointer.x * 0.12;
        _v1.set(xTarget, yTarget, zTarget);
        _v2.set(
          THREE.MathUtils.lerp(0.08, -0.02, ease),
          THREE.MathUtils.lerp(1.86, 2.02, ease) + portraitBoost * 0.18,
          -0.12
        );
      }
      camera.position.lerp(_v1, camDamp);
      camera.lookAt(_v2);

      for (let i = 0; i < dustCount; i++) {
        const d = dustSeeds[i];
        _v1.set(
          d.x + Math.sin(elapsed * d.speed + d.phase) * 0.22 * motion,
          d.y + Math.cos(elapsed * d.speed * 0.8 + d.phase) * 0.14 * motion,
          d.z
        );
        _q.identity();
        _scale.setScalar(d.scale);
        _m4.compose(_v1, _q, _scale);
        dustMesh.setMatrixAt(i, _m4);
      }
      dustMesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeObjectTree(root, textures),
  };
}

/* ============================================================================
 * ENVIRONMENT 2 — EVIDENCE ARCHIVE (RICH NOSTALGIC 3D GALLERY)
 * Palette: Charcoal Blue #20232B · Muted Teal #39434A · Dusty Brown #765A55
 *          Antique Rose #A77D68 · Warm Amber #C4A989
 * Restores floating 3D physical photographs at varied depths in four distinct
 * archival formats (Polaroid + brass clip, wide 35mm mat + brass corners,
 * 3-frame vertical photo strip, tilted archival print + pinned handwritten note).
 * Driven smoothly by native scrolling; photographs retain 100% natural color.
 * ========================================================================== */
function buildChapter2Scene(
  content: BirthdayContentConfig,
  maxAnisotropy: number,
  _isSoftwareGl: boolean
): ChapterSceneHandle {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const backdropTex = createNostalgicArchiveBackdropTexture();
  textures.push(backdropTex);

  // Rich nostalgic museum-archive lighting (Warm Amber key + Muted Teal fill)
  const hemi = new THREE.HemisphereLight(0xf3dfc6, 0x20232b, 0.85);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xf5d9b6, 1.35);
  keyLight.position.set(-2.5, 4.8, 6.2);
  root.add(keyLight);

  const tealFill = new THREE.DirectionalLight(0x526570, 0.78);
  tealFill.position.set(4.5, -1.8, 3.2);
  root.add(tealFill);

  const roseRim = new THREE.PointLight(0xa77d68, 3.6, 14, 1.8);
  roseRim.position.set(-3.2, 1.8, -2.5);
  root.add(roseRim);

  // Atmospheric Charcoal Blue -> Muted Teal -> Dusty Brown dome
  const backdrop = new THREE.Mesh(
    new THREE.SphereGeometry(22, 28, 18),
    new THREE.MeshBasicMaterial({
      map: backdropTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  root.add(backdrop);

  const creamCardMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecdf,
    roughness: 0.78,
    metalness: 0.02,
  });
  const charcoalMatteMat = new THREE.MeshStandardMaterial({
    color: 0x292d36,
    roughness: 0.84,
    metalness: 0.06,
  });
  const stripBorderMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e24,
    roughness: 0.72,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc4a989,
    metalness: 0.82,
    roughness: 0.28,
  });
  const rosePinMat = new THREE.MeshStandardMaterial({
    color: 0xa77d68,
    metalness: 0.45,
    roughness: 0.36,
  });

  // Balanced 3/4 spatial gallery arc visible in the initial wide establishing shot
  const restSlots: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
    { pos: [-2.45, 0.28, -0.35], rot: [0.02, 0.22, 0.04] },
    { pos: [-0.45, -0.42, -1.65], rot: [-0.03, 0.08, -0.02] },
    { pos: [1.55, 0.56, -2.45], rot: [0.03, -0.18, -0.04] },
    { pos: [2.75, -0.34, -3.65], rot: [-0.02, -0.26, 0.05] },
  ];

  // Independent spatial focal staging for each memory (paired with varied text placement in UI)
  const heroCompositions: Array<{
    desktop: [number, number, number];
    rot: [number, number, number];
    camOffset: [number, number, number];
    lookAt: [number, number, number];
  }> = [
    // 0: Polaroid — left-center hero (text on right)
    {
      desktop: [-1.42, 0.12, 1.32],
      rot: [0.02, 0.12, -0.025],
      camOffset: [-0.25, 0.16, 6.05],
      lookAt: [-0.15, 0.05, -0.4],
    },
    // 1: Wide 35mm mat — stately upper-center hero (text centered beneath)
    {
      desktop: [0.0, 0.68, 1.24],
      rot: [0.03, 0.0, 0.0],
      camOffset: [0.0, 0.22, 6.35],
      lookAt: [0.0, 0.2, -0.4],
    },
    // 2: 3-frame vertical strip — right-center hero (text on left)
    {
      desktop: [1.46, 0.08, 1.36],
      rot: [0.01, -0.14, 0.02],
      camOffset: [0.28, 0.12, 6.1],
      lookAt: [0.18, 0.04, -0.4],
    },
    // 3: Tilted print + pinned note — upper-left hero (text lower-right)
    {
      desktop: [-1.18, 0.34, 1.26],
      rot: [0.02, 0.1, -0.02],
      camOffset: [-0.22, 0.24, 6.18],
      lookAt: [-0.08, 0.12, -0.4],
    },
  ];

  interface MemoryExhibitNode {
    id: string;
    index: number;
    group: THREE.Group;
    restPos: THREE.Vector3;
    restRot: THREE.Euler;
    phase: number;
  }

  const exhibitNodes: MemoryExhibitNode[] = [];
  const items = content.chapter2.items.slice(0, 4);

  items.forEach((item, idx) => {
    const slot = restSlots[idx % restSlots.length];
    const group = new THREE.Group();
    const restPos = new THREE.Vector3(...slot.pos);
    const restRot = new THREE.Euler(...slot.rot);
    group.position.copy(restPos);
    group.rotation.copy(restRot);

    const makeArchivalFallback = () =>
      createArchivalPaperTexture(
        item.evidenceNumber,
        item.category || 'ARCHIVAL EXHIBIT',
        [item.title.slice(0, 30), item.dateLabel || item.personalMessage.slice(0, 30)],
        null,
        maxAnisotropy
      );

    const photoMat = new THREE.MeshBasicMaterial();
    let photoTex: THREE.Texture;
    if (item.imageUrl) {
      photoTex = loader.load(
        item.imageUrl,
        () => {
          photoMat.needsUpdate = true;
        },
        undefined,
        () => {
          if (item.fallbackImageUrl && item.fallbackImageUrl !== item.imageUrl) {
            const fallbackTex = loader.load(
              item.fallbackImageUrl,
              () => {
                photoMat.needsUpdate = true;
              },
              undefined,
              () => {
                const paperTex = makeArchivalFallback();
                textures.push(paperTex);
                photoMat.map = paperTex;
                photoMat.needsUpdate = true;
              }
            );
            fallbackTex.colorSpace = THREE.SRGBColorSpace;
            fallbackTex.anisotropy = maxAnisotropy;
            textures.push(fallbackTex);
            photoMat.map = fallbackTex;
            photoMat.needsUpdate = true;
          } else {
            const paperTex = makeArchivalFallback();
            textures.push(paperTex);
            photoMat.map = paperTex;
            photoMat.needsUpdate = true;
          }
        }
      );
      photoTex.colorSpace = THREE.SRGBColorSpace;
      photoTex.anisotropy = maxAnisotropy;
    } else {
      photoTex = makeArchivalFallback();
    }
    textures.push(photoTex);
    photoMat.map = photoTex;

    const hitData = { kind: 'evidence', id: item.id, index: idx, label: item.title };

    if (idx === 0) {
      // FORMAT 1: Vintage Polaroid with thick cream chin & antique brass bulldog clip
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.94, 2.34, 0.045), creamCardMat);
      frame.userData = hitData;
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.66), photoMat);
      photo.position.set(0, 0.18, 0.026);
      photo.userData = hitData;

      const clipBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.085), brassMat);
      clipBody.position.set(0, 1.18, 0.01);
      const clipLoop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 20), brassMat);
      clipLoop.position.set(0, 1.31, 0.01);

      const accentLine = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 0.028),
        new THREE.MeshBasicMaterial({ color: 0xa77d68 })
      );
      accentLine.position.set(0, -0.86, 0.026);

      group.add(frame, photo, clipBody, clipLoop, accentLine);
      interactables.push(frame, photo);
    } else if (idx === 1) {
      // FORMAT 2: Wide 35mm darkroom print on charcoal archival mat with 4 antique brass corner mounts
      const backing = new THREE.Mesh(new THREE.BoxGeometry(2.54, 1.84, 0.045), charcoalMatteMat);
      backing.userData = hitData;
      const innerMat = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.66), creamCardMat);
      innerMat.position.set(0, 0, 0.025);
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.44), photoMat);
      photo.position.set(0, 0, 0.03);
      photo.userData = hitData;

      const corners: Array<[number, number]> = [
        [-1.08, 0.73],
        [1.08, 0.73],
        [-1.08, -0.73],
        [1.08, -0.73],
      ];
      corners.forEach(([cx, cy]) => {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.025), brassMat);
        corner.position.set(cx, cy, 0.034);
        corner.rotation.z = Math.PI / 4;
        group.add(corner);
      });

      group.add(backing, innerMat, photo);
      interactables.push(backing, photo);
    } else if (idx === 2) {
      // FORMAT 3: 3-frame vertical vintage photo strip with darkroom sprocket border & brass eyelet
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.58, 0.04), stripBorderMat);
      strip.userData = hitData;
      const innerStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 2.42), creamCardMat);
      innerStrip.position.set(0, 0, 0.023);

      [-0.76, 0.0, 0.76].forEach((py, frameIdx) => {
        const framePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.66), photoMat);
        framePlane.position.set(0, py, 0.028);
        framePlane.userData = hitData;
        framePlane.scale.set(frameIdx === 1 ? 1.0 : 0.98, 1, 1);
        group.add(framePlane);
        interactables.push(framePlane);
      });

      const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 8, 18), brassMat);
      eyelet.position.set(0, 1.18, 0.026);
      group.add(strip, innerStrip, eyelet);
      interactables.push(strip);
    } else {
      // FORMAT 4: Slightly tilted archival print + pinned handwritten note with terracotta tack
      const printBase = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.72, 0.042), creamCardMat);
      printBase.position.set(-0.22, 0.12, 0);
      printBase.rotation.z = 0.04;
      printBase.userData = hitData;

      const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.38), photoMat);
      photo.position.set(-0.22, 0.18, 0.025);
      photo.rotation.z = 0.04;
      photo.userData = hitData;

      const noteLines = [
        item.title.slice(0, 24),
        'Field note:',
        item.personalMessage.slice(0, 26),
        item.personalMessage.slice(26, 52),
        ...(content.senderName.trim() ? [`— ${content.senderName.trim()}`] : []),
      ];
      const noteTex = createHandwrittenNoteTexture(
        item.dateLabel.trim() || item.evidenceNumber,
        noteLines,
        maxAnisotropy
      );
      textures.push(noteTex);

      const noteSheet = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 1.12, 0.024),
        new THREE.MeshBasicMaterial({ map: noteTex })
      );
      noteSheet.position.set(0.84, -0.34, 0.065);
      noteSheet.rotation.z = -0.11;

      const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), rosePinMat);
      pinHead.position.set(0.8, 0.12, 0.1);
      const pinCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10), brassMat);
      pinCollar.rotation.x = Math.PI / 2;
      pinCollar.position.set(0.8, 0.12, 0.075);

      group.add(printBase, photo, noteSheet, pinHead, pinCollar);
      interactables.push(printBase, photo);
    }

    root.add(group);
    exhibitNodes.push({ id: item.id, index: idx, group, restPos, restRot, phase: idx * 1.25 });
  });

  // Peripheral suspended translucent archival notes in background depth
  const peripheralNotes: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }> = [];
  const noteCoords: Array<[number, number, number, number]> = [
    [-5.1, 1.85, -5.6, 0.16],
    [4.9, 1.55, -6.2, -0.14],
    [-4.5, -1.85, -4.8, -0.1],
  ];
  noteCoords.forEach(([x, y, z, rz], idx) => {
    const noteTex = createHandwrittenNoteTexture(
      `ARCHIVE REF 0${idx + 5}`,
      [
        content.caseNumber,
        `Subject: ${content.recipientName}`,
        'Verified field memory',
        'Kept in permanent file.',
      ],
      maxAnisotropy
    );
    textures.push(noteTex);
    const noteMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 1.08),
      new THREE.MeshBasicMaterial({
        map: noteTex,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
      })
    );
    const basePos = new THREE.Vector3(x, y, z);
    noteMesh.position.copy(basePos);
    noteMesh.rotation.set(0, idx % 2 === 0 ? 0.35 : -0.35, rz);
    root.add(noteMesh);
    peripheralNotes.push({ mesh: noteMesh, basePos, phase: idx * 1.6 });
  });

  // Subtle floating Warm Amber & Antique Rose archival dust motes
  const moteCount = 46;
  const moteGeo = new THREE.SphereGeometry(0.016, 6, 6);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xc4a989, transparent: true, opacity: 0.34 });
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motes.frustumCulled = false;
  const moteData = Array.from({ length: moteCount }, (_, i) => ({
    x: (((i * 61) % 100) / 100) * 12 - 6.0,
    y: (((i * 43) % 100) / 100) * 6.5 - 3.0,
    z: (((i * 31) % 100) / 100) * 8 - 6.0,
    phase: i * 0.72,
    scale: 0.55 + (((i * 19) % 100) / 150),
  }));
  root.add(motes);

  return {
    sceneId: 2,
    root,
    interactables,
    defaultFov: 38,
    update: (elapsed, delta, state, camera, pointer, scrollProgress) => {
      const motion = state.reducedMotion ? 0 : 1;
      const damp = state.reducedMotion ? 1 : 1 - Math.exp(-3.6 * delta);
      const scrollState = computeEvidenceScrollState(
        scrollProgress,
        Math.max(1, exhibitNodes.length)
      );
      const isPortrait = camera.aspect < 0.95;

      // Interpolate between wide 3/4 establishing camera and active memory's custom framing
      const idx0 = Math.floor(scrollState.continuousIndex);
      const idx1 = Math.min(heroCompositions.length - 1, idx0 + 1);
      const frac = scrollState.continuousIndex - idx0;
      const compA = heroCompositions[idx0 % heroCompositions.length];
      const compB = heroCompositions[idx1 % heroCompositions.length];

      const seqCamX = THREE.MathUtils.lerp(compA.camOffset[0], compB.camOffset[0], frac);
      const seqCamY = THREE.MathUtils.lerp(compA.camOffset[1], compB.camOffset[1], frac);
      const seqCamZ = THREE.MathUtils.lerp(compA.camOffset[2], compB.camOffset[2], frac);
      const seqLookX = THREE.MathUtils.lerp(compA.lookAt[0], compB.lookAt[0], frac);
      const seqLookY = THREE.MathUtils.lerp(compA.lookAt[1], compB.lookAt[1], frac);

      // Wide 3/4 establishing shot at scroll 0 -> custom memory framing -> wider outro pullback
      const wideBlend = Math.max(1 - scrollState.introBlend, scrollState.outroProgress * 0.9);
      const camTargetX =
        THREE.MathUtils.lerp(seqCamX, -1.15, wideBlend) + pointer.x * 0.22;
      const camTargetY =
        THREE.MathUtils.lerp(seqCamY, 0.36, wideBlend) + pointer.y * 0.14;
      const camTargetZ =
        (isPortrait ? 8.1 : THREE.MathUtils.lerp(seqCamZ, 7.65, wideBlend));

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, camTargetX, damp);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, camTargetY, damp);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, camTargetZ, damp);

      _v1.set(
        THREE.MathUtils.lerp(seqLookX, 0.15, wideBlend),
        THREE.MathUtils.lerp(seqLookY, 0.05, wideBlend) + (isPortrait ? 0.15 : 0),
        THREE.MathUtils.lerp(-0.4, -1.8, wideBlend)
      );
      camera.lookAt(_v1);

      // Subtle atmospheric light shift responding to memory progression
      roseRim.position.x = THREE.MathUtils.lerp(-3.2, 3.2, scrollState.continuousIndex / 3);
      roseRim.intensity = 3.2 + Math.sin(elapsed * 0.6) * 0.35 * motion;

      // Stage each memory cleanly in its own spatial composition while keeping depth neighbors visible
      exhibitNodes.forEach((node) => {
        const dist = node.index - scrollState.continuousIndex;
        const absDist = Math.abs(dist);
        const focusWeight =
          Math.max(0, 1 - absDist * 1.15) *
          scrollState.introBlend *
          (1 - scrollState.outroProgress * 0.85);

        const comp = heroCompositions[node.index % heroCompositions.length];
        const heroX = isPortrait ? 0.0 : comp.desktop[0];
        const heroY = isPortrait ? 0.88 : comp.desktop[1];
        const heroZ = isPortrait ? 0.85 : comp.desktop[2];

        // When in wide intro/outro, rest cleanly in the 3/4 spatial arc; when inactive during focus, drift gracefully into depth
        const depthPush = scrollState.introBlend * (1 - scrollState.outroProgress);
        const driftX = node.restPos.x + Math.sign(dist) * Math.min(1.6, absDist * 0.62) * depthPush;
        const driftY = node.restPos.y - dist * 0.34 * depthPush;
        const driftZ = node.restPos.z - (1.25 + absDist * 0.85) * depthPush;

        const targetX = THREE.MathUtils.lerp(driftX, heroX, focusWeight);
        const targetY =
          THREE.MathUtils.lerp(driftY, heroY, focusWeight) +
          Math.sin(elapsed * 0.68 + node.phase) * (0.035 + (1 - focusWeight) * 0.065) * motion;
        const targetZ = THREE.MathUtils.lerp(driftZ, heroZ, focusWeight);

        node.group.position.x = THREE.MathUtils.lerp(node.group.position.x, targetX, damp);
        node.group.position.y = THREE.MathUtils.lerp(node.group.position.y, targetY, damp);
        node.group.position.z = THREE.MathUtils.lerp(node.group.position.z, targetZ, damp);

        const targetRotX = THREE.MathUtils.lerp(
          node.restRot.x,
          comp.rot[0] - pointer.y * 0.035,
          focusWeight
        );
        const targetRotY = THREE.MathUtils.lerp(
          node.restRot.y + Math.sin(elapsed * 0.38 + node.phase) * 0.04 * motion,
          comp.rot[1] + pointer.x * 0.06,
          focusWeight
        );
        const targetRotZ = THREE.MathUtils.lerp(node.restRot.z, comp.rot[2], focusWeight);

        node.group.rotation.x = THREE.MathUtils.lerp(node.group.rotation.x, targetRotX, damp);
        node.group.rotation.y = THREE.MathUtils.lerp(node.group.rotation.y, targetRotY, damp);
        node.group.rotation.z = THREE.MathUtils.lerp(node.group.rotation.z, targetRotZ, damp);

        const baseScale = THREE.MathUtils.lerp(0.92, 0.72, depthPush);
        const targetScale = THREE.MathUtils.lerp(
          baseScale,
          isPortrait ? 0.92 : 1.08,
          focusWeight
        );
        node.group.scale.setScalar(THREE.MathUtils.lerp(node.group.scale.x, targetScale, damp));
      });

      peripheralNotes.forEach((p) => {
        p.mesh.position.y = p.basePos.y + Math.sin(elapsed * 0.42 + p.phase) * 0.12 * motion;
      });

      for (let i = 0; i < moteCount; i++) {
        const m = moteData[i];
        _v2.set(
          m.x + Math.sin(elapsed * 0.25 + m.phase) * 0.16 * motion,
          m.y + Math.cos(elapsed * 0.22 + m.phase) * 0.14 * motion,
          m.z
        );
        _q.identity();
        _scale.setScalar(m.scale);
        _m4.compose(_v2, _q, _scale);
        motes.setMatrixAt(i, _m4);
      }
      motes.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeObjectTree(root, textures),
  };
}

/* ============================================================================
 * ENVIRONMENT 3 — CHARACTER STUDY (SCULPTED FLOATING GEMSTONES — VERTICAL OVAL)
 * Palette: Midnight Navy #101A30 (40%) · Deep Blue #192B49 (25%)
 *          Muted Lavender #8A82B8 (10%) · Champagne #D7BE88 (10%)
 *          Pale Blue #9FB8CE (10%) · White specular highlights (5%)
 * Five completely independent, differently cut luminous 3D sculptural gemstones
 * suspended with visible empty space between every object along an invisible
 * vertically oriented elongated oval silhouette (ZERO chains, bands, wires,
 * gimbals, planets, or connecting lines).
 * ========================================================================== */
function createGemCutGeometry(cutIndex: number): THREE.BufferGeometry {
  if (cutIndex === 0) {
    // Cut 0: Pear / Teardrop faceted gemstone (tall, graceful point at top)
    const pts = [
      new THREE.Vector2(0.001, -0.58),
      new THREE.Vector2(0.24, -0.50),
      new THREE.Vector2(0.39, -0.22),
      new THREE.Vector2(0.36, 0.08),
      new THREE.Vector2(0.22, 0.38),
      new THREE.Vector2(0.08, 0.62),
      new THREE.Vector2(0.001, 0.72),
    ];
    const geo = new THREE.LatheGeometry(pts, 10);
    geo.scale(1.0, 1.0, 0.72);
    geo.computeVertexNormals();
    return geo;
  }

  if (cutIndex === 1) {
    // Cut 1: Emerald-Cut Octagonal Step-Cut Gemstone (architectural bevels)
    const shape = new THREE.Shape();
    const w = 0.34;
    const h = 0.48;
    const c = 0.12;
    shape.moveTo(-w + c, -h);
    shape.lineTo(w - c, -h);
    shape.lineTo(w, -h + c);
    shape.lineTo(w, h - c);
    shape.lineTo(w - c, h);
    shape.lineTo(-w + c, h);
    shape.lineTo(-w, h - c);
    shape.lineTo(-w, -h + c);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.11,
      bevelThickness: 0.14,
    });
    geo.center();
    geo.computeVertexNormals();
    return geo;
  }

  if (cutIndex === 2) {
    // Cut 2: Marquise / Navette Gemstone (double-pointed elongated spindle)
    const pts = [
      new THREE.Vector2(0.001, -0.72),
      new THREE.Vector2(0.14, -0.48),
      new THREE.Vector2(0.30, -0.16),
      new THREE.Vector2(0.34, 0.0),
      new THREE.Vector2(0.30, 0.16),
      new THREE.Vector2(0.14, 0.48),
      new THREE.Vector2(0.001, 0.72),
    ];
    const geo = new THREE.LatheGeometry(pts, 8);
    geo.scale(1.0, 1.0, 0.64);
    geo.computeVertexNormals();
    return geo;
  }

  if (cutIndex === 3) {
    // Cut 3: Brilliant Star-Cut Diamond Crystal (crisp faceted crown & pavilion)
    const pts = [
      new THREE.Vector2(0.001, -0.56),
      new THREE.Vector2(0.28, -0.22),
      new THREE.Vector2(0.46, 0.06),
      new THREE.Vector2(0.44, 0.16),
      new THREE.Vector2(0.27, 0.34),
      new THREE.Vector2(0.001, 0.36),
    ];
    const geo = new THREE.LatheGeometry(pts, 12);
    geo.computeVertexNormals();
    return geo;
  }

  // Cut 4: Sculpted Oval Cushion Gemstone (plump, luminous facets)
  const geo = new THREE.OctahedronGeometry(0.48, 1);
  geo.scale(0.84, 1.18, 0.66);
  geo.computeVertexNormals();
  return geo;
}

function buildChapter3Scene(
  content: BirthdayContentConfig,
  _maxAnisotropy: number,
  _isSoftwareGl: boolean
): ChapterSceneHandle {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];

  const sparkleTex = createSoftGlowTexture(
    'rgba(255, 255, 255, 0.92)',
    'rgba(215, 190, 136, 0.28)',
    'rgba(16, 26, 48, 0)'
  );
  const deepSpaceMist = createNebulaCloudTexture(
    'rgba(25, 43, 73, 0.42)',
    'rgba(138, 130, 184, 0.10)'
  );
  textures.push(sparkleTex, deepSpaceMist);

  // 4-Role Jewelry Studio Lighting: Key + Soft Fill + Cool Rim + Sweeping Specular Accent
  const hemi = new THREE.HemisphereLight(0xaec4db, 0x0d1629, 0.68);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.1);
  keyLight.position.set(4.5, 6.0, 6.5);
  root.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x9fb8ce, 0.95);
  fillLight.position.set(-5.2, 1.5, 4.0);
  root.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x8a82b8, 1.15);
  rimLight.position.set(-3.2, -3.6, -4.8);
  root.add(rimLight);

  // Sweeping specular accent light gliding smoothly over active gemstone facets
  const sweepLight = new THREE.PointLight(0xfffaf0, 7.2, 11, 1.7);
  sweepLight.position.set(0, 2.6, 2.2);
  root.add(sweepLight);

  // Whisper-fine distant star dust (low density, calm negative space)
  const bgStarCount = 190;
  const bgStarGeo = new THREE.SphereGeometry(0.016, 6, 6);
  const bgStarMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bgStars = new THREE.InstancedMesh(bgStarGeo, bgStarMat, bgStarCount);
  const starPalette = [0x9fb8ce, 0xd7be88, 0x8a82b8, 0xe8edf5];
  for (let i = 0; i < bgStarCount; i++) {
    const theta = ((i * 137.5) % 360) * (Math.PI / 180);
    const phi = Math.acos(1 - (2 * (i + 0.5)) / bgStarCount);
    const radius = 14 + (((i * 29) % 100) / 100) * 14;
    _v1.set(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi) * 0.85,
      radius * Math.sin(phi) * Math.sin(theta) - 5
    );
    _q.identity();
    const s = 0.4 + (((i * 17) % 100) / 140);
    _scale.setScalar(s);
    _m4.compose(_v1, _q, _scale);
    bgStars.setMatrixAt(i, _m4);
    _color.setHex(starPalette[i % starPalette.length]);
    bgStars.setColorAt(i, _color);
  }
  bgStars.computeBoundingSphere();
  root.add(bgStars);

  // Soft Midnight Navy -> Deep Blue atmospheric depth glow (strictly subtle)
  const mistCoords: Array<[number, number, number, number]> = [
    [-3.2, 1.8, -9.8, 12],
    [3.8, -1.6, -10.4, 12],
    [0.0, 0.2, -11.5, 14],
  ];
  mistCoords.forEach(([x, y, z, s]) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: deepSpaceMist,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    sp.position.set(x, y, z);
    sp.scale.set(s, s * 0.82, 1);
    root.add(sp);
  });

  // Invisible vertically oriented elongated oval positions (height ~4.72 vs width ~2.92, ratio ~1.62:1)
  // Asymmetric spacing — NO clock symmetry, NO connecting lines, NO bands or rings!
  const verticalOvalSpecs: Array<{
    pos: [number, number, number];
    tilt: [number, number, number];
    gemColor: number;
    coreColor: number;
    edgeColor: number;
    textSide: 'left' | 'right';
  }> = [
    // 0: Top crown — Pear/Teardrop Sapphire-Blue
    {
      pos: [-0.22, 2.28, 0.14],
      tilt: [0.16, 0.25, -0.18],
      gemColor: 0x6f95cc,
      coreColor: 0xb9d4f2,
      edgeColor: 0xe6effa,
      textSide: 'right',
    },
    // 1: Upper-right flank — Emerald-Cut Champagne Quartz
    {
      pos: [1.42, 0.92, -0.26],
      tilt: [-0.14, -0.34, 0.12],
      gemColor: 0xd7be88,
      coreColor: 0xfaebd0,
      edgeColor: 0xfff6e3,
      textSide: 'left',
    },
    // 2: Lower-right flank — Marquise Muted Lavender Amethyst
    {
      pos: [1.18, -1.28, 0.24],
      tilt: [0.18, -0.22, -0.28],
      gemColor: 0x8f87c4,
      coreColor: 0xd4cefa,
      edgeColor: 0xeeeafd,
      textSide: 'left',
    },
    // 3: Bottom-left base — Brilliant Star-Cut Crystal Diamond
    {
      pos: [-0.94, -2.18, -0.18],
      tilt: [0.24, 0.32, 0.14],
      gemColor: 0xcbe0f2,
      coreColor: 0xffffff,
      edgeColor: 0xffffff,
      textSide: 'right',
    },
    // 4: Mid-left flank — Oval Cushion Ice-Blue Sapphire
    {
      pos: [-1.46, 0.34, 0.28],
      tilt: [-0.12, 0.28, -0.15],
      gemColor: 0x9fb8ce,
      coreColor: 0xe2f0fc,
      edgeColor: 0xf4f9ff,
      textSide: 'right',
    },
  ];

  interface GemstoneNode {
    id: string;
    index: number;
    group: THREE.Group;
    gemPivot: THREE.Group;
    outerMesh: THREE.Mesh;
    coreMesh: THREE.Mesh;
    facetLines: THREE.LineSegments;
    glintSprite: THREE.Sprite;
    pos: THREE.Vector3;
    baseTilt: THREE.Euler;
    textSide: 'left' | 'right';
    phase: number;
  }

  const gemNodes: GemstoneNode[] = [];
  const stars = content.chapter3.stars.slice(0, 5);

  stars.forEach((star, idx) => {
    const spec = verticalOvalSpecs[idx % verticalOvalSpecs.length];
    const group = new THREE.Group();
    const pos = new THREE.Vector3(...spec.pos);
    group.position.copy(pos);

    const gemPivot = new THREE.Group();
    const baseTilt = new THREE.Euler(...spec.tilt);
    gemPivot.rotation.copy(baseTilt);

    // Sculpted faceted crystal geometry unique to this quality
    const outerGeo = createGemCutGeometry(idx);
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: spec.gemColor,
      emissive: spec.gemColor,
      emissiveIntensity: 0.12,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      envMapIntensity: 2.4,
      flatShading: true,
      transparent: true,
      opacity: 0.88,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);

    // Internal luminous crystalline heart providing realistic jewel depth
    const coreGeo = createGemCutGeometry(idx);
    coreGeo.scale(0.54, 0.54, 0.54);
    const coreMat = new THREE.MeshStandardMaterial({
      color: spec.coreColor,
      emissive: spec.coreColor,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.35,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);

    // Crisp additive specular ridge highlights strictly on the gemstone's own cut facets (never darkens bright facets)
    const edgesGeo = new THREE.EdgesGeometry(outerGeo, 26);
    const edgesMat = new THREE.LineBasicMaterial({
      color: spec.edgeColor,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const facetLines = new THREE.LineSegments(edgesGeo, edgesMat);
    facetLines.scale.setScalar(1.005);

    // Delicate localized jewelry specular gleam perched on an upper facet edge
    const glintSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sparkleTex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glintSprite.position.set(0.24, 0.34, 0.32);
    glintSprite.scale.set(0.48, 0.48, 1);

    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.userData = { kind: 'star', id: star.id, index: idx, label: star.traitName };
    outerMesh.userData = hitProxy.userData;

    gemPivot.add(outerMesh, coreMesh, facetLines);
    group.add(gemPivot, glintSprite, hitProxy);
    root.add(group);
    interactables.push(hitProxy, outerMesh);

    gemNodes.push({
      id: star.id,
      index: idx,
      group,
      gemPivot,
      outerMesh,
      coreMesh,
      facetLines,
      glintSprite,
      pos,
      baseTilt,
      textSide: spec.textSide,
      phase: idx * 1.35,
    });
  });

  return {
    sceneId: 3,
    root,
    interactables,
    defaultFov: 38,
    update: (elapsed, delta, state, camera, pointer, scrollProgress) => {
      const motion = state.reducedMotion ? 0 : 1;
      const damp = state.reducedMotion ? 1 : 1 - Math.exp(-3.1 * delta);
      const study = computeStudyScrollState(scrollProgress, Math.max(1, gemNodes.length));
      const isPortrait = camera.aspect < 0.95;

      // Wide front-facing subtle three-quarter shot framing the ENTIRE tall vertical oval uncropped
      const wideZ = isPortrait ? 12.2 : 9.85;
      const wideCamPos = _v1.set(
        -0.35 + Math.sin(elapsed * 0.14) * 0.28 * motion + pointer.x * 0.28,
        0.12 + Math.cos(elapsed * 0.12) * 0.12 * motion + pointer.y * 0.16,
        wideZ
      );
      const wideLook = _v2.set(0.0, 0.04, 0.0);

      if (study.phase === 'wide-intro') {
        camera.position.lerp(wideCamPos, damp);
        camera.lookAt(wideLook);

        // Sweeping specular light orbits smoothly along the invisible vertical oval
        const sweepAngle = elapsed * 0.72 * motion;
        sweepLight.position.set(
          Math.sin(sweepAngle) * 1.9,
          Math.cos(sweepAngle) * 2.7,
          2.4
        );
      } else {
        const baseIdx = Math.min(gemNodes.length - 1, Math.floor(study.continuousIndex));
        const nextIdx = Math.min(gemNodes.length - 1, baseIdx + 1);
        const frac = study.continuousIndex - baseIdx;
        const nodeA = gemNodes[baseIdx];
        const nodeB = gemNodes[nextIdx] ?? nodeA;

        const fx = THREE.MathUtils.lerp(nodeA.pos.x, nodeB.pos.x, frac);
        const fy = THREE.MathUtils.lerp(nodeA.pos.y, nodeB.pos.y, frac);
        const fz = THREE.MathUtils.lerp(nodeA.pos.z, nodeB.pos.z, frac);

        // Offset camera subtly opposite the typography side so the gem never collides with text
        const offsetA = nodeA.textSide === 'left' ? -1.05 : 1.05;
        const offsetB = nodeB.textSide === 'left' ? -1.05 : 1.05;
        const sideOffset = isPortrait ? 0 : THREE.MathUtils.lerp(offsetA, offsetB, frac);

        const closeCamX = fx + sideOffset * 0.45 + Math.sin(study.continuousIndex * 0.9) * 0.35 + pointer.x * 0.22;
        const closeCamY = fy + (isPortrait ? -0.35 : 0.06) + pointer.y * 0.14;
        const closeCamZ = fz + (isPortrait ? 5.2 : 4.25);

        const closeLookX = fx + sideOffset * 0.72;
        const closeLookY = fy + (isPortrait ? -0.24 : 0.0);
        const closeLookZ = fz;

        const outT = study.outroReveal;
        _v1.set(
          THREE.MathUtils.lerp(closeCamX, wideCamPos.x, outT),
          THREE.MathUtils.lerp(closeCamY, wideCamPos.y, outT),
          THREE.MathUtils.lerp(closeCamZ, wideCamPos.z, outT)
        );
        _v2.set(
          THREE.MathUtils.lerp(closeLookX, wideLook.x, outT),
          THREE.MathUtils.lerp(closeLookY, wideLook.y, outT),
          THREE.MathUtils.lerp(closeLookZ, wideLook.z, outT)
        );

        camera.position.lerp(_v1, damp);
        camera.lookAt(_v2);

        // Sweeping specular highlight passes cleanly over the active gemstone (or full oval in outro)
        if (outT > 0.45) {
          const sweepAngle = elapsed * 0.95 * motion;
          sweepLight.position.set(
            Math.sin(sweepAngle) * 2.1,
            Math.cos(sweepAngle) * 2.8,
            2.5
          );
        } else {
          sweepLight.position.set(
            fx + Math.cos(elapsed * 1.15 * motion) * 1.35,
            fy + Math.sin(elapsed * 0.85 * motion) * 0.95,
            fz + 1.95
          );
        }
      }

      bgStars.rotation.y = elapsed * 0.006 * motion;

      // Animate each independent gemstone with quiet suspension, crisp facet rotation, and clean depth separation on focus
      gemNodes.forEach((node) => {
        const isFocusing = study.phase === 'quality';
        const isActive = isFocusing && study.activeIndex === node.index;
        const isBackgroundDuringFocus = isFocusing && !isActive;
        const isOutro = study.isOutroReached;

        const targetZ = isBackgroundDuringFocus ? node.pos.z - 4.4 : node.pos.z;
        node.group.position.x = THREE.MathUtils.lerp(node.group.position.x, node.pos.x, damp);
        node.group.position.y =
          node.pos.y + Math.sin(elapsed * 0.75 + node.phase) * 0.065 * motion;
        node.group.position.z = THREE.MathUtils.lerp(node.group.position.z, targetZ, damp);

        // Gentle continuous facet rotation so specular reflections glide realistically across cuts
        node.gemPivot.rotation.y =
          node.baseTilt.y + elapsed * (isActive ? 0.42 : 0.18) * motion;
        node.gemPivot.rotation.x =
          node.baseTilt.x + Math.sin(elapsed * 0.5 + node.phase) * 0.08 * motion;

        const targetScale = isActive ? 1.24 : isBackgroundDuringFocus ? 0.72 : isOutro ? 1.06 : 0.98;
        node.group.scale.setScalar(THREE.MathUtils.lerp(node.group.scale.x, targetScale, damp));

        const outerMat = node.outerMesh.material as THREE.MeshPhysicalMaterial;
        outerMat.emissiveIntensity = THREE.MathUtils.lerp(
          outerMat.emissiveIntensity,
          isActive ? 0.24 : isBackgroundDuringFocus ? 0.05 : isOutro ? 0.18 : 0.12,
          damp
        );
        outerMat.opacity = THREE.MathUtils.lerp(
          outerMat.opacity,
          isBackgroundDuringFocus ? 0.18 : 0.90,
          damp
        );

        const coreMat = node.coreMesh.material as THREE.MeshStandardMaterial;
        coreMat.emissiveIntensity = THREE.MathUtils.lerp(
          coreMat.emissiveIntensity,
          isActive ? 0.88 : isBackgroundDuringFocus ? 0.16 : isOutro ? 0.72 : 0.48,
          damp
        );
        coreMat.transparent = true;
        coreMat.opacity = THREE.MathUtils.lerp(
          coreMat.opacity,
          isBackgroundDuringFocus ? 0.18 : 1.0,
          damp
        );

        const lineMat = node.facetLines.material as THREE.LineBasicMaterial;
        lineMat.opacity = THREE.MathUtils.lerp(
          lineMat.opacity,
          isActive ? 0.34 : isBackgroundDuringFocus ? 0.06 : isOutro ? 0.28 : 0.22,
          damp
        );

        // Localized crisp jewel sparkle pulsing softly on facet catch
        const sparkleWave = 0.5 + 0.5 * Math.sin(elapsed * 2.1 + node.phase * 2.0);
        const glintMat = node.glintSprite.material as THREE.SpriteMaterial;
        const targetGlint = isActive
          ? 0.46 + sparkleWave * 0.42
          : isBackgroundDuringFocus
            ? 0.04
            : isOutro
              ? 0.32 + sparkleWave * 0.42
              : 0.16 + sparkleWave * 0.22;
        glintMat.opacity = THREE.MathUtils.lerp(glintMat.opacity, targetGlint, damp);
        const glintScale = isActive ? 0.56 + sparkleWave * 0.18 : 0.36 + sparkleWave * 0.12;
        node.glintSprite.scale.set(glintScale, glintScale, 1);
      });
    },
    dispose: () => disposeObjectTree(root, textures),
  };
}

/* ============================================================================
 * ENVIRONMENT 4 — GOOD WISHES (THE GARDEN OF POSSIBILITIES)
 * Palette: Midnight Plum #28213F · Royal Violet #49365D · Dusty Mauve #76547D
 *          Warm Coral #D58F91 · Champagne #E8B978 · Peach Cream #F4DCC1
 * Magical twilight garden with floating stone/moss platforms, luminous stepping
 * pathways, 4 visually distinct 3D gifts with scroll-driven physical opening
 * (ribbon loosens -> hinged lid opens -> interior light -> physical hinged
 * cream paper rises & unfolds) + 4 wish-specific 3D environmental reactions.
 * ========================================================================== */
function buildChapter4Scene(
  content: BirthdayContentConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ChapterSceneHandle {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];

  const skyTex = createTwilightGardenSkyTexture();
  const glowTex = createSoftGlowTexture(
    'rgba(244, 220, 193, 0.95)',
    'rgba(232, 185, 120, 0.42)',
    'rgba(40, 33, 63, 0)'
  );
  const coralGlowTex = createSoftGlowTexture(
    'rgba(244, 220, 193, 0.9)',
    'rgba(213, 143, 145, 0.42)',
    'rgba(73, 54, 93, 0)'
  );
  const shadowTex = createContactShadowTexture();
  textures.push(skyTex, glowTex, coralGlowTex, shadowTex);

  // Twilight sky dome (Midnight Plum -> Royal Violet -> Dusty Mauve -> Warm Coral -> Champagne)
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(34, 32, 20),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  root.add(skyDome);

  // Enchanted twilight garden lighting
  const hemi = new THREE.HemisphereLight(0xd58f91, 0x28213f, 0.68);
  root.add(hemi);

  const moonKey = new THREE.DirectionalLight(0xf4dcc1, 1.32);
  moonKey.position.set(5.5, 8.5, 4.5);
  if (!isSoftwareGl) {
    moonKey.castShadow = true;
    moonKey.shadow.mapSize.set(1024, 1024);
  }
  root.add(moonKey);

  const violetRim = new THREE.DirectionalLight(0x8c68a8, 0.82);
  violetRim.position.set(-6.0, 3.5, -5.0);
  root.add(violetRim);

  // Shared twilight garden materials
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3a2f52,
    roughness: 0.88,
    metalness: 0.06,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x45495c,
    roughness: 0.92,
    metalness: 0.03,
  });
  const pathGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe8b978,
    emissive: 0xe8b978,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    metalness: 0.3,
  });
  const petalCoralMat = new THREE.MeshStandardMaterial({
    color: 0xd58f91,
    emissive: 0x8f4954,
    emissiveIntensity: 0.25,
    roughness: 0.55,
  });
  const petalPeachMat = new THREE.MeshStandardMaterial({
    color: 0xf4dcc1,
    emissive: 0xc2936b,
    emissiveIntensity: 0.22,
    roughness: 0.52,
  });

  // 4 Winding Floating Twilight Garden Platforms + Distinct 3D Gift Sculptures & Unique Opening Mechanisms
  interface GiftNode {
    id: string;
    index: number;
    group: THREE.Group;
    boxAnchor: THREE.Group;
    lidGroup: THREE.Group;
    splitDoorLeft?: THREE.Group;
    splitDoorRight?: THREE.Group;
    bloomWalls?: THREE.Group[];
    bowGroup: THREE.Group;
    ribbonStraps: THREE.Mesh[];
    paperGroup: THREE.Group;
    paperTopHinge: THREE.Group;
    cavityLight: THREE.PointLight;
    innerGlow: THREE.Sprite;
    islandPos: THREE.Vector3;
    phase: number;
  }

  const giftNodes: GiftNode[] = [];
  const wishes = content.chapter4.wishes.slice(0, 4);
  const pathPoints: THREE.Vector3[] = [];

  wishes.forEach((wish, idx) => {
    const islandPos = new THREE.Vector3(...wish.position);
    pathPoints.push(islandPos.clone());

    const islandGroup = new THREE.Group();
    islandGroup.position.copy(islandPos);

    // Floating stepped stone island with mossy top & chamfered rocky underside
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.38, 0.22, 10), mossMat);
    topCap.position.y = -0.58;
    topCap.receiveShadow = true;
    const stoneRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.042, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0xe8b978,
        emissive: 0xe8b978,
        emissiveIntensity: 0.2,
        roughness: 0.38,
        metalness: 0.52,
      })
    );
    stoneRim.rotation.x = Math.PI / 2;
    stoneRim.position.y = -0.47;
    const underRock = new THREE.Mesh(new THREE.ConeGeometry(1.32, 1.35, 9), stoneMat);
    underRock.rotation.x = Math.PI;
    underRock.position.y = -1.36;
    islandGroup.add(topCap, stoneRim, underRock);
    addContactShadow(islandGroup, 0.95, -0.46, shadowTex);

    // Sculpted twilight blossoms around each island rim
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2 + idx * 0.7;
      const r = 1.06 + (f % 2) * 0.16;
      const flower = new THREE.Group();
      flower.position.set(Math.cos(ang) * r, -0.44, Math.sin(ang) * r);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.18, 6), mossMat);
      stem.position.y = 0.09;
      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.072, 0),
        f % 2 === 0 ? petalCoralMat : petalPeachMat
      );
      bloom.position.y = 0.2;
      flower.add(stem, bloom);
      islandGroup.add(flower);
    }

    // Distinct 3D Gift Silhouette & Opening Physics per Wish
    const boxAnchor = new THREE.Group();
    boxAnchor.position.set(0, -0.1, 0);

    const boxMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(wish.boxColor),
      roughness: 0.5,
      metalness: 0.12,
    });
    const innerCavityMat = new THREE.MeshStandardMaterial({
      color: 0x221730,
      roughness: 0.9,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(wish.ribbonColor),
      roughness: 0.28,
      metalness: 0.44,
    });

    const userData = {
      kind: 'wish',
      id: wish.id,
      index: idx,
      label: `Wish ${wish.number}: ${wish.title}`,
    };
    const ribbonStraps: THREE.Mesh[] = [];

    const isCylinderGift = idx === 2;
    const isBloomingBox = idx === 3;
    const isSplitChest = idx === 1;

    const bodyW = idx === 1 ? 1.12 : idx === 0 ? 0.92 : 0.96;
    const bodyH = idx === 0 ? 0.84 : idx === 1 ? 0.64 : 0.74;
    const bodyD = idx === 1 ? 0.86 : 0.92;

    let splitDoorLeft: THREE.Group | undefined;
    let splitDoorRight: THREE.Group | undefined;
    let bloomWalls: THREE.Group[] | undefined;

    if (isBloomingBox) {
      // Gift 3 (Wonderful People): 4-sided blooming gift box whose side panels unfold like petals!
      const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(bodyW, 0.08, bodyD), boxMat);
      baseFloor.position.y = -bodyH / 2 + 0.04;
      baseFloor.userData = userData;
      boxAnchor.add(baseFloor);
      interactables.push(baseFloor);

      bloomWalls = [];
      const wallSpecs: Array<{
        pivot: [number, number, number];
        size: [number, number, number];
        offset: [number, number, number];
      }> = [
        { pivot: [0, -bodyH / 2 + 0.06, bodyD / 2], size: [bodyW, bodyH, 0.06], offset: [0, bodyH / 2, -0.03] },
        { pivot: [0, -bodyH / 2 + 0.06, -bodyD / 2], size: [bodyW, bodyH, 0.06], offset: [0, bodyH / 2, 0.03] },
        { pivot: [-bodyW / 2, -bodyH / 2 + 0.06, 0], size: [0.06, bodyH, bodyD], offset: [0.03, bodyH / 2, 0] },
        { pivot: [bodyW / 2, -bodyH / 2 + 0.06, 0], size: [0.06, bodyH, bodyD], offset: [-0.03, bodyH / 2, 0] },
      ];
      wallSpecs.forEach((ws) => {
        const wPivot = new THREE.Group();
        wPivot.position.set(...ws.pivot);
        const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(...ws.size), boxMat);
        wallMesh.position.set(...ws.offset);
        wallMesh.userData = userData;
        wPivot.add(wallMesh);
        boxAnchor.add(wPivot);
        interactables.push(wallMesh);
        bloomWalls!.push(wPivot);
      });
    } else {
      const body = isCylinderGift
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, bodyH, 24), boxMat)
        : new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), boxMat);
      body.castShadow = true;
      body.userData = userData;
      boxAnchor.add(body);
      interactables.push(body);
    }

    const cavity = isCylinderGift
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.06, 20), innerCavityMat)
      : new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.1, 0.06, bodyD - 0.1), innerCavityMat);
    cavity.position.y = isBloomingBox ? -bodyH / 2 + 0.09 : bodyH / 2 - 0.01;
    boxAnchor.add(cavity);

    // Ribbon bands around body
    const ribA = new THREE.Mesh(
      new THREE.BoxGeometry(isCylinderGift ? 1.16 : bodyW + 0.04, bodyH + 0.02, 0.14),
      ribbonMat
    );
    const ribB = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, bodyH + 0.02, isCylinderGift ? 1.16 : bodyD + 0.04),
      ribbonMat
    );
    ribbonStraps.push(ribA, ribB);
    boxAnchor.add(ribA, ribB);

    // Lid Group — varies cleanly across the 4 gifts
    const lidGroup = new THREE.Group();
    const bowGroup = new THREE.Group();

    if (isSplitChest) {
      // Gift 1 (Courage): Dual split keepsake doors swinging open left & right!
      lidGroup.position.set(0, bodyH / 2 + 0.01, 0);

      splitDoorLeft = new THREE.Group();
      splitDoorLeft.position.set(-bodyW / 2 - 0.03, 0, 0);
      const leftHalf = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW / 2 + 0.03, 0.16, bodyD + 0.08),
        boxMat
      );
      leftHalf.position.set(bodyW / 4 + 0.015, 0.08, 0);
      leftHalf.userData = userData;
      const leftTrim = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW / 2 + 0.05, 0.18, 0.14),
        ribbonMat
      );
      leftTrim.position.set(bodyW / 4 + 0.015, 0.085, 0);
      splitDoorLeft.add(leftHalf, leftTrim);

      splitDoorRight = new THREE.Group();
      splitDoorRight.position.set(bodyW / 2 + 0.03, 0, 0);
      const rightHalf = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW / 2 + 0.03, 0.16, bodyD + 0.08),
        boxMat
      );
      rightHalf.position.set(-bodyW / 4 - 0.015, 0.08, 0);
      rightHalf.userData = userData;
      const rightTrim = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW / 2 + 0.05, 0.18, 0.14),
        ribbonMat
      );
      rightTrim.position.set(-bodyW / 4 - 0.015, 0.085, 0);
      splitDoorRight.add(rightHalf, rightTrim);

      bowGroup.position.set(0, 0.22, 0);
      lidGroup.add(splitDoorLeft, splitDoorRight, bowGroup);
      interactables.push(leftHalf, rightHalf);
    } else if (isCylinderGift || isBloomingBox) {
      // Gift 2 (Opportunities) & Gift 3 (People): Vertically rising/telescoping lid centered cleanly
      lidGroup.position.set(0, bodyH / 2 + 0.01, 0);
      const lidMesh = isCylinderGift
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.61, 0.61, 0.18, 24), boxMat)
        : new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.09, 0.18, bodyD + 0.09), boxMat);
      lidMesh.position.set(0, 0.08, 0);
      lidMesh.userData = userData;

      const lidRibA = new THREE.Mesh(
        new THREE.BoxGeometry(isCylinderGift ? 1.24 : bodyW + 0.12, 0.2, 0.15),
        ribbonMat
      );
      lidRibA.position.set(0, 0.085, 0);
      const lidRibB = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.2, isCylinderGift ? 1.24 : bodyD + 0.12),
        ribbonMat
      );
      lidRibB.position.set(0, 0.085, 0);

      bowGroup.position.set(0, 0.24, 0);
      lidGroup.add(lidMesh, lidRibA, lidRibB, bowGroup);
      interactables.push(lidMesh);
    } else {
      // Gift 0 (Happiness): Classic rear-hinged lid
      const hingeZ = -bodyD / 2 - 0.03;
      lidGroup.position.set(0, bodyH / 2 + 0.01, hingeZ);
      const lidMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW + 0.09, 0.18, bodyD + 0.09),
        boxMat
      );
      lidMesh.position.set(0, 0.08, -hingeZ);
      lidMesh.userData = userData;

      const lidRibA = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.12, 0.2, 0.15), ribbonMat);
      lidRibA.position.set(0, 0.085, -hingeZ);
      const lidRibB = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, bodyD + 0.12), ribbonMat);
      lidRibB.position.set(0, 0.085, -hingeZ);

      bowGroup.position.set(0, 0.24, -hingeZ);
      lidGroup.add(lidMesh, lidRibA, lidRibB, bowGroup);
      interactables.push(lidMesh);
    }

    const bowLoopCount = idx === 3 ? 4 : 2;
    for (let b = 0; b < bowLoopCount; b++) {
      const angle = (b / bowLoopCount) * Math.PI * 2;
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.036, 8, 18), ribbonMat);
      loop.position.set(Math.cos(angle) * 0.13, 0, Math.sin(angle) * 0.13);
      loop.rotation.set(0.32, -angle, 0.55);
      bowGroup.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), ribbonMat);
    bowGroup.add(knot);

    // Physical 3D Hinged Unfolding Peach Cream Paper inside the gift box
    const wishPaperTex = createWishPaperTexture(
      wish.number,
      wish.title,
      wish.wishText,
      maxAnisotropy
    );
    textures.push(wishPaperTex);

    const paperGroup = new THREE.Group();
    paperGroup.position.set(0, 0.1, 0);
    paperGroup.visible = false;

    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf4dcc1,
      emissive: 0xe8b978,
      emissiveIntensity: 0.12,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const botGeo = new THREE.PlaneGeometry(0.84, 0.34);
    const botUv = botGeo.attributes.uv;
    for (let vi = 0; vi < botUv.count; vi++) {
      botUv.setY(vi, botUv.getY(vi) * 0.5);
    }
    botUv.needsUpdate = true;
    const paperBottom = new THREE.Mesh(botGeo, paperMat);
    paperBottom.position.set(0, -0.17, 0);

    const paperTopHinge = new THREE.Group();
    const topGeo = new THREE.PlaneGeometry(0.84, 0.34);
    const topUv = topGeo.attributes.uv;
    for (let vi = 0; vi < topUv.count; vi++) {
      topUv.setY(vi, 0.5 + topUv.getY(vi) * 0.5);
    }
    topUv.needsUpdate = true;
    const paperTop = new THREE.Mesh(topGeo, paperMat);
    paperTop.position.set(0, 0.17, 0);
    paperTopHinge.add(paperTop);

    paperGroup.add(paperBottom, paperTopHinge);

    const cavityLight = new THREE.PointLight(0xffd79e, 0, 5.5, 1.8);
    cavityLight.position.set(0, 0.45, 0);

    const innerGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: idx % 2 === 0 ? glowTex : coralGlowTex,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerGlow.position.set(0, 0.42, 0);
    innerGlow.scale.set(1.35, 1.35, 1);

    boxAnchor.add(lidGroup, paperGroup, cavityLight, innerGlow);
    islandGroup.add(boxAnchor);
    root.add(islandGroup);

    giftNodes.push({
      id: wish.id,
      index: idx,
      group: islandGroup,
      boxAnchor,
      lidGroup,
      splitDoorLeft,
      splitDoorRight,
      bloomWalls,
      bowGroup,
      ribbonStraps,
      paperGroup,
      paperTopHinge,
      cavityLight,
      innerGlow,
      islandPos,
      phase: idx * 1.35,
    });
  });

  // Luminous stepping-stone pathways connecting the 4 floating garden islands
  const steppingStones: Array<{ mesh: THREE.Mesh; segmentIdx: number }> = [];
  for (let s = 0; s < pathPoints.length - 1; s++) {
    const a = pathPoints[s];
    const b = pathPoints[s + 1];
    for (let step = 1; step <= 4; step++) {
      const t = step / 5;
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.08, 10),
        pathGlowMat.clone()
      );
      stone.position.set(
        THREE.MathUtils.lerp(a.x, b.x, t) + Math.sin(t * Math.PI) * 0.25,
        THREE.MathUtils.lerp(a.y, b.y, t) - 0.56,
        THREE.MathUtils.lerp(a.z, b.z, t)
      );
      root.add(stone);
      steppingStones.push({ mesh: stone, segmentIdx: s });
    }
  }

  // ---- WISH-SPECIFIC 3D ENVIRONMENTAL REACTIONS ----
  // 1) HAPPINESS (Gift 0): Rising warm coral & champagne blossom petals around Island 0
  const petalCount = 34;
  const petalGeo = new THREE.CircleGeometry(0.068, 7);
  petalGeo.scale(0.65, 1.38, 1);
  const petalInstMat = new THREE.MeshBasicMaterial({
    color: 0xf6c9b8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const happyPetals = new THREE.InstancedMesh(petalGeo, petalInstMat, petalCount);
  happyPetals.frustumCulled = false;
  const happyCenter = pathPoints[0] ?? new THREE.Vector3(-3.4, 0, 2.2);
  const happySeeds = Array.from({ length: petalCount }, (_, i) => ({
    angle: (i / petalCount) * Math.PI * 2,
    radius: 0.65 + (((i * 23) % 100) / 100) * 1.4,
    speed: 0.55 + (((i * 17) % 100) / 140),
    yOff: (((i * 41) % 100) / 100) * 2.6,
  }));
  root.add(happyPetals);

  // 2) COURAGE (Gift 1): Golden volumetric light rays & ascending embers around Island 1
  const courageGroup = new THREE.Group();
  const courageCenter = pathPoints[1] ?? new THREE.Vector3(-0.9, 0.25, -1.1);
  courageGroup.position.copy(courageCenter);
  const courageRayMats: THREE.MeshBasicMaterial[] = [];
  for (let r = 0; r < 5; r++) {
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0xe8b978,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    courageRayMats.push(rayMat);
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.42, 4.8, 12, 1, true), rayMat);
    ray.position.set((r - 2) * 0.55, 1.9, -0.55);
    ray.rotation.z = (r - 2) * -0.14;
    courageGroup.add(ray);
  }
  root.add(courageGroup);

  // 3) BEAUTIFUL OPPORTUNITIES (Gift 2): Expanding illuminated champagne arches around Island 2
  const oppGroup = new THREE.Group();
  const oppCenter = pathPoints[2] ?? new THREE.Vector3(1.85, 0.1, -4.4);
  oppGroup.position.copy(oppCenter);
  const oppArches: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
  for (let a = 0; a < 3; a++) {
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xe8b978,
      emissive: 0xe8b978,
      emissiveIntensity: 0.15,
      metalness: 0.7,
      roughness: 0.28,
      transparent: true,
      opacity: 0.22,
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5 + a * 0.55, 0.03, 10, 40, Math.PI), archMat);
    arch.position.set(0, -0.45, -0.6 - a * 0.9);
    arch.rotation.y = -0.35;
    oppGroup.add(arch);
    oppArches.push({ mesh: arch, mat: archMat });
  }
  root.add(oppGroup);

  // 4) WONDERFUL PEOPLE (Gift 3): Gathering constellation of warm lantern lights around Island 3
  const peopleCount = 24;
  const peopleGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const peopleMat = new THREE.MeshBasicMaterial({
    color: 0xf4dcc1,
    transparent: true,
    opacity: 0.2,
  });
  const peopleLights = new THREE.InstancedMesh(peopleGeo, peopleMat, peopleCount);
  peopleLights.frustumCulled = false;
  const peopleCenter = pathPoints[3] ?? new THREE.Vector3(4.1, 0.45, -7.7);
  const peopleSeeds = Array.from({ length: peopleCount }, (_, i) => ({
    angle: (i / peopleCount) * Math.PI * 2,
    farR: 3.4 + (((i * 29) % 100) / 100) * 1.8,
    nearR: 1.15 + (((i * 13) % 100) / 100) * 0.65,
    y: 0.25 + (((i * 37) % 100) / 100) * 1.9,
    phase: i * 0.6,
  }));
  root.add(peopleLights);

  // Ambient twilight garden fireflies across the full valley
  const fireflyCount = 72;
  const fireflyGeo = new THREE.SphereGeometry(0.024, 6, 6);
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: 0xe8b978,
    transparent: true,
    opacity: 0.65,
  });
  const fireflies = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflies.frustumCulled = false;
  const fireflySeeds = Array.from({ length: fireflyCount }, (_, i) => ({
    x: -5.5 + (((i * 71) % 100) / 100) * 12.0,
    y: -0.6 + (((i * 43) % 100) / 100) * 4.4,
    z: 3.5 - (((i * 59) % 100) / 100) * 13.5,
    phase: i * 0.85,
  }));
  root.add(fireflies);

  return {
    sceneId: 4,
    root,
    interactables,
    defaultFov: 40,
    update: (elapsed, delta, state, camera, pointer, scrollProgress) => {
      const motion = state.reducedMotion ? 0 : 1;
      const damp = state.reducedMotion ? 1 : 1 - Math.exp(-3.8 * delta);
      const giftState = computeGiftScrollState(scrollProgress, Math.max(1, giftNodes.length));
      const isPortrait = camera.aspect < 0.95;

      const activeNode = giftNodes[giftState.activeIndex] ?? giftNodes[0];

      // Wide natural-eye establishing shot showing multiple gifts & garden depth -> sequential gift focus -> panorama outro
      if (activeNode) {
        const sideShift = isPortrait ? 0 : 1.24;
        const focusCamX = activeNode.islandPos.x + sideShift + pointer.x * 0.22;
        const focusCamY = activeNode.islandPos.y + (isPortrait ? 1.15 : 1.02) + pointer.y * 0.14;
        const focusCamZ = activeNode.islandPos.z + (isPortrait ? 5.1 : 4.55);

        const focusLookX = activeNode.islandPos.x + sideShift * 0.65;
        const focusLookY = activeNode.islandPos.y + 0.54;
        const focusLookZ = activeNode.islandPos.z;

        const wideIntroX = -3.2 + pointer.x * 0.28;
        const wideIntroY = 1.55 + pointer.y * 0.14;
        const wideIntroZ = isPortrait ? 8.8 : 7.4;
        const wideIntroLookX = -0.35;
        const wideIntroLookY = 0.25;
        const wideIntroLookZ = -2.2;

        const outroCamX = 0.8 + pointer.x * 0.35;
        const outroCamY = 3.15 + pointer.y * 0.18;
        const outroCamZ = 4.35;
        const outroLookX = 0.6;
        const outroLookY = 0.2;
        const outroLookZ = -3.6;

        const introT = giftState.introBlend;
        const seqCamX = THREE.MathUtils.lerp(wideIntroX, focusCamX, introT);
        const seqCamY = THREE.MathUtils.lerp(wideIntroY, focusCamY, introT);
        const seqCamZ = THREE.MathUtils.lerp(wideIntroZ, focusCamZ, introT);
        const seqLookX = THREE.MathUtils.lerp(wideIntroLookX, focusLookX, introT);
        const seqLookY = THREE.MathUtils.lerp(wideIntroLookY, focusLookY, introT);
        const seqLookZ = THREE.MathUtils.lerp(wideIntroLookZ, focusLookZ, introT);

        const outT = giftState.outroProgress;
        _v1.set(
          THREE.MathUtils.lerp(seqCamX, outroCamX, outT),
          THREE.MathUtils.lerp(seqCamY, outroCamY, outT),
          THREE.MathUtils.lerp(seqCamZ, outroCamZ, outT)
        );
        _v2.set(
          THREE.MathUtils.lerp(seqLookX, outroLookX, outT),
          THREE.MathUtils.lerp(seqLookY, outroLookY, outT),
          THREE.MathUtils.lerp(seqLookZ, outroLookZ, outT)
        );
        camera.position.lerp(_v1, damp);
        camera.lookAt(_v2);
      }

      // Animate each of the 4 gifts with its OWN unique physical opening mechanism
      giftNodes.forEach((node) => {
        const isCurrent =
          !giftState.isWideIntro &&
          node.index === giftState.activeIndex &&
          !giftState.isOutroReached;
        const isAlreadyOpened =
          (!giftState.isWideIntro && node.index < giftState.activeIndex) ||
          giftState.isOutroReached;

        const ribbonT = isAlreadyOpened ? 1 : isCurrent ? giftState.ribbonLoosen : 0;
        const lidT = isAlreadyOpened ? 1 : isCurrent ? giftState.lidOpen : 0;
        const lightT = isAlreadyOpened ? 0.65 : isCurrent ? giftState.interiorLight : 0;
        const riseT = isAlreadyOpened ? 0.55 : isCurrent ? giftState.paperRise : 0;
        const unfoldT = isAlreadyOpened ? 1 : isCurrent ? giftState.paperUnfold : 0;

        node.group.position.y =
          node.islandPos.y + Math.sin(elapsed * 0.85 + node.phase) * 0.055 * motion;
        node.boxAnchor.rotation.y =
          isCurrent ? 0.22 : 0.35 + Math.sin(elapsed * 0.35 + node.phase) * 0.08 * motion;

        // Ribbon reaction
        node.bowGroup.position.y = 0.24 + ribbonT * 0.26;
        node.bowGroup.rotation.y = ribbonT * (node.index === 2 ? 2.4 : 0.85);
        node.bowGroup.scale.setScalar(Math.max(0.01, 1 - ribbonT * 0.42));
        node.ribbonStraps.forEach((strap) => {
          strap.scale.set(
            1 + ribbonT * 0.1,
            Math.max(0.05, 1 - ribbonT * (node.index === 3 ? 0.85 : 0.16)),
            1 + ribbonT * 0.1
          );
        });

        // Distinct lid & box physics per gift!
        if (node.index === 0) {
          // Gift 0: Classic rear-hinged flip lid
          node.lidGroup.rotation.x = THREE.MathUtils.lerp(
            node.lidGroup.rotation.x,
            -lidT * 1.42,
            damp * 1.5
          );
        } else if (node.index === 1 && node.splitDoorLeft && node.splitDoorRight) {
          // Gift 1: Dual split keepsake doors swinging outward left & right
          node.splitDoorLeft.rotation.z = THREE.MathUtils.lerp(
            node.splitDoorLeft.rotation.z,
            lidT * 1.55,
            damp * 1.5
          );
          node.splitDoorRight.rotation.z = THREE.MathUtils.lerp(
            node.splitDoorRight.rotation.z,
            -lidT * 1.55,
            damp * 1.5
          );
        } else if (node.index === 2) {
          // Gift 2: Telescoping hatbox lid lifting vertically & drifting aside
          const baseLidY = 0.74 / 2 + 0.01;
          node.lidGroup.position.y = THREE.MathUtils.lerp(
            node.lidGroup.position.y,
            baseLidY + lidT * 0.82,
            damp * 1.5
          );
          node.lidGroup.position.x = THREE.MathUtils.lerp(
            node.lidGroup.position.x,
            -lidT * 0.46,
            damp * 1.5
          );
          node.lidGroup.rotation.z = THREE.MathUtils.lerp(
            node.lidGroup.rotation.z,
            lidT * 0.34,
            damp * 1.5
          );
        } else if (node.index === 3 && node.bloomWalls) {
          // Gift 3: Lid lifts off cleanly while 4 box walls bloom outward like petals
          const baseLidY = 0.74 / 2 + 0.01;
          node.lidGroup.position.y = THREE.MathUtils.lerp(
            node.lidGroup.position.y,
            baseLidY + lidT * 1.15,
            damp * 1.5
          );
          node.lidGroup.scale.setScalar(
            THREE.MathUtils.lerp(node.lidGroup.scale.x, Math.max(0.01, 1 - lidT * 0.7), damp * 1.5)
          );
          const openAng = lidT * 0.88;
          node.bloomWalls[0].rotation.x = THREE.MathUtils.lerp(node.bloomWalls[0].rotation.x, openAng, damp * 1.5);
          node.bloomWalls[1].rotation.x = THREE.MathUtils.lerp(node.bloomWalls[1].rotation.x, -openAng, damp * 1.5);
          node.bloomWalls[2].rotation.z = THREE.MathUtils.lerp(node.bloomWalls[2].rotation.z, openAng, damp * 1.5);
          node.bloomWalls[3].rotation.z = THREE.MathUtils.lerp(node.bloomWalls[3].rotation.z, -openAng, damp * 1.5);
        }

        // Interior light glows
        node.cavityLight.intensity = THREE.MathUtils.lerp(
          node.cavityLight.intensity,
          lightT * 6.2,
          damp * 1.5
        );
        (node.innerGlow.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.lerp(
          (node.innerGlow.material as THREE.SpriteMaterial).opacity,
          0.12 + lightT * 0.56,
          damp
        );

        // Physical hinged paper rises & unfolds flat
        node.paperGroup.visible = riseT > 0.04;
        if (node.paperGroup.visible) {
          node.paperGroup.position.y = 0.15 + riseT * 0.86;
          node.paperGroup.scale.setScalar(0.55 + riseT * 0.48);
          node.paperTopHinge.rotation.x = (1 - unfoldT) * Math.PI * 0.85;
        }
      });

      // Stepping stones illuminate progressively along the garden path
      steppingStones.forEach((s) => {
        const lit = giftState.activeIndex > s.segmentIdx || giftState.isOutroReached;
        const mat = s.mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, lit ? 0.85 : 0.22, damp);
      });

      // Reaction 1: Happiness — blooming petals & warm golden shimmer
      const happyIntensity =
        giftState.activeIndex === 0 ? giftState.interiorLight : giftState.openedIndices.includes(0) ? 0.55 : 0;
      petalInstMat.opacity = THREE.MathUtils.lerp(petalInstMat.opacity, happyIntensity * 0.82, damp);
      for (let i = 0; i < petalCount; i++) {
        const s = happySeeds[i];
        const cycle = (elapsed * s.speed * motion + s.yOff) % 2.8;
        const rad = s.radius * (0.75 + happyIntensity * 0.45);
        _v1.set(
          happyCenter.x + Math.cos(s.angle + elapsed * 0.45 * motion) * rad,
          happyCenter.y - 0.1 + cycle,
          happyCenter.z + Math.sin(s.angle + elapsed * 0.45 * motion) * rad
        );
        _euler.set(elapsed + i, elapsed * 0.7 + i, i * 0.5);
        _q.setFromEuler(_euler);
        _scale.setScalar(0.75 + happyIntensity * 0.45);
        _m4.compose(_v1, _q, _scale);
        happyPetals.setMatrixAt(i, _m4);
      }
      happyPetals.instanceMatrix.needsUpdate = true;

      // Reaction 2: Courage — rising golden light rays
      const courageIntensity =
        giftState.activeIndex === 1 ? giftState.interiorLight : giftState.openedIndices.includes(1) ? 0.45 : 0;
      courageRayMats.forEach((mat, i) => {
        const pulse = 0.82 + Math.sin(elapsed * 2.2 + i) * 0.18 * motion;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, courageIntensity * 0.24 * pulse, damp);
      });

      // Reaction 3: Beautiful Opportunities — expanding illuminated champagne arches
      const oppIntensity =
        giftState.activeIndex === 2 ? giftState.interiorLight : giftState.openedIndices.includes(2) ? 0.6 : 0;
      oppArches.forEach(({ mesh, mat }, i) => {
        const targetScale = 0.8 + oppIntensity * (0.28 + i * 0.08);
        mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, targetScale, damp));
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0.18 + oppIntensity * 0.65, damp);
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.15 + oppIntensity * 0.85, damp);
      });

      // Reaction 4: Wonderful People — floating lights gathering gently together
      const peopleIntensity =
        giftState.activeIndex === 3 ? giftState.interiorLight : giftState.openedIndices.includes(3) ? 0.75 : 0;
      peopleMat.opacity = THREE.MathUtils.lerp(peopleMat.opacity, 0.16 + peopleIntensity * 0.78, damp);
      for (let i = 0; i < peopleCount; i++) {
        const s = peopleSeeds[i];
        const r = THREE.MathUtils.lerp(s.farR, s.nearR, peopleIntensity);
        const ang = s.angle + elapsed * 0.26 * motion;
        _v1.set(
          peopleCenter.x + Math.cos(ang) * r,
          peopleCenter.y + s.y + Math.sin(elapsed * 1.1 + s.phase) * 0.16 * motion,
          peopleCenter.z + Math.sin(ang) * r
        );
        _q.identity();
        _scale.setScalar(0.65 + peopleIntensity * 0.55);
        _m4.compose(_v1, _q, _scale);
        peopleLights.setMatrixAt(i, _m4);
      }
      peopleLights.instanceMatrix.needsUpdate = true;

      // Ambient garden fireflies
      for (let i = 0; i < fireflyCount; i++) {
        const f = fireflySeeds[i];
        _v1.set(
          f.x + Math.sin(elapsed * 0.35 + f.phase) * 0.26 * motion,
          f.y + Math.cos(elapsed * 0.3 + f.phase) * 0.22 * motion,
          f.z
        );
        _q.identity();
        _scale.setScalar(0.7 + Math.sin(elapsed * 2.1 + f.phase) * 0.35 * motion);
        _m4.compose(_v1, _q, _scale);
        fireflies.setMatrixAt(i, _m4);
      }
      fireflies.instanceMatrix.needsUpdate = true;
    },
    dispose: () => disposeObjectTree(root, textures),
  };
}

/* ============================================================================
 * ENVIRONMENT 5A — THE GOLDEN HOUR REVELATION (PHYSICAL WRITING TABLE & TERRACE)
 * Palette: Deep Plum #382A40 (30%) · Sunset Peach #E9A58E (20%)
 *          Rose Gold #C98D83 (15%) · Honey Amber #D6A45E (15%)
 *          Champagne #F5DFC0 (15%) · Soft Coral #DB817F (5%)
 * Grounded physical Golden Hour terrace writing table: dark plum-walnut &
 * warm travertine slab, arched sunset window wall casting low-angle golden
 * sunbeams & real shadows, brass wax-seal stamper, glass bud vase with
 * botanical sprigs, and a thick physical cotton envelope with wax seal break,
 * beveled hinged flap, and 3-panel folded stationery unfolding smoothly.
 * ========================================================================== */
function buildLetterScene(
  _content: BirthdayContentConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ChapterSceneHandle {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];

  const wood = createWoodGrainTextures(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const salutationPreview = _content.chapter4.letterSalutation
    .replaceAll('[Recipient Name]', _content.recipientName)
    .replaceAll('[Your Name]', _content.senderName)
    .replaceAll('[Birthday Date]', _content.birthdayDate);
  const paperTex = createWishPaperTexture(
    'PERSONAL LETTER',
    `For ${_content.recipientName}`,
    salutationPreview,
    maxAnisotropy
  );
  const goldenGlowTex = createSoftGlowTexture(
    'rgba(255, 244, 220, 0.94)',
    'rgba(214, 164, 94, 0.40)',
    'rgba(56, 42, 64, 0)'
  );
  textures.push(wood.map, wood.bumpMap, shadowTex, paperTex, goldenGlowTex);

  // 4-Role Golden Hour Physical Lighting (Low-angle sunset key + warm bounce + deep plum fill + seal sweep)
  const hemi = new THREE.HemisphereLight(0xf3d4b4, 0x2a1f33, 0.62);
  root.add(hemi);

  const sunKey = new THREE.DirectionalLight(0xffd6a0, 1.85);
  sunKey.position.set(-5.8, 4.4, 3.6);
  if (!isSoftwareGl) {
    sunKey.castShadow = true;
    sunKey.shadow.mapSize.set(1024, 1024);
    sunKey.shadow.camera.left = -5;
    sunKey.shadow.camera.right = 5;
    sunKey.shadow.camera.top = 5;
    sunKey.shadow.camera.bottom = -5;
    sunKey.shadow.bias = -0.0005;
  }
  root.add(sunKey);

  const roseFill = new THREE.DirectionalLight(0xc98d83, 0.72);
  roseFill.position.set(4.8, 2.6, 2.2);
  root.add(roseFill);

  const plumRim = new THREE.DirectionalLight(0x523c61, 0.75);
  plumRim.position.set(2.5, 4.2, -5.2);
  root.add(plumRim);

  // Sweeping honey-amber specular light gliding over the wax seal during seal-glow
  const sealSweepLight = new THREE.PointLight(0xffdfb0, 1.8, 7.5, 1.8);
  sealSweepLight.position.set(-1.2, 1.35, 1.1);
  root.add(sealSweepLight);

  // ---- ARCHITECTURAL GOLDEN HOUR TERRACE WALL & SUNSET WINDOW ARCHES ----
  const plumWallMat = new THREE.MeshStandardMaterial({
    color: 0x382a40,
    roughness: 0.88,
    metalness: 0.04,
  });
  const warmSunsetBackdropMat = new THREE.MeshBasicMaterial({
    color: 0xe39e86,
  });
  const amberHorizonMat = new THREE.MeshBasicMaterial({
    color: 0xd6a45e,
  });

  // Distant sunset glow plane visible strictly through the arched terrace windows
  const sunsetHorizon = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), warmSunsetBackdropMat);
  sunsetHorizon.position.set(0, 2.6, -6.2);
  root.add(sunsetHorizon);

  const sunsetBand = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.4), amberHorizonMat);
  sunsetBand.position.set(0, 1.0, -6.15);
  root.add(sunsetBand);

  // Architectural Deep Plum piers framing two warm sunset terrace windows
  const pierCoords: Array<[number, number, number]> = [
    [-5.4, 2.5, -4.2],
    [-1.4, 2.5, -4.2],
    [2.6, 2.5, -4.2],
    [6.2, 2.5, -4.2],
  ];
  pierCoords.forEach(([px, py, pz]) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.55, 8.2, 0.65), plumWallMat);
    pier.position.set(px, py, pz);
    root.add(pier);
  });

  // Upper lintel & lower balustrade wall framing the sunset openings
  const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(16, 2.6, 0.72), plumWallMat);
  upperLintel.position.set(0.4, 5.2, -4.18);
  root.add(upperLintel);

  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(16, 2.1, 0.72), plumWallMat);
  lowerWall.position.set(0.4, -0.35, -4.18);
  root.add(lowerWall);

  // Subtle slanted golden-hour window sunbeams entering through the terrace opening
  const sunbeamMats: THREE.MeshBasicMaterial[] = [];
  const beamConfigs = [
    { x: -2.4, y: 2.2, z: -2.1, rz: -0.44, w: 1.55, h: 7.4 },
    { x: 0.4, y: 2.4, z: -2.5, rz: -0.40, w: 1.85, h: 7.8 },
    { x: 2.8, y: 2.1, z: -2.9, rz: -0.38, w: 1.35, h: 7.2 },
  ];
  beamConfigs.forEach((b) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf5dfc0,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    sunbeamMats.push(mat);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), mat);
    beam.position.set(b.x, b.y, b.z);
    beam.rotation.z = b.rz;
    root.add(beam);
  });

  // ---- GROUNDED PHYSICAL WALNUT & TRAVERTINE WRITING TABLE ----
  const tableGroup = new THREE.Group();
  const tableSurfaceY = 0.0;

  const walnutApronMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    bumpMap: wood.bumpMap,
    bumpScale: 0.02,
    color: 0x5c414d,
    roughness: 0.56,
    metalness: 0.06,
  });
  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xdcc7b1,
    roughness: 0.82,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd6a45e,
    metalness: 0.84,
    roughness: 0.24,
  });

  const tableBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 3.4), walnutApronMat);
  tableBase.position.set(0, tableSurfaceY - 0.12, -0.15);
  tableBase.receiveShadow = true;
  tableGroup.add(tableBase);

  const stoneInlay = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.03, 2.55), travertineMat);
  stoneInlay.position.set(0, tableSurfaceY - 0.005, -0.1);
  stoneInlay.receiveShadow = true;
  tableGroup.add(stoneInlay);

  // Delicate brass inlay trim framing the writing surface
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(5.86, 0.015, 0.03), brassMat);
  trimFront.position.set(0, tableSurfaceY + 0.01, 1.18);
  const trimBack = trimFront.clone();
  trimBack.position.z = -1.38;
  tableGroup.add(trimFront, trimBack);

  // Tactile Prop 1: Antique Brass Wax-Seal Stamper & Melting Spoon resting on left
  const stamperGroup = new THREE.Group();
  stamperGroup.position.set(-1.82, tableSurfaceY + 0.01, 0.22);
  stamperGroup.rotation.y = 0.38;
  const stamperBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 20), brassMat);
  stamperBase.position.y = 0.035;
  stamperBase.castShadow = true;
  const stamperNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.065, 0.12, 16), brassMat);
  stamperNeck.position.y = 0.12;
  const stamperHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.045, 0.28, 16),
    new THREE.MeshStandardMaterial({ color: 0x382a40, roughness: 0.36, metalness: 0.12 })
  );
  stamperHandle.position.y = 0.31;
  const stamperFinial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), brassMat);
  stamperFinial.position.y = 0.46;
  stamperGroup.add(stamperBase, stamperNeck, stamperHandle, stamperFinial);
  addContactShadow(stamperGroup, 0.28, 0.004, shadowTex);
  tableGroup.add(stamperGroup);

  // Tactile Prop 2: Small Dark-Plum Ceramic Bud Vase with Golden Hour Botanical Sprigs on back-right
  const vaseGroup = new THREE.Group();
  vaseGroup.position.set(1.92, tableSurfaceY + 0.01, -0.58);
  const vaseMat = new THREE.MeshStandardMaterial({
    color: 0x4b3552,
    roughness: 0.32,
    metalness: 0.16,
  });
  const vaseBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 0.56, 20), vaseMat);
  vaseBody.position.y = 0.28;
  vaseBody.castShadow = true;
  const vaseNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.18, 18), vaseMat);
  vaseNeck.position.y = 0.64;
  vaseGroup.add(vaseBody, vaseNeck);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x6f5547, roughness: 0.8 });
  const budMat = new THREE.MeshStandardMaterial({
    color: 0xe9a58e,
    emissive: 0x8f4c46,
    emissiveIntensity: 0.14,
    roughness: 0.52,
  });
  const botanicalBlooms: THREE.Group[] = [];
  [-0.22, 0.04, 0.24].forEach((tiltZ, bi) => {
    const sprig = new THREE.Group();
    sprig.position.set(0, 0.72, 0);
    sprig.rotation.set(-0.1 + bi * 0.08, bi * 0.7, tiltZ);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.78 + bi * 0.14, 6), stemMat);
    stem.position.y = 0.39 + bi * 0.07;
    sprig.add(stem);

    const blossom = new THREE.Group();
    blossom.position.y = 0.76 + bi * 0.14;
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * Math.PI * 2;
      const pet = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), budMat);
      pet.scale.set(0.6, 1.3, 0.24);
      pet.position.set(Math.cos(ang) * 0.05, 0.02, Math.sin(ang) * 0.05);
      pet.rotation.set(0.55, -ang, 0);
      blossom.add(pet);
    }
    sprig.add(blossom);
    vaseGroup.add(sprig);
    botanicalBlooms.push(blossom);
  });
  addContactShadow(vaseGroup, 0.36, 0.004, shadowTex);
  tableGroup.add(vaseGroup);

  root.add(tableGroup);

  // Subtle floating dust motes catching the golden-hour window sunbeam
  const particleCount = 48;
  const particleGeo = new THREE.SphereGeometry(0.015, 6, 6);
  const particleMat = new THREE.MeshBasicMaterial({
    color: 0xf5dfc0,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const goldenParticles = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
  goldenParticles.frustumCulled = false;
  const particleSeeds = Array.from({ length: particleCount }, (_, i) => ({
    x: -3.2 + (((i * 43) % 100) / 100) * 6.4,
    y: 0.28 + (((i * 37) % 100) / 100) * 2.8,
    z: -1.8 + (((i * 61) % 100) / 100) * 2.9,
    phase: i * 0.65,
    scale: 0.55 + (((i * 29) % 100) / 150),
  }));
  root.add(goldenParticles);

  // ---- HERO PHYSICAL 3D COTTON ENVELOPE RESTING ON THE WRITING TABLE ----
  const envelopeRoot = new THREE.Group();
  envelopeRoot.position.set(0, tableSurfaceY + 0.045, 0.14);

  const envelopeOuterMat = new THREE.MeshStandardMaterial({
    color: 0xf4dec0,
    roughness: 0.82,
    metalness: 0.02,
  });
  const creamPaperMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.02,
  });
  const innerLinerMat = new THREE.MeshStandardMaterial({
    color: 0xd99b88,
    roughness: 0.68,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0x7b2c3d,
    emissive: 0x381922,
    emissiveIntensity: 0.12,
    roughness: 0.28,
    metalness: 0.16,
    transparent: true,
    opacity: 1,
  });

  const envW = 1.96;
  const envH = 1.26;
  const envBack = new THREE.Mesh(new THREE.BoxGeometry(envW, envH, 0.038), envelopeOuterMat);
  envBack.castShadow = true;
  envBack.receiveShadow = true;
  envelopeRoot.add(envBack);

  const envRim = new THREE.Mesh(new THREE.BoxGeometry(envW + 0.026, envH + 0.026, 0.022), brassMat);
  envRim.position.z = -0.014;
  envelopeRoot.add(envRim);

  const envPocket = new THREE.Mesh(
    new THREE.BoxGeometry(envW - 0.02, envH * 0.96, 0.02),
    envelopeOuterMat
  );
  envPocket.position.set(0, -0.01, 0.036);
  envelopeRoot.add(envPocket);

  // Thick Beveled Triangular Hinged Top Flap
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-envW / 2, 0);
  flapShape.lineTo(envW / 2, 0);
  flapShape.lineTo(0, -envH * 0.56);
  flapShape.closePath();

  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.006,
    bevelSegments: 2,
  });
  const flapHinge = new THREE.Group();
  flapHinge.position.set(0, envH / 2, 0.048);
  const flapMesh = new THREE.Mesh(flapGeo, envelopeOuterMat);
  flapMesh.castShadow = true;
  const flapLiner = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), innerLinerMat);
  flapLiner.position.z = -0.004;
  flapHinge.add(flapMesh, flapLiner);
  envelopeRoot.add(flapHinge);

  // Sculpted Breakable Wax Seal + Golden Highlight Ring
  const sealGroup = new THREE.Group();
  sealGroup.position.set(0, -0.04, 0.078);

  const waxHalfLeft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.165, 0.038, 18, 1, false, 0, Math.PI),
    waxMat
  );
  waxHalfLeft.rotation.x = Math.PI / 2;
  const waxHalfRight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.165, 0.038, 18, 1, false, Math.PI, Math.PI),
    waxMat
  );
  waxHalfRight.rotation.x = Math.PI / 2;

  const sealStampRim = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 8, 24), brassMat);
  sealStampRim.position.z = 0.022;

  const sealHaloMat = new THREE.MeshBasicMaterial({
    color: 0xe8b978,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sealHaloRing = new THREE.Mesh(new THREE.RingGeometry(0.175, 0.215, 32), sealHaloMat);
  sealHaloRing.position.z = 0.026;

  sealGroup.add(waxHalfLeft, waxHalfRight, sealStampRim, sealHaloRing);
  envelopeRoot.add(sealGroup);

  // 3-Panel Folded Cotton Stationery sliding out & unfolding cleanly
  const paperRoot = new THREE.Group();
  paperRoot.position.set(0, -0.02, 0.02);

  const panelW = 1.68;
  const panelH = 0.56;
  const centerPanel = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), creamPaperMat);

  const topFoldHinge = new THREE.Group();
  topFoldHinge.position.set(0, panelH / 2, 0.002);
  const topPanel = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), creamPaperMat);
  topPanel.position.y = panelH / 2;
  topFoldHinge.add(topPanel);

  const bottomFoldHinge = new THREE.Group();
  bottomFoldHinge.position.set(0, -panelH / 2, 0.002);
  const bottomPanel = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), creamPaperMat);
  bottomPanel.position.y = -panelH / 2;
  bottomFoldHinge.add(bottomPanel);

  paperRoot.add(centerPanel, topFoldHinge, bottomFoldHinge);
  envelopeRoot.add(paperRoot);
  root.add(envelopeRoot);

  // Expanding Golden Radiance Bloom on exit toward Birthday Finale
  const exitBloomMat = new THREE.SpriteMaterial({
    map: goldenGlowTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const exitBloomSprite = new THREE.Sprite(exitBloomMat);
  exitBloomSprite.position.set(0, 1.35, 1.4);
  exitBloomSprite.scale.set(0.5, 0.5, 1);
  root.add(exitBloomSprite);

  let exitBloomT = 0;

  return {
    sceneId: 'letter',
    root,
    interactables,
    defaultFov: 38,
    update: (elapsed, delta, state, camera, pointer, scrollProgress) => {
      const motion = state.reducedMotion ? 0 : 1;
      const damp = state.reducedMotion ? 1 : 1 - Math.exp(-3.4 * delta);
      const isPortrait = camera.aspect < 0.95;

      const effectiveScroll =
        state.letterStage === 'reading' ? Math.max(scrollProgress, 0.94) : scrollProgress;
      const choreo = computeLetterChoreography(effectiveScroll);
      const typingT = THREE.MathUtils.clamp(state.letterTypingProgress, 0, 1);
      const foldBackT = state.letterExitFolding ? 1 : 0;

      // Cinematographer 3/4 approach above the physical writing table -> lifts cleanly as paper unfolds
      const approach = choreo.envelopePresence;
      const camX =
        THREE.MathUtils.lerp(-1.35, 0.0, approach) + pointer.x * 0.22;
      const camY =
        THREE.MathUtils.lerp(1.48, 1.24, approach) +
        choreo.paperSlide * 0.34 +
        pointer.y * 0.1;
      const camZ =
        (isPortrait ? 6.1 : THREE.MathUtils.lerp(5.25, 3.85, approach)) -
        choreo.paperUnfold * 0.22 -
        typingT * 0.16;

      _v1.set(camX, camY, camZ);
      _v2.set(
        THREE.MathUtils.lerp(0.1, 0.0, approach),
        THREE.MathUtils.lerp(0.42, 0.88, approach) + choreo.paperSlide * 0.32,
        0.0
      );
      camera.position.lerp(_v1, damp);
      camera.lookAt(_v2);

      // Envelope rests physically flat on the table during intro, lifts cleanly to unseal,
      // then glides gently back down to the desk as the unfolded letter settles into view
      const liftT = smoothstep(0.30, 0.54, effectiveScroll);
      const readingHandOff = smoothstep(0.84, 0.94, effectiveScroll);
      const restingX = -Math.PI / 2 + 0.02;
      const presentationX = -0.12;
      envelopeRoot.visible = readingHandOff < 0.98 || state.letterExitFolding;

      const baseEnvY = THREE.MathUtils.lerp(tableSurfaceY + 0.045, 0.92, liftT);
      const targetEnvY = THREE.MathUtils.lerp(baseEnvY, tableSurfaceY - 0.18, readingHandOff);
      envelopeRoot.position.y = THREE.MathUtils.lerp(
        envelopeRoot.position.y,
        targetEnvY + Math.sin(elapsed * 0.95) * 0.022 * liftT * (1 - readingHandOff) * motion,
        damp * 1.45
      );
      envelopeRoot.position.z = THREE.MathUtils.lerp(
        envelopeRoot.position.z,
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.14, 0.28, liftT), -0.35, readingHandOff),
        damp * 1.45
      );
      envelopeRoot.rotation.x = THREE.MathUtils.lerp(
        envelopeRoot.rotation.x,
        THREE.MathUtils.lerp(restingX, presentationX, liftT),
        damp * 1.45
      );
      envelopeRoot.rotation.z = THREE.MathUtils.lerp(
        envelopeRoot.rotation.z,
        THREE.MathUtils.lerp(0.18, 0.0, liftT),
        damp * 1.45
      );
      envelopeRoot.rotation.y =
        Math.sin(elapsed * 0.48) * 0.045 * liftT * motion * (1 - choreo.paperUnfold * 0.7);
      const envScale = THREE.MathUtils.lerp(1.0, 0.88, readingHandOff);
      envelopeRoot.scale.setScalar(THREE.MathUtils.lerp(envelopeRoot.scale.x, envScale, damp * 1.5));

      // Sweeping golden specular highlight across wax seal -> clean break
      const sweepX = Math.sin(elapsed * 1.8 * motion) * 0.9;
      sealSweepLight.position.set(sweepX, 1.25, 1.35);
      sealSweepLight.intensity = THREE.MathUtils.lerp(
        sealSweepLight.intensity,
        1.6 + choreo.sealGlow * 2.6 + typingT * 1.1 + foldBackT * 4.5,
        damp
      );

      sealHaloMat.opacity = choreo.sealGlow * (1 - choreo.sealBreak) * 0.46;
      sealHaloRing.scale.setScalar(0.96 + choreo.sealGlow * 0.22);

      waxHalfLeft.position.x = -choreo.sealBreak * 0.26;
      waxHalfLeft.rotation.z = choreo.sealBreak * 0.48;
      waxHalfRight.position.x = choreo.sealBreak * 0.26;
      waxHalfRight.rotation.z = -choreo.sealBreak * 0.48;
      waxMat.opacity = Math.max(0, 1 - choreo.sealBreak * 1.25);
      sealStampRim.visible = choreo.sealBreak < 0.35;
      sealGroup.visible = choreo.sealBreak < 0.96;

      // Triangular top flap hinges open cleanly with smooth spring damping
      flapHinge.rotation.x = THREE.MathUtils.lerp(
        flapHinge.rotation.x,
        -choreo.flapOpen * Math.PI * 0.94,
        damp * 1.8
      );

      // 3-panel stationery slides out & unfolds smoothly with damped creases
      const effectiveUnfold = Math.max(0, choreo.paperUnfold * (1 - foldBackT * 0.85));
      paperRoot.visible = (choreo.paperSlide > 0.02 && readingHandOff < 0.96) || state.letterExitFolding;
      paperRoot.position.y = THREE.MathUtils.lerp(
        paperRoot.position.y,
        THREE.MathUtils.lerp(-0.02, 0.78, choreo.paperSlide),
        damp * 1.8
      );
      paperRoot.position.z = THREE.MathUtils.lerp(
        paperRoot.position.z,
        THREE.MathUtils.lerp(0.02, 0.32, choreo.paperSlide),
        damp * 1.8
      );
      topFoldHinge.rotation.x = THREE.MathUtils.lerp(
        topFoldHinge.rotation.x,
        (1 - effectiveUnfold) * Math.PI * 0.88,
        damp * 1.8
      );
      bottomFoldHinge.rotation.x = THREE.MathUtils.lerp(
        bottomFoldHinge.rotation.x,
        -(1 - effectiveUnfold) * Math.PI * 0.88,
        damp * 1.8
      );

      sunbeamMats.forEach((mat, i) => {
        const wave = 0.88 + Math.sin(elapsed * 0.7 + i * 1.3) * 0.12 * motion;
        mat.opacity = (0.048 + typingT * 0.032) * wave;
      });

      // Vase botanicals open subtly as letter is read
      const bloomScale = 0.92 + typingT * 0.22;
      botanicalBlooms.forEach((b, i) => {
        b.scale.setScalar(THREE.MathUtils.lerp(b.scale.x, bloomScale, damp));
        b.rotation.y = elapsed * 0.12 * motion + i;
      });

      // Dust motes drifting in the warm window sunbeam
      for (let i = 0; i < particleCount; i++) {
        const p = particleSeeds[i];
        _v1.set(
          p.x + Math.sin(elapsed * 0.26 + p.phase) * 0.2 * motion,
          p.y + Math.cos(elapsed * 0.22 + p.phase) * 0.14 * motion,
          p.z
        );
        _q.identity();
        _scale.setScalar(p.scale * (0.85 + typingT * 0.25));
        _m4.compose(_v1, _q, _scale);
        goldenParticles.setMatrixAt(i, _m4);
      }
      goldenParticles.instanceMatrix.needsUpdate = true;

      // Expanding golden light bloom when exiting toward Birthday Finale
      if (state.letterExitFolding) {
        exitBloomT = Math.min(1, exitBloomT + delta * 2.5);
      } else {
        exitBloomT = Math.max(0, exitBloomT - delta * 3.0);
      }
      const bloomEased = smoothstep(0, 1, exitBloomT);
      exitBloomMat.opacity = bloomEased * 0.9;
      exitBloomSprite.scale.setScalar(0.6 + bloomEased * 13.5);
    },
    dispose: () => disposeObjectTree(root, textures),
  };
}

/* ============================================================================
 * ENVIRONMENT 5B — BIRTHDAY FINALE
 * Palette: Theatre Black #171419 · Velvet Burgundy #542334 · Champagne Gold #E1BE79
 *          Warm White #F7EBD7 · Rose Gold #B98778
 * Theatrical spotlight cake with discovery flame pulse, natural click/mic
 * candle extinguishing, room dim -> golden bloom -> fireworks & confetti.
 * ========================================================================== */
function buildChapter5Scene(
  content: BirthdayContentConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ChapterSceneHandle {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const textures: THREE.Texture[] = [];

  const wallTex = createCabernetVelvetWallTexture(maxAnisotropy);
  const frostingBump = createFrostingBumpTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const flameGlowTex = createSoftGlowTexture(
    'rgba(255, 245, 210, 1)',
    'rgba(225, 190, 121, 0.55)',
    'rgba(185, 135, 120, 0)'
  );
  textures.push(wallTex, frostingBump, shadowTex, flameGlowTex);

  const hemi = new THREE.HemisphereLight(0xe1be79, 0x171419, 0.44);
  root.add(hemi);

  const spot = new THREE.SpotLight(0xffe6b2, 11.5, 20, Math.PI / 4.8, 0.75, 1.5);
  spot.position.set(0, 8.0, 1.5);
  spot.target.position.set(0, 1.8, 0);
  if (!isSoftwareGl) {
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0004;
  }
  root.add(spot, spot.target);

  const candleGlowLight = new THREE.PointLight(0xffbf66, 4.4, 9.0, 1.8);
  candleGlowLight.position.set(0, 3.1, 0);
  root.add(candleGlowLight);

  const goldenCelebrationLight = new THREE.PointLight(0xe1be79, 0, 18, 1.3);
  goldenCelebrationLight.position.set(0, 4.8, 2.2);
  root.add(goldenCelebrationLight);

  const burgundyRim = new THREE.DirectionalLight(0x542334, 1.0);
  burgundyRim.position.set(-4, 4, -5);
  root.add(burgundyRim);

  const spotCone = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 8.4, 28, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xe1be79,
      transparent: true,
      opacity: 0.048,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  spotCone.position.set(0, 4.2, 0);
  root.add(spotCone);

  const hallWall = new THREE.Mesh(
    new THREE.CylinderGeometry(13, 13, 12, 32, 1, true),
    new THREE.MeshStandardMaterial({
      map: wallTex,
      color: 0xffffff,
      roughness: 0.9,
      side: THREE.BackSide,
    })
  );
  hallWall.position.y = 5;
  root.add(hallWall);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(13.5, 36),
    new THREE.MeshStandardMaterial({ color: 0x171419, roughness: 0.72, metalness: 0.08 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // Champagne Gold & Warm White Marble Pedestal
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe1be79,
    metalness: 0.86,
    roughness: 0.2,
  });
  const roseGoldMat = new THREE.MeshStandardMaterial({
    color: 0xb98778,
    metalness: 0.8,
    roughness: 0.24,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf7ebd7,
    roughness: 0.34,
    metalness: 0.06,
  });

  const cakeEnsemble = new THREE.Group();
  const standProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.05, 0.0),
    new THREE.Vector2(0.98, 0.14),
    new THREE.Vector2(0.32, 0.34),
    new THREE.Vector2(0.24, 0.82),
    new THREE.Vector2(1.88, 0.96),
    new THREE.Vector2(1.94, 1.08),
    new THREE.Vector2(0.0, 1.08),
  ];
  const standMesh = new THREE.Mesh(new THREE.LatheGeometry(standProfile, 36), marbleMat);
  standMesh.castShadow = true;
  standMesh.receiveShadow = true;
  const standGoldRim = new THREE.Mesh(new THREE.TorusGeometry(1.93, 0.032, 10, 48), goldMat);
  standGoldRim.rotation.x = Math.PI / 2;
  standGoldRim.position.y = 1.06;
  cakeEnsemble.add(standMesh, standGoldRim);
  addContactShadow(cakeEnsemble, 2.2, 0.015, shadowTex);

  // 3-Tier Cake (Warm White Frosting + Velvet Burgundy Glaze + Champagne Gold Trim)
  const frostingMat = new THREE.MeshStandardMaterial({
    color: 0xf7ebd7,
    bumpMap: frostingBump,
    bumpScale: 0.015,
    roughness: 0.6,
    metalness: 0.04,
  });
  const ganacheMat = new THREE.MeshStandardMaterial({
    color: 0x542334,
    roughness: 0.24,
    metalness: 0.12,
  });

  const tiers = [
    { r: 1.56, h: 0.72, y: 1.44 },
    { r: 1.15, h: 0.64, y: 2.12 },
    { r: 0.78, h: 0.54, y: 2.71 },
  ];
  tiers.forEach((t) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r * 1.02, t.h, 36), frostingMat);
    body.position.y = t.y;
    body.castShadow = true;
    body.receiveShadow = true;

    const topGlaze = new THREE.Mesh(
      new THREE.CylinderGeometry(t.r + 0.02, t.r + 0.02, 0.08, 36),
      ganacheMat
    );
    topGlaze.position.y = t.y + t.h / 2 - 0.02;

    const goldBand = new THREE.Mesh(new THREE.TorusGeometry(t.r + 0.01, 0.028, 10, 40), goldMat);
    goldBand.rotation.x = Math.PI / 2;
    goldBand.position.y = t.y - t.h / 2 + 0.04;

    cakeEnsemble.add(body, topGlaze, goldBand);
  });

  const topperArch = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.016, 8, 28, Math.PI),
    roseGoldMat
  );
  topperArch.position.set(0, 3.12, -0.35);
  cakeEnsemble.add(topperArch);

  // Interactive Candles with Discovery Pulse Ring
  interface CandleNode {
    index: number;
    flameGroup: THREE.Group;
    glow: THREE.Sprite;
    pulseRing: THREE.Mesh;
    smoke: THREE.Mesh;
    smokeAge: number;
    wasOut: boolean;
  }

  const candleNodes: CandleNode[] = [];
  const candleCount = Math.max(3, Math.min(7, content.chapter5.candleCount));
  const candleTopY = 2.98;

  for (let i = 0; i < candleCount; i++) {
    const angle = (i / candleCount) * Math.PI * 2 - Math.PI / 2;
    const radius = 0.44;
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;

    const cGroup = new THREE.Group();
    cGroup.position.set(cx, candleTopY, cz);

    const userData = {
      kind: 'candle',
      id: `candle-${i}`,
      index: i,
      label: `Blow out candle ${i + 1}`,
    };

    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.05, 0.52, 14),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xf7ebd7 : 0xb98778,
        roughness: 0.46,
        metalness: 0.06,
      })
    );
    wax.position.y = 0.26;
    wax.userData = userData;

    const goldCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.062, 0.04, 14), goldMat);
    goldCollar.position.y = 0.02;

    const wick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6),
      new THREE.MeshBasicMaterial({ color: 0x221c1c })
    );
    wick.position.y = 0.55;

    const flameGroup = new THREE.Group();
    flameGroup.position.y = 0.64;
    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.19, 12),
      new THREE.MeshBasicMaterial({ color: 0xffab42 })
    );
    outerFlame.position.y = 0.06;
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff7d6 })
    );
    innerFlame.position.y = 0.03;
    flameGroup.add(outerFlame, innerFlame);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flameGlowTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.y = 0.68;
    glow.scale.set(0.62, 0.62, 1);

    // Subtle visual discovery pulse ring around each lit flame when discoveryStage === 'ready'
    const pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.115, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe1be79,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pulseRing.position.y = 0.69;

    const smoke = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xd9cfc7, transparent: true, opacity: 0 })
    );
    smoke.position.y = 0.62;

    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.9, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.y = 0.44;
    hitProxy.userData = userData;

    cGroup.add(wax, goldCollar, wick, flameGroup, glow, pulseRing, smoke, hitProxy);
    cakeEnsemble.add(cGroup);
    interactables.push(hitProxy, wax);
    candleNodes.push({ index: i, flameGroup, glow, pulseRing, smoke, smokeAge: 0, wasOut: false });
  }

  root.add(cakeEnsemble);

  // Confetti (Champagne Gold, Warm White, Rose Gold, Velvet Burgundy)
  const confettiCount = 160;
  const confettiGeo = new THREE.PlaneGeometry(0.11, 0.18);
  const confettiMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
  confettiMesh.visible = false;
  confettiMesh.frustumCulled = false;

  const confettiColors = [0xe1be79, 0xf7ebd7, 0xb98778, 0x542334, 0xf2d79c];
  const confettiData = Array.from({ length: confettiCount }, (_, i) => {
    _color.setHex(confettiColors[i % confettiColors.length]);
    confettiMesh.setColorAt(i, _color);
    const angle = (i / confettiCount) * Math.PI * 2 * 5;
    const speed = 1.4 + (((i * 29) % 100) / 30);
    return {
      vx: Math.cos(angle) * speed,
      vy: 3.3 + (((i * 37) % 100) / 22),
      vz: Math.sin(angle) * speed,
      rx: i * 0.4,
      ry: i * 0.7,
      spin: 2.5 + (((i * 17) % 100) / 25),
    };
  });
  root.add(confettiMesh);

  // Fireworks (Champagne Gold, Rose Gold, Warm White)
  const fwCount = 108;
  const fwGeo = new THREE.SphereGeometry(0.044, 6, 6);
  const fwMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const fwMesh = new THREE.InstancedMesh(fwGeo, fwMat, fwCount);
  fwMesh.visible = false;
  fwMesh.frustumCulled = false;

  const burstOrigins = [
    new THREE.Vector3(-2.6, 5.1, -3.4),
    new THREE.Vector3(2.8, 5.5, -3.8),
    new THREE.Vector3(0.0, 6.1, -4.4),
  ];
  const fwParticles = Array.from({ length: fwCount }, (_, i) => {
    const burstIdx = Math.floor(i / 36);
    const localIdx = i % 36;
    const phi = Math.acos(1 - (2 * (localIdx + 0.5)) / 36);
    const theta = Math.PI * (1 + Math.sqrt(5)) * localIdx;
    const speed = 1.4 + (((localIdx * 19) % 100) / 60);
    _color.setHex(burstIdx === 1 ? 0xb98778 : burstIdx === 2 ? 0xf7ebd7 : 0xe1be79);
    fwMesh.setColorAt(i, _color);
    return {
      burstIdx,
      origin: burstOrigins[burstIdx],
      dx: Math.sin(phi) * Math.cos(theta) * speed,
      dy: Math.cos(phi) * speed,
      dz: Math.sin(phi) * Math.sin(theta) * speed,
    };
  });
  root.add(fwMesh);

  // Single small blooming golden light spark during the 0.55s blackout hush
  const climaxSparkMat = new THREE.SpriteMaterial({
    map: flameGlowTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const climaxSparkSprite = new THREE.Sprite(climaxSparkMat);
  climaxSparkSprite.position.set(0, 3.85, 0);
  climaxSparkSprite.scale.set(0.2, 0.2, 1);
  root.add(climaxSparkSprite);

  let celebrationElapsed = 0;

  return {
    sceneId: 5,
    root,
    interactables,
    defaultFov: 38,
    update: (elapsed, delta, state, camera, pointer, _scrollProgress) => {
      const motion = state.reducedMotion ? 0 : 1;
      const damp = state.reducedMotion ? 1 : 1 - Math.exp(-2.5 * delta);
      const litCount = state.extinguishedCandles.filter((out) => !out).length;
      const isReady = state.finaleDiscoveryStage === 'ready';
      const isPortrait = camera.aspect < 0.95;
      const aspectZoom = isPortrait ? 1.32 : 1.0;

      if (state.celebrationTriggered) {
        celebrationElapsed += delta;
        // Brief cinematic dim (0..0.55s) with single blooming golden spark, then full celebration!
        const isPauseDim = celebrationElapsed < 0.55;
        spot.intensity = THREE.MathUtils.lerp(spot.intensity, isPauseDim ? 2.6 : 13.5, damp * 1.4);
        goldenCelebrationLight.intensity = THREE.MathUtils.lerp(
          goldenCelebrationLight.intensity,
          isPauseDim ? 0.6 : 12.2,
          damp * 1.2
        );
        candleGlowLight.intensity = THREE.MathUtils.lerp(candleGlowLight.intensity, 0.25, damp);

        // Single golden spark blooms during blackout pause, then hands off to fireworks
        if (isPauseDim) {
          const sparkT = smoothstep(0.04, 0.54, celebrationElapsed);
          climaxSparkMat.opacity = Math.sin(sparkT * Math.PI) * 0.95 + sparkT * 0.4;
          climaxSparkSprite.scale.setScalar(0.28 + sparkT * 3.8);
        } else {
          const fadeOut = 1 - smoothstep(0.55, 1.05, celebrationElapsed);
          climaxSparkMat.opacity = fadeOut * 0.9;
          climaxSparkSprite.scale.setScalar(4.0 + (1 - fadeOut) * 3.0);
        }

        const orbitAngle = elapsed * 0.18 * motion;
        const pullT = Math.min(1, Math.max(0, (celebrationElapsed - 0.35) * 0.45));
        const rad = THREE.MathUtils.lerp(8.8, 11.2, pullT) * aspectZoom;
        const camY = THREE.MathUtils.lerp(3.55, 4.95, pullT);
        _v1.set(Math.sin(orbitAngle) * rad + pointer.x * 0.35, camY, Math.cos(orbitAngle) * rad);
        _v2.set(0, 3.12, 0);
      } else {
        celebrationElapsed = 0;
        climaxSparkMat.opacity = 0;
        spot.intensity = THREE.MathUtils.lerp(spot.intensity, isReady ? 12.5 : 10.5, damp);
        goldenCelebrationLight.intensity = THREE.MathUtils.lerp(goldenCelebrationLight.intensity, 0, damp);
        const readyBoost = isReady ? 1.35 : 1.0;
        candleGlowLight.intensity =
          (1.6 + litCount * 0.72) * readyBoost + Math.sin(elapsed * 9.5) * 0.22 * motion;

        const orbitAngle = elapsed * 0.13 * motion + pointer.x * 0.28;
        const targetRad = (isReady ? 8.35 : 9.85) * aspectZoom;
        const targetCamY = isReady ? 3.22 : 2.95;
        _v1.set(Math.sin(orbitAngle) * targetRad, targetCamY + pointer.y * 0.16, Math.cos(orbitAngle) * targetRad);
        _v2.set(0, 2.32, 0);
      }

      camera.position.lerp(_v1, damp);
      camera.lookAt(_v2);

      // Update candles, flames, discovery pulse rings, and rising smoke wisps
      candleNodes.forEach((c) => {
        const isOut = Boolean(state.extinguishedCandles[c.index]);
        c.flameGroup.visible = !isOut;
        c.glow.visible = !isOut;

        if (!isOut) {
          const flicker = 1 + Math.sin(elapsed * 12 + c.index * 2.1) * 0.12 * motion;
          const brightScale = isReady ? 1.15 : 1.0;
          c.flameGroup.scale.set(brightScale, flicker * brightScale, brightScale);
          c.flameGroup.rotation.z = Math.sin(elapsed * 7 + c.index) * 0.08 * motion;
          c.glow.scale.setScalar(isReady ? 0.78 : 0.62);

          // Gentle discovery visual pulse ring around lit flames
          const ringMat = c.pulseRing.material as THREE.MeshBasicMaterial;
          if (isReady) {
            c.pulseRing.lookAt(camera.position);
            const pulseCycle = ((elapsed * 0.85 + c.index * 0.19) % 1);
            c.pulseRing.scale.setScalar(0.85 + pulseCycle * 1.45);
            ringMat.opacity = Math.sin(pulseCycle * Math.PI) * 0.48;
          } else {
            ringMat.opacity = 0;
          }
        } else {
          (c.pulseRing.material as THREE.MeshBasicMaterial).opacity = 0;
          if (!c.wasOut) {
            c.wasOut = true;
            c.smokeAge = 0;
          }
          c.smokeAge += delta;
          const smokeMat = c.smoke.material as THREE.MeshBasicMaterial;
          if (c.smokeAge < 1.8) {
            c.smoke.position.y = 0.62 + c.smokeAge * 0.55;
            c.smoke.scale.setScalar(1 + c.smokeAge * 1.4);
            smokeMat.opacity = Math.max(0, (1 - c.smokeAge / 1.8) * 0.42);
          } else {
            smokeMat.opacity = 0;
          }
        }
      });

      // Confetti & Fireworks activate right after the 0.55s cinematic pause
      const showCelebrationFx = state.celebrationTriggered && celebrationElapsed >= 0.55;
      if (showCelebrationFx) {
        const fxT = celebrationElapsed - 0.55;
        confettiMesh.visible = true;
        fwMesh.visible = true;

        for (let i = 0; i < confettiCount; i++) {
          const p = confettiData[i];
          const cy = 3.1 + p.vy * fxT - 0.5 * 2.4 * fxT * fxT;
          const wrappedY = cy < 0.08 ? 0.08 : cy;
          const spread = cy < 0.08 ? 1 : fxT;
          _v1.set(
            p.vx * Math.min(spread, 2.8) + Math.sin(fxT * 2.2 + i) * 0.18 * motion,
            wrappedY,
            p.vz * Math.min(spread, 2.8) + Math.cos(fxT * 2.0 + i) * 0.18 * motion
          );
          _euler.set(p.rx + fxT * p.spin * motion, p.ry + fxT * p.spin * 0.8 * motion, fxT * 1.2 * motion);
          _q.setFromEuler(_euler);
          _scale.setScalar(1);
          _m4.compose(_v1, _q, _scale);
          confettiMesh.setMatrixAt(i, _m4);
        }
        confettiMesh.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < fwCount; i++) {
          const fp = fwParticles[i];
          const cycle = (fxT + fp.burstIdx * 0.85) % 2.6;
          const fade = Math.max(0, 1 - cycle / 2.2);
          _v1.set(
            fp.origin.x + fp.dx * cycle,
            fp.origin.y + fp.dy * cycle - 0.32 * cycle * cycle,
            fp.origin.z + fp.dz * cycle
          );
          _q.identity();
          _scale.setScalar(Math.max(0.001, fade * 1.35));
          _m4.compose(_v1, _q, _scale);
          fwMesh.setMatrixAt(i, _m4);
        }
        fwMesh.instanceMatrix.needsUpdate = true;
      } else {
        confettiMesh.visible = false;
        fwMesh.visible = false;
      }
    },
    dispose: () => disposeObjectTree(root, textures),
  };
}

export function buildChapterScene(
  sceneId: SceneId,
  content: BirthdayContentConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ChapterSceneHandle {
  switch (sceneId) {
    case 1:
      return buildChapter1Scene(content, maxAnisotropy, isSoftwareGl);
    case 2:
      return buildChapter2Scene(content, maxAnisotropy, isSoftwareGl);
    case 3:
      return buildChapter3Scene(content, maxAnisotropy, isSoftwareGl);
    case 4:
      return buildChapter4Scene(content, maxAnisotropy, isSoftwareGl);
    case 'letter':
      return buildLetterScene(content, maxAnisotropy, isSoftwareGl);
    case 5:
      return buildChapter5Scene(content, maxAnisotropy, isSoftwareGl);
  }
}

export function applyChapterEnvironment(scene: THREE.Scene, sceneId: SceneId): void {
  const theme = SCENE_THEMES[sceneId];
  scene.background = new THREE.Color(theme.sceneBgHex);
  scene.fog = new THREE.FogExp2(theme.fogHex, theme.fogDensity);
}
