import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BirthdayContentConfig } from '../config/birthdayContent';
import { SCENE_THEMES, type SceneId } from '../config/themeTokens';
import {
  applyChapterEnvironment,
  buildChapterScene,
  type ChapterSceneHandle,
  type SceneInteractionState,
} from './chapterBuilders';
import { FallbackBackdrop } from '../components/FallbackBackdrop';

export interface SceneHitPayload {
  kind:
    | 'envelope'
    | 'dossier'
    | 'casefile'
    | 'portal'
    | 'evidence'
    | 'star'
    | 'wish'
    | 'letter'
    | 'candle';
  id: string;
  index?: number;
  label?: string;
}

export interface SceneViewportProps {
  sceneId: SceneId;
  content: BirthdayContentConfig;
  interactionState: SceneInteractionState;
  scrollProgressRef: React.MutableRefObject<number>;
  forceFallback2D?: boolean;
  onSceneHit: (hit: SceneHitPayload) => void;
  onSceneHover?: (hit: SceneHitPayload | null) => void;
  onSceneReady?: (readyScene: SceneId) => void;
}

function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof window === 'undefined') return { supported: false, isSoftwareGl: true };
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export function SceneViewport({
  sceneId,
  content,
  interactionState,
  scrollProgressRef,
  forceFallback2D = false,
  onSceneHit,
  onSceneHover,
  onSceneReady,
}: SceneViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [renderedScene, setRenderedScene] = useState<SceneId>(sceneId);

  const sceneIdRef = useRef<SceneId>(sceneId);
  const contentRef = useRef<BirthdayContentConfig>(content);
  const stateRef = useRef<SceneInteractionState>(interactionState);
  const onHitRef = useRef(onSceneHit);
  const onHoverRef = useRef(onSceneHover);
  const onReadyRef = useRef(onSceneReady);

  sceneIdRef.current = sceneId;
  contentRef.current = content;
  stateRef.current = interactionState;
  onHitRef.current = onSceneHit;
  onHoverRef.current = onSceneHover;
  onReadyRef.current = onSceneReady;

  const swapSceneRef = useRef<((nextScene: SceneId, force?: boolean) => void) | null>(null);

  useEffect(() => {
    if (forceFallback2D) return;
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectWebGLSupport();
    if (!supported) {
      setWebglUnavailable(true);
      onReadyRef.current?.(sceneIdRef.current);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      onReadyRef.current?.(sceneIdRef.current);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.22;
    pmremGenerator.dispose();

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    let activeHandle: ChapterSceneHandle | null = null;
    const pointer = { x: 0, y: 0 };

    const loadScene = (targetScene: SceneId, force = false) => {
      if (!force && activeHandle && activeHandle.sceneId === targetScene) {
        return;
      }
      if (activeHandle) {
        scene.remove(activeHandle.root);
        activeHandle.dispose();
        activeHandle = null;
      }
      applyChapterEnvironment(scene, targetScene);
      const handle = buildChapterScene(
        targetScene,
        contentRef.current,
        maxAnisotropy,
        isSoftwareGl
      );
      activeHandle = handle;
      scene.add(handle.root);

      scene.environmentIntensity =
        targetScene === 3
          ? 0.95
          : targetScene === 'letter'
            ? 0.48
            : targetScene === 5
              ? 0.46
              : targetScene === 2
                ? 0.44
                : targetScene === 4
                  ? 0.44
                  : 0.42;

      camera.fov = handle.defaultFov;
      if (targetScene === 1) camera.position.set(-1.68, 2.58, 4.92);
      else if (targetScene === 2) camera.position.set(-1.15, 0.38, 7.65);
      else if (targetScene === 3) camera.position.set(-0.35, 0.14, 9.8);
      else if (targetScene === 4) camera.position.set(-3.2, 1.55, 7.4);
      else if (targetScene === 'letter') camera.position.set(-1.35, 1.48, 5.25);
      else camera.position.set(0, 2.85, 9.85);
      camera.updateProjectionMatrix();

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      handle.update(0.05, 0.05, stateRef.current, camera, pointer, scrollProgressRef.current);
      renderer.render(scene, camera);
      container.setAttribute('data-rendered-scene', String(targetScene));
      setRenderedScene(targetScene);
      setHoverLabel(null);
      onHoverRef.current?.(null);
      setSceneReady(true);
      onReadyRef.current?.(targetScene);
    };

    swapSceneRef.current = loadScene;
    loadScene(sceneIdRef.current, true);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let lastHoverCast = 0;
    let lastHoveredKey = '';

    const getHitFromEvent = (e: PointerEvent): SceneHitPayload | null => {
      if (!activeHandle || activeHandle.interactables.length === 0) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(activeHandle.interactables, false);
      if (hits.length === 0) return null;
      const ud = hits[0].object.userData as Partial<SceneHitPayload> | undefined;
      if (ud && ud.kind && ud.id) {
        return {
          kind: ud.kind,
          id: ud.id,
          index: ud.index,
          label: ud.label,
        };
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }
      const now = performance.now();
      if (now - lastHoverCast < (isSoftwareGl ? 130 : 48)) return;
      lastHoverCast = now;
      const hit = getHitFromEvent(e);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
      const nextKey = hit ? `${hit.kind}:${hit.id}` : '';
      if (nextKey !== lastHoveredKey) {
        lastHoveredKey = nextKey;
        setHoverLabel(hit?.label ?? null);
        onHoverRef.current?.(hit);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const hit = getHitFromEvent(e);
      if (hit) {
        window.getSelection()?.removeAllRanges();
        onHitRef.current(hit);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 95);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += delta;

      if (activeHandle) {
        activeHandle.update(
          elapsed,
          delta,
          stateRef.current,
          camera,
          pointer,
          scrollProgressRef.current
        );
      }
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      swapSceneRef.current = null;
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (activeHandle) {
        scene.remove(activeHandle.root);
        activeHandle.dispose();
        activeHandle = null;
      }
      envTarget.dispose();
      renderer.dispose();
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [forceFallback2D]);

  // Swap scene when sceneId changes OR when Personalized content impacting 3D props changes
  useEffect(() => {
    if (forceFallback2D) return;
    if (swapSceneRef.current) {
      swapSceneRef.current(sceneId, false);
    }
  }, [sceneId, forceFallback2D]);

  useEffect(() => {
    if (forceFallback2D) return;
    if (swapSceneRef.current) {
      swapSceneRef.current(sceneIdRef.current, true);
    }
  }, [
    forceFallback2D,
    content.organisationName,
    content.recipientName,
    content.chapter2.items,
    content.chapter3.stars,
    content.chapter4.wishes,
    content.chapter5.candleCount,
  ]);

  if (forceFallback2D || webglUnavailable) {
    return <FallbackBackdrop sceneId={sceneId} />;
  }

  const theme = SCENE_THEMES[sceneId];

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden select-none"
      data-testid="scene-viewport"
      data-scene={sceneId}
      data-rendered-scene={renderedScene}
      data-scene-ready={sceneReady ? 'true' : 'false'}
      data-webgl-mode="active"
    >
      <div ref={mountRef} className="h-full w-full select-none" aria-hidden="true" />
      {hoverLabel && (
        <div
          className="pointer-events-none fixed bottom-7 left-1/2 z-20 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs font-medium tracking-wide shadow-lg"
          style={{
            backgroundColor: theme.isLightTheme ? 'rgba(255, 241, 221, 0.94)' : 'rgba(23, 20, 25, 0.92)',
            borderColor: theme.borderHairline,
            color: theme.textPrimary,
          }}
          aria-live="polite"
        >
          {hoverLabel}
        </div>
      )}
    </div>
  );
}
