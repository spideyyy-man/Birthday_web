import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { SCENE_THEMES, type SceneId } from '../config/themeTokens';
import { audioManager } from '../core/audioManager';

export interface TransitionRequest {
  from: SceneId;
  to: SceneId;
  id: number;
}

interface ChapterTransitionProps {
  transition: TransitionRequest | null;
  reducedMotion: boolean;
  onMidpoint: (targetScene: SceneId) => void;
  onComplete: () => void;
}

/**
 * 5 vertical-oval gemstone sparkle points used exclusively during transitions
 * into/out of Character Study (zero connecting lines — independent starlight glints).
 */
const OVAL_SPARKLE_POINTS = [
  { x: '49%', y: '18%', size: 16 },
  { x: '63%', y: '37%', size: 13 },
  { x: '60%', y: '66%', size: 15 },
  { x: '40%', y: '72%', size: 14 },
  { x: '37%', y: '39%', size: 12 },
];

export function ChapterTransition({
  transition,
  reducedMotion,
  onMidpoint,
  onComplete,
}: ChapterTransitionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const veilRef = useRef<HTMLDivElement | null>(null);
  const leftCurtainRef = useRef<HTMLDivElement | null>(null);
  const rightCurtainRef = useRef<HTMLDivElement | null>(null);
  const caseLeafRef = useRef<HTMLDivElement | null>(null);
  const photoFanRef = useRef<HTMLDivElement | null>(null);
  const sparklesRef = useRef<HTMLDivElement | null>(null);
  const lightSweepRef = useRef<HTMLDivElement | null>(null);
  const goldenArcRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const midpointFiredRef = useRef<boolean>(false);

  const onMidpointRef = useRef(onMidpoint);
  const onCompleteRef = useRef(onComplete);
  onMidpointRef.current = onMidpoint;
  onCompleteRef.current = onComplete;

  const handleSkip = useCallback(() => {
    if (!transition) return;
    if (!midpointFiredRef.current) {
      midpointFiredRef.current = true;
      onMidpointRef.current(transition.to);
    }
    if (timelineRef.current) {
      timelineRef.current.progress(1);
    }
  }, [transition]);

  useEffect(() => {
    if (!transition) return;
    const container = containerRef.current;
    const veil = veilRef.current;
    const leftCurtain = leftCurtainRef.current;
    const rightCurtain = rightCurtainRef.current;
    const caseLeaf = caseLeafRef.current;
    const photoFan = photoFanRef.current;
    const sparkles = sparklesRef.current;
    const lightSweep = lightSweepRef.current;
    const goldenArc = goldenArcRef.current;

    if (
      !container ||
      !veil ||
      !leftCurtain ||
      !rightCurtain ||
      !caseLeaf ||
      !photoFan ||
      !sparkles ||
      !lightSweep ||
      !goldenArc
    ) {
      return;
    }

    midpointFiredRef.current = false;
    audioManager.playPaperTransition();

    const fireMidpoint = (target: SceneId) => {
      if (midpointFiredRef.current) return;
      midpointFiredRef.current = true;
      onMidpointRef.current(target);
    };

    const tl = gsap.timeline({
      onComplete: () => {
        timelineRef.current = null;
        gsap.set(container, { autoAlpha: 0, pointerEvents: 'none' });
        onCompleteRef.current();
      },
    });
    timelineRef.current = tl;

    const { from, to } = transition;
    const targetTheme = SCENE_THEMES[to];

    gsap.set(container, { autoAlpha: 1, pointerEvents: 'auto' });
    gsap.set(
      [veil, leftCurtain, rightCurtain, caseLeaf, photoFan, sparkles, lightSweep, goldenArc],
      { clearProps: 'all', autoAlpha: 0 }
    );

    // Reduced-motion mode: calm, swift cross-dissolve
    if (reducedMotion) {
      gsap.set(veil, { backgroundColor: targetTheme.dominantBg, autoAlpha: 0 });
      tl.to(veil, { autoAlpha: 0.94, duration: 0.18, ease: 'power1.inOut' })
        .add(() => fireMidpoint(to))
        .to(veil, { autoAlpha: 0, duration: 0.22, ease: 'power1.out' });
      return () => {
        tl.kill();
        timelineRef.current = null;
      };
    }

    // -----------------------------------------------------------------------
    // TRANSITION 1 -> 2: Case File opens & photographic silhouettes fan out
    // into the Charcoal Blue Evidence Archive (~2.25s)
    // -----------------------------------------------------------------------
    if (from === 1 && to === 2) {
      const fanCards = photoFan.querySelectorAll('[data-fan-card]');
      gsap.set(veil, {
        background: 'linear-gradient(135deg, #211A1B 0%, #20232B 100%)',
        autoAlpha: 0,
      });
      gsap.set(caseLeaf, {
        autoAlpha: 1,
        xPercent: 100,
        rotateY: -18,
        transformOrigin: 'left center',
      });
      gsap.set(photoFan, { autoAlpha: 1 });
      gsap.set(fanCards, {
        autoAlpha: 0,
        y: 90,
        scale: 0.72,
        rotate: (i: number) => (i - 1.5) * 9,
      });

      tl.to(veil, { autoAlpha: 0.98, duration: 0.48, ease: 'power2.inOut' })
        .to(
          caseLeaf,
          { xPercent: 0, rotateY: 0, duration: 0.56, ease: 'power3.inOut' },
          '-=0.38'
        )
        .to(
          fanCards,
          {
            autoAlpha: 0.92,
            y: 0,
            scale: 1,
            rotate: (i: number) => (i - 1.5) * 14,
            x: (i: number) => (i - 1.5) * 58,
            duration: 0.52,
            stagger: 0.06,
            ease: 'power2.out',
          },
          '-=0.18'
        )
        .add(() => fireMidpoint(to))
        .to(caseLeaf, { xPercent: -108, duration: 0.62, ease: 'power3.inOut' }, '+=0.14')
        .to(
          fanCards,
          {
            autoAlpha: 0,
            y: -60,
            scale: 1.12,
            x: (i: number) => (i - 1.5) * 180,
            duration: 0.62,
            stagger: 0.04,
            ease: 'power2.inOut',
          },
          '<'
        )
        .to(veil, { autoAlpha: 0, duration: 0.54, ease: 'power2.out' }, '-=0.36');
    }
    // -----------------------------------------------------------------------
    // TRANSITION 2 -> 3: Archival darkroom shutters part into Midnight Navy
    // while 5 vertical-oval gemstone starlight points crystallize (~2.35s)
    // -----------------------------------------------------------------------
    else if (from === 2 && to === 3) {
      const starNodes = sparkles.querySelectorAll('[data-gem-sparkle]');
      gsap.set(veil, {
        background:
          'radial-gradient(ellipse at 50% 48%, #192B49 0%, #101A30 62%, #0B1222 100%)',
        autoAlpha: 0,
      });
      gsap.set([leftCurtain, rightCurtain], {
        autoAlpha: 1,
        background: '#20232B',
      });
      gsap.set(leftCurtain, { xPercent: -102 });
      gsap.set(rightCurtain, { xPercent: 102 });
      gsap.set(sparkles, { autoAlpha: 1 });
      gsap.set(starNodes, { autoAlpha: 0, scale: 0.2, rotate: -25 });

      tl.to(leftCurtain, { xPercent: 0, duration: 0.48, ease: 'power3.inOut' })
        .to(rightCurtain, { xPercent: 0, duration: 0.48, ease: 'power3.inOut' }, '<')
        .to(veil, { autoAlpha: 1, duration: 0.36, ease: 'power2.inOut' }, '-=0.14')
        .to(
          starNodes,
          {
            autoAlpha: 1,
            scale: 1,
            rotate: 0,
            duration: 0.56,
            stagger: 0.07,
            ease: 'power2.out',
          },
          '-=0.14'
        )
        .add(() => fireMidpoint(to))
        .to([leftCurtain, rightCurtain], { autoAlpha: 0, duration: 0.2 }, '+=0.08')
        .to(
          starNodes,
          {
            autoAlpha: 0,
            scale: 1.55,
            duration: 0.58,
            stagger: 0.04,
            ease: 'power2.inOut',
          },
          '<'
        )
        .to(veil, { autoAlpha: 0, duration: 0.68, ease: 'power2.out' }, '-=0.42');
    }
    // -----------------------------------------------------------------------
    // TRANSITION 3 -> 4: Sweeping champagne-violet vertical light veil
    // carries from Midnight Navy into Twilight Garden (~2.30s)
    // -----------------------------------------------------------------------
    else if (from === 3 && to === 4) {
      const starNodes = sparkles.querySelectorAll('[data-gem-sparkle]');
      gsap.set(veil, {
        background:
          'linear-gradient(180deg, #101A30 0%, #28213F 44%, #49365D 82%, #28213F 100%)',
        autoAlpha: 0,
      });
      gsap.set(sparkles, { autoAlpha: 1 });
      gsap.set(starNodes, { autoAlpha: 0.72, scale: 0.9 });
      gsap.set(lightSweep, {
        autoAlpha: 1,
        background:
          'linear-gradient(180deg, rgba(232,185,120,0) 0%, rgba(232,185,120,0.52) 45%, rgba(213,143,145,0.44) 64%, rgba(73,54,93,0) 100%)',
        yPercent: -120,
      });

      tl.to(veil, { autoAlpha: 0.96, duration: 0.52, ease: 'power2.inOut' })
        .to(
          lightSweep,
          { yPercent: 120, duration: 1.35, ease: 'power2.inOut' },
          '-=0.34'
        )
        .to(
          starNodes,
          { autoAlpha: 0, y: 24, scale: 0.5, duration: 0.55, stagger: 0.05, ease: 'power2.in' },
          '-=1.08'
        )
        .add(() => fireMidpoint(to), '-=0.58')
        .to(veil, { autoAlpha: 0, duration: 0.72, ease: 'power2.out' }, '-=0.22');
    }
    // -----------------------------------------------------------------------
    // TRANSITION 4 -> letter: Warm honey-amber light stream arcs across the
    // twilight horizon into the Golden Hour writing table (~2.35s)
    // -----------------------------------------------------------------------
    else if (from === 4 && to === 'letter') {
      gsap.set(veil, {
        background:
          'linear-gradient(160deg, #28213F 0%, #5A3A4E 42%, #8C5663 72%, #382A40 100%)',
        autoAlpha: 0,
      });
      gsap.set(goldenArc, {
        autoAlpha: 0,
        background:
          'radial-gradient(ellipse at 50% 50%, rgba(245,223,192,0.86) 0%, rgba(214,164,94,0.62) 34%, rgba(233,165,142,0.28) 58%, rgba(56,42,64,0) 78%)',
        xPercent: -48,
        yPercent: 28,
        scale: 0.35,
        rotate: -14,
      });

      tl.to(veil, { autoAlpha: 0.94, duration: 0.54, ease: 'power2.inOut' })
        .to(
          goldenArc,
          {
            autoAlpha: 1,
            xPercent: 4,
            yPercent: -6,
            scale: 1.65,
            rotate: 6,
            duration: 0.92,
            ease: 'power2.inOut',
          },
          '-=0.42'
        )
        .add(() => fireMidpoint(to))
        .to(
          goldenArc,
          {
            autoAlpha: 0,
            xPercent: 42,
            yPercent: -24,
            scale: 2.35,
            duration: 0.86,
            ease: 'power2.out',
          },
          '+=0.08'
        )
        .to(veil, { autoAlpha: 0, duration: 0.78, ease: 'power2.out' }, '-=0.62');
    }
    // -----------------------------------------------------------------------
    // TRANSITION letter -> 5: Warm golden glow expands outward, then velvet
    // burgundy theatre curtains sweep shut & part to unveil the cake (~2.65s)
    // -----------------------------------------------------------------------
    else if (from === 'letter' && to === 5) {
      gsap.set(veil, { backgroundColor: '#171419', autoAlpha: 0 });
      gsap.set(goldenArc, {
        autoAlpha: 0,
        background:
          'radial-gradient(circle, rgba(245,223,192,0.96) 0%, rgba(225,190,121,0.72) 38%, rgba(84,35,52,0.25) 68%, rgba(23,20,25,0) 100%)',
        scale: 0.14,
        xPercent: 0,
        yPercent: 0,
      });
      gsap.set([leftCurtain, rightCurtain], {
        autoAlpha: 0,
        xPercent: 0,
        background:
          'repeating-linear-gradient(90deg, #542334 0px, #411826 26px, #60293C 52px, #3E1624 78px)',
      });

      tl.to(goldenArc, { autoAlpha: 1, scale: 2.9, duration: 0.62, ease: 'power2.inOut' })
        .to([leftCurtain, rightCurtain], { autoAlpha: 1, duration: 0.46, ease: 'power2.inOut' }, '-=0.22')
        .to(goldenArc, { autoAlpha: 0, duration: 0.36, ease: 'power2.out' }, '-=0.18')
        .add(() => fireMidpoint(to))
        .to(
          leftCurtain,
          { xPercent: -104, duration: 1.05, ease: 'power3.inOut' },
          '+=0.18'
        )
        .to(
          rightCurtain,
          { xPercent: 104, duration: 1.05, ease: 'power3.inOut' },
          '<'
        );
    }
    // -----------------------------------------------------------------------
    // On-demand Story Index jump fallback — crisp atmospheric dissolve (~1.0s)
    // -----------------------------------------------------------------------
    else {
      gsap.set(veil, { backgroundColor: targetTheme.dominantBg, autoAlpha: 0 });
      tl.to(veil, { autoAlpha: 0.96, duration: 0.4, ease: 'power2.inOut' })
        .add(() => fireMidpoint(to))
        .to(veil, { autoAlpha: 0, duration: 0.56, ease: 'power2.out' }, '+=0.08');
    }

    return () => {
      tl.kill();
      timelineRef.current = null;
    };
  }, [transition, reducedMotion]);

  return (
    <div
      ref={containerRef}
      data-testid="chapter-transition-overlay"
      className="pointer-events-none fixed inset-0 z-50 select-none overflow-hidden opacity-0"
      aria-hidden={!transition}
    >
      {/* Atmospheric background veil */}
      <div ref={veilRef} className="absolute inset-0 opacity-0" />

      {/* Velvet theatre curtains / darkroom archival shutters */}
      <div
        ref={leftCurtainRef}
        className="absolute inset-y-0 left-0 w-1/2 border-r border-[#E1BE79]/24 opacity-0 shadow-[inset_-24px_0_48px_rgba(0,0,0,0.55)]"
      />
      <div
        ref={rightCurtainRef}
        className="absolute inset-y-0 right-0 w-1/2 border-l border-[#E1BE79]/24 opacity-0 shadow-[inset_24px_0_48px_rgba(0,0,0,0.55)]"
      />

      {/* Transition 1 -> 2: Archival Case File Leaf + Photographic Silhouettes */}
      <div
        ref={caseLeafRef}
        className="absolute inset-0 opacity-0"
        style={{
          background:
            'linear-gradient(108deg, #3A2524 0%, #2A1D1E 48%, #20232B 100%)',
          boxShadow: 'inset 3px 0 0 rgba(194, 154, 101, 0.35)',
        }}
      />
      <div
        ref={photoFanRef}
        className="absolute inset-0 flex items-center justify-center opacity-0"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            data-fan-card
            className="absolute h-44 w-36 rounded-[3px] border border-[#E8DCC7]/26 bg-[#EAE0D0]/14 shadow-2xl sm:h-56 sm:w-44"
          >
            <div className="mx-3 mt-3 h-[72%] bg-[#20232B]/75" />
          </div>
        ))}
      </div>

      {/* Transitions 2 -> 3 & 3 -> 4: Independent Vertical-Oval Specular Diamond Glints */}
      <div ref={sparklesRef} className="absolute inset-0 opacity-0">
        {OVAL_SPARKLE_POINTS.map((pt, i) => (
          <div
            key={i}
            data-gem-sparkle
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: pt.x, top: pt.y }}
          >
            <span
              className="block rounded-full"
              style={{
                width: pt.size,
                height: pt.size,
                background:
                  'radial-gradient(circle, #FFFFFF 0%, #F4E6C8 35%, rgba(215,190,136,0) 74%)',
                boxShadow: '0 0 22px rgba(244, 230, 200, 0.72)',
              }}
            />
          </div>
        ))}
      </div>

      {/* Transition 3 -> 4: Vertical Champagne-Violet Light Sweep */}
      <div ref={lightSweepRef} className="absolute inset-x-0 top-0 h-[85vh] opacity-0" />

      {/* Transitions 4 -> letter & letter -> 5: Warm Golden Hour Light Arc / Burst */}
      <div
        ref={goldenArcRef}
        className="absolute left-1/2 top-1/2 h-[82vmax] w-[82vmax] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0"
      />

      {/* Subtle Skip affordance for accessibility without interrupting the visual story */}
      {transition && !reducedMotion && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleSkip}
          className="pointer-events-auto fixed bottom-6 right-6 z-50 rounded-md border border-white/15 bg-black/35 px-3 py-1.5 font-sans text-[10px] font-medium uppercase tracking-[0.2em] text-white/70 transition-colors hover:border-white/35 hover:text-white cursor-pointer"
        >
          Skip
        </button>
      )}
    </div>
  );
}
