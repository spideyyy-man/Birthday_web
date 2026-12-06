import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearSavedContent,
  DEFAULT_BIRTHDAY_CONTENT,
  loadSavedContent,
  saveContent,
  type BirthdayContentConfig,
} from './config/birthdayContent';
import type { ChapterId, SceneId } from './config/themeTokens';
import {
  areAllWishesExplored,
  createInitialProgress,
  discoverConstellationStar,
  extinguishCandle,
  extinguishNextLitCandle,
  markChapterCompleted,
  openWishGift,
  parseInitialRoute,
  recordEvidenceInspection,
  sceneToNavChapter,
  type ExperienceProgress,
} from './core/experienceState';
import {
  clampCandleCount,
  parseGiftFromLocation,
} from './core/personalizationCodec';
import { audioManager } from './core/audioManager';
import type { SceneInteractionState } from './three/chapterBuilders';
import { SceneViewport, type SceneHitPayload } from './three/SceneViewport';
import { NavigationBar } from './components/NavigationBar';
import { ChapterTransition, type TransitionRequest } from './components/ChapterTransition';
import { PersonalizeDrawer } from './components/PersonalizeDrawer';
import {
  Chapter1Investigation,
  type Chapter1TypewriterSync,
} from './components/chapters/Chapter1Investigation';
import { Chapter2Evidence } from './components/chapters/Chapter2Evidence';
import { Chapter3Study } from './components/chapters/Chapter3Study';
import { Chapter4Wishes } from './components/chapters/Chapter4Wishes';
import { Chapter5Letter } from './components/chapters/Chapter5Letter';
import { Chapter5Finale } from './components/chapters/Chapter5Finale';

export default function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseInitialRoute(window.location.search)
        : {
            chapter: 1 as ChapterId,
            scene: 1 as SceneId,
            autostart: false,
            skipAnimations: false,
          },
    []
  );

  const initialGift = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseGiftFromLocation(window.location.search, window.location.hash)
        : { content: null, recipientMode: false },
    []
  );

  const [content, setContent] = useState<BirthdayContentConfig>(
    () => initialGift.content ?? loadSavedContent()
  );
  const [recipientPreview, setRecipientPreview] = useState<boolean>(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const isRecipientMode = initialGift.recipientMode || recipientPreview;

  const [progress, setProgress] = useState<ExperienceProgress>(() =>
    createInitialProgress(
      clampCandleCount(content.chapter5.candleCount),
      initialRoute.chapter,
      initialRoute.scene
    )
  );

  // Shared 60Hz mutable scroll progress ref feeding Three.js chapters without React rerenders
  const chapterScrollRef = useRef<number>(
    initialRoute.scene === 'letter' && initialRoute.skipAnimations ? 0.94 : 0
  );

  // Scene-specific interactive states
  const [ch1Sync, setCh1Sync] = useState<Chapter1TypewriterSync>(() => {
    const sentences = content.chapter1.sentences;
    const lastIdx = Math.max(0, sentences.length - 1);
    const lastSentence = (sentences[lastIdx] ?? content.chapter1.supportingText)
      .replaceAll('[Recipient Name]', content.recipientName)
      .replaceAll('[Your Name]', content.senderName)
      .replaceAll('[Birthday Date]', content.birthdayDate);
    if (initialRoute.skipAnimations) {
      return {
        sentenceIndex: lastIdx,
        totalSentences: sentences.length,
        visibleText: lastSentence,
        textOpacity: 1,
        keyPulse: 0,
        isTyping: false,
        stampState: 'stamped',
      };
    }
    return {
      sentenceIndex: 0,
      totalSentences: sentences.length,
      visibleText: '',
      textOpacity: 1,
      keyPulse: 0,
      isTyping: false,
      stampState: 'hidden',
    };
  });
  const [ch1TransitionZoom, setCh1TransitionZoom] = useState<boolean>(false);

  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(
    () => content.chapter2.items[0]?.id ?? null
  );
  const [selectedStarId, setSelectedStarId] = useState<string | null>(
    () => content.chapter3.stars[0]?.id ?? null
  );
  const [hoveredGiftId, setHoveredGiftId] = useState<string | null>(null);

  const [letterStage, setLetterStage] = useState<'sealed' | 'opening' | 'reading'>(() =>
    initialRoute.skipAnimations ? 'reading' : 'sealed'
  );
  const [letterTypingProgress, setLetterTypingProgress] = useState<number>(() =>
    initialRoute.skipAnimations ? 1 : 0
  );
  const [letterExitFolding, setLetterExitFolding] = useState<boolean>(false);

  const [finaleDiscoveryStage, setFinaleDiscoveryStage] = useState<
    'intro' | 'ready' | 'celebrating'
  >('intro');

  // Intentional button-based chapter transition request
  const [transition, setTransition] = useState<TransitionRequest | null>(null);
  const transitionIdRef = useRef<number>(1);
  const isTransitioningRef = useRef<boolean>(false);

  // Global audio & accessibility preferences
  const [isMuted, setIsMuted] = useState<boolean>(() => audioManager.isMuted());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [skipAnimations, setSkipAnimations] = useState<boolean>(initialRoute.skipAnimations);
  const [fallback2D, setFallback2D] = useState<boolean>(false);
  const [scene1Ready, setScene1Ready] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // Subscribe to audio mute state
  useEffect(() => {
    return audioManager.subscribe((muted) => {
      setIsMuted(muted);
    });
  }, []);

  // Trigger celebratory birthday music once when all candles are extinguished (if sound enabled)
  const prevCelebrationRef = useRef(false);
  useEffect(() => {
    if (progress.celebrationTriggered && !prevCelebrationRef.current) {
      prevCelebrationRef.current = true;
      const delay = reducedMotion ? 100 : 580;
      const id = window.setTimeout(() => {
        if (!audioManager.isMuted()) {
          audioManager.playBirthdayMusic();
        }
      }, delay);
      return () => window.clearTimeout(id);
    } else if (!progress.celebrationTriggered) {
      prevCelebrationRef.current = false;
    }
  }, [progress.celebrationTriggered, reducedMotion]);

  // Intentional button-based scene transition (never auto-advances on scroll bottom; locked against duplicates)
  const requestSceneTransition = useCallback(
    (targetScene: SceneId) => {
      if (isTransitioningRef.current) return;
      if (progress.activeScene === targetScene) return;

      isTransitioningRef.current = true;
      setProgress((prev) => {
        if (prev.activeScene === targetScene) return prev;
        return markChapterCompleted(prev, sceneToNavChapter(prev.activeScene));
      });

      transitionIdRef.current += 1;
      setTransition({
        from: progress.activeScene,
        to: targetScene,
        id: transitionIdRef.current,
      });
    },
    [progress.activeScene]
  );

  const handleTransitionMidpoint = useCallback(
    (targetScene: SceneId) => {
      if (targetScene !== 5) {
        audioManager.stopBirthdayMusic();
      }
      chapterScrollRef.current = targetScene === 'letter' && skipAnimations ? 0.94 : 0;
      setCh1TransitionZoom(false);
      setHoveredGiftId(null);
      setLetterExitFolding(false);

      if (targetScene === 1) {
        setScene1Ready(false);
      }
      if (targetScene === 'letter') {
        setLetterStage(skipAnimations ? 'reading' : 'sealed');
        setLetterTypingProgress(skipAnimations ? 1 : 0);
      }
      if (targetScene === 5) {
        setFinaleDiscoveryStage(() =>
          progress.celebrationTriggered ? 'celebrating' : 'intro'
        );
      }

      setProgress((prev) => ({
        ...prev,
        activeScene: targetScene,
        activeChapter: sceneToNavChapter(targetScene),
      }));

      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [progress.celebrationTriggered, skipAnimations]
  );

  const handleTransitionComplete = useCallback(() => {
    isTransitioningRef.current = false;
    setTransition(null);
  }, []);

  const handleSelectNavChapter = useCallback(
    (chapter: ChapterId) => {
      requestSceneTransition(chapter);
    },
    [requestSceneTransition]
  );

  const handleRecordEvidence = useCallback((id: string) => {
    setSelectedEvidenceId(id);
    setProgress((prev) => recordEvidenceInspection(prev, id));
  }, []);

  const handleDiscoverStar = useCallback((starId: string) => {
    setSelectedStarId(starId);
    setProgress((prev) => discoverConstellationStar(prev, starId));
  }, []);

  const handleRecordOpenedWish = useCallback((wishId: string) => {
    setProgress((prev) => openWishGift(prev, wishId));
  }, []);

  const handleLetterOpened = useCallback(() => {
    setProgress((prev) =>
      prev.sealedLetterOpened ? prev : { ...prev, sealedLetterOpened: true }
    );
  }, []);

  const handleExtinguishCandle = useCallback((index: number) => {
    if (typeof window !== 'undefined') {
      window.getSelection()?.removeAllRanges();
    }
    audioManager.playCandleExtinguish();
    setProgress((prev) => extinguishCandle(prev, index));
  }, []);

  const handleExtinguishNext = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.getSelection()?.removeAllRanges();
    }
    setProgress((prev) => {
      const { nextState, extinguishedIndex } = extinguishNextLitCandle(prev);
      if (extinguishedIndex >= 0) {
        audioManager.playCandleExtinguish();
      }
      return nextState;
    });
  }, []);

  const handleReplayCelebration = useCallback(() => {
    audioManager.stopBirthdayMusic();
    setFinaleDiscoveryStage('intro');
    setProgress((prev) => ({
      ...prev,
      extinguishedCandles: Array.from(
        { length: content.chapter5.candleCount },
        () => false
      ),
      celebrationTriggered: false,
    }));
  }, [content.chapter5.candleCount]);

  const handleReturnBeginning = useCallback(() => {
    audioManager.stopBirthdayMusic();
    chapterScrollRef.current = 0;
    setFinaleDiscoveryStage('intro');
    setLetterStage('sealed');
    setLetterTypingProgress(0);
    setLetterExitFolding(false);
    setSelectedEvidenceId(content.chapter2.items[0]?.id ?? null);
    setSelectedStarId(content.chapter3.stars[0]?.id ?? null);
    setProgress(createInitialProgress(content.chapter5.candleCount, 1, 1));
    requestSceneTransition(1);
  }, [
    content.chapter2.items,
    content.chapter3.stars,
    content.chapter5.candleCount,
    requestSceneTransition,
  ]);

  // Meaningful 3D raycast click interactions (Case File in Ch 1, candles in Finale, tactile audio chimes)
  const handleSceneHit = useCallback(
    (hit: SceneHitPayload) => {
      switch (hit.kind) {
        case 'casefile':
          if (ch1Sync.stampState === 'stamped' && !isTransitioningRef.current) {
            audioManager.playSubtleClick();
            setCh1TransitionZoom(true);
            window.setTimeout(() => requestSceneTransition(2), 320);
          }
          break;
        case 'evidence':
          handleRecordEvidence(hit.id);
          break;
        case 'star': {
          const idx = content.chapter3.stars.findIndex((s) => s.id === hit.id);
          audioManager.playStarChime(Math.max(0, idx));
          handleDiscoverStar(hit.id);
          break;
        }
        case 'wish':
          audioManager.playGiftOpen();
          handleRecordOpenedWish(hit.id);
          break;
        case 'candle':
          if (typeof hit.index === 'number') {
            if (finaleDiscoveryStage === 'intro') {
              setFinaleDiscoveryStage('ready');
            }
            handleExtinguishCandle(hit.index);
          }
          break;
        default:
          break;
      }
    },
    [
      ch1Sync.stampState,
      content.chapter3.stars,
      finaleDiscoveryStage,
      handleRecordEvidence,
      handleDiscoverStar,
      handleRecordOpenedWish,
      handleExtinguishCandle,
      requestSceneTransition,
    ]
  );

  // Subtle hover feedback on Chapter 4 3D gifts
  const handleSceneHover = useCallback((hit: SceneHitPayload | null) => {
    if (hit && hit.kind === 'wish') {
      setHoveredGiftId(hit.id);
    } else {
      setHoveredGiftId(null);
    }
  }, []);

  const handleUpdateContent = useCallback((next: BirthdayContentConfig) => {
    const nextCandles = clampCandleCount(next.chapter5.candleCount);
    const normalized: BirthdayContentConfig =
      nextCandles === next.chapter5.candleCount
        ? next
        : { ...next, chapter5: { ...next.chapter5, candleCount: nextCandles } };

    setContent(normalized);
    setProgress((prev) => {
      if (prev.extinguishedCandles.length === nextCandles) return prev;
      return {
        ...prev,
        extinguishedCandles: Array.from(
          { length: nextCandles },
          (_, idx) => prev.extinguishedCandles[idx] ?? false
        ),
        celebrationTriggered: false,
      };
    });

    const saved = saveContent(normalized);
    setStorageWarning(
      saved
        ? null
        : 'Browser storage is full — try resetting a large photo or exporting a .json gift file.'
    );
  }, []);

  const handleResetContent = useCallback(() => {
    clearSavedContent();
    setStorageWarning(null);
    setContent(DEFAULT_BIRTHDAY_CONTENT);
    setProgress((prev) => ({
      ...prev,
      extinguishedCandles: Array.from(
        { length: DEFAULT_BIRTHDAY_CONTENT.chapter5.candleCount },
        () => false
      ),
      celebrationTriggered: false,
    }));
  }, []);

  const allWishesExplored = areAllWishesExplored(
    progress.openedWishIds,
    content.chapter4.wishes.length
  );

  const sceneInteractionState = useMemo<SceneInteractionState>(
    () => ({
      reducedMotion,
      ch1SentenceIndex: ch1Sync.sentenceIndex,
      ch1TotalSentences: ch1Sync.totalSentences,
      ch1VisibleText: ch1Sync.visibleText,
      ch1TextOpacity: ch1Sync.textOpacity,
      ch1KeyPulse: ch1Sync.keyPulse,
      ch1IsTyping: ch1Sync.isTyping,
      ch1StampState: ch1Sync.stampState,
      ch1TransitionZoom,
      selectedEvidenceId,
      selectedStarId,
      discoveredStarIds: progress.discoveredStarIds,
      starConnectionOrder: progress.starConnectionOrder,
      activeGiftId: null,
      giftPhase: 'idle',
      hoveredGiftId,
      openedWishIds: progress.openedWishIds,
      allWishesExplored,
      letterStage,
      letterTypingProgress,
      letterExitFolding,
      finaleDiscoveryStage,
      extinguishedCandles: progress.extinguishedCandles,
      celebrationTriggered: progress.celebrationTriggered,
    }),
    [
      reducedMotion,
      ch1Sync,
      ch1TransitionZoom,
      selectedEvidenceId,
      selectedStarId,
      progress.discoveredStarIds,
      progress.starConnectionOrder,
      hoveredGiftId,
      progress.openedWishIds,
      allWishesExplored,
      letterStage,
      letterTypingProgress,
      letterExitFolding,
      finaleDiscoveryStage,
      progress.extinguishedCandles,
      progress.celebrationTriggered,
    ]
  );

  return (
    <div
      className={`relative min-h-screen w-full overflow-x-clip ${
        reducedMotion ? 'reduced-motion' : ''
      }`}
      data-active-scene={String(progress.activeScene)}
      data-active-chapter={progress.activeChapter}
      data-celebration={progress.celebrationTriggered ? 'true' : 'false'}
    >
      {/* Persistent WebGL 3D Scene Engine rendering the active independent environment */}
      <SceneViewport
        sceneId={progress.activeScene}
        content={content}
        interactionState={sceneInteractionState}
        scrollProgressRef={chapterScrollRef}
        forceFallback2D={fallback2D}
        onSceneHit={handleSceneHit}
        onSceneHover={handleSceneHover}
        onSceneReady={(readyScene) => {
          if (readyScene === 1) setScene1Ready(true);
        }}
      />

      {/* Whisper-minimal floating corner controls (no persistent navbar) */}
      <NavigationBar
        activeScene={progress.activeScene}
        completedChapters={progress.completedChapters}
        websiteTitle={content.websiteTitle}
        isMuted={isMuted}
        hidePersonalize={isRecipientMode}
        onSelectChapter={handleSelectNavChapter}
        onSelectScene={requestSceneTransition}
        onToggleMute={() => audioManager.toggleMute()}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Discreet exit pill ONLY when the creator manually toggled Recipient Preview */}
      {recipientPreview && !initialGift.recipientMode && (
        <button
          type="button"
          data-testid="exit-recipient-preview-btn"
          onClick={() => {
            setRecipientPreview(false);
            setSettingsOpen(true);
          }}
          className="fixed bottom-4 left-4 z-40 rounded-full border border-[#E8DCC7]/28 bg-[#181316]/90 px-3.5 py-1.5 font-sans text-[11px] font-medium text-[#E8DCC7] shadow-lg transition-colors hover:border-[#C29A65] hover:text-[#C29A65] cursor-pointer"
        >
          Exit Recipient Preview
        </button>
      )}

      {/* Active Chapter Stage — scroll drives story within chapters; clicks navigate between chapters */}
      <main className="relative z-10 min-h-screen w-full">
        {progress.activeScene === 1 && (
          <Chapter1Investigation
            content={content}
            sceneReady={scene1Ready || fallback2D}
            skipAnimations={skipAnimations}
            reducedMotion={reducedMotion}
            onSyncTypewriter={setCh1Sync}
            onTransitionZoom={setCh1TransitionZoom}
            onNextChapter={() => requestSceneTransition(2)}
          />
        )}

        {progress.activeScene === 2 && (
          <Chapter2Evidence
            content={content}
            scrollProgressRef={chapterScrollRef}
            skipAnimations={skipAnimations}
            reducedMotion={reducedMotion}
            onRecordEvidence={handleRecordEvidence}
            onNextChapter={() => requestSceneTransition(3)}
          />
        )}

        {progress.activeScene === 3 && (
          <Chapter3Study
            content={content}
            scrollProgressRef={chapterScrollRef}
            skipAnimations={skipAnimations}
            reducedMotion={reducedMotion}
            onDiscoverStar={handleDiscoverStar}
            onNextChapter={() => requestSceneTransition(4)}
          />
        )}

        {progress.activeScene === 4 && (
          <Chapter4Wishes
            content={content}
            scrollProgressRef={chapterScrollRef}
            skipAnimations={skipAnimations}
            reducedMotion={reducedMotion}
            onRecordOpenedWish={handleRecordOpenedWish}
            onOpenLetterScene={() => requestSceneTransition('letter')}
          />
        )}

        {progress.activeScene === 'letter' && (
          <Chapter5Letter
            content={content}
            scrollProgressRef={chapterScrollRef}
            skipAnimations={skipAnimations}
            reducedMotion={reducedMotion}
            onStageChange={setLetterStage}
            onTypingProgress={setLetterTypingProgress}
            onStartExitFold={setLetterExitFolding}
            onLetterOpened={handleLetterOpened}
            onEnterFinale={() => requestSceneTransition(5)}
          />
        )}

        {progress.activeScene === 5 && (
          <Chapter5Finale
            content={content}
            discoveryStage={finaleDiscoveryStage}
            extinguishedCandles={progress.extinguishedCandles}
            celebrationTriggered={progress.celebrationTriggered}
            isMuted={isMuted}
            skipAnimations={skipAnimations}
            reducedMotion={reducedMotion}
            onDiscoveryStageChange={setFinaleDiscoveryStage}
            onExtinguishNextCandle={handleExtinguishNext}
            onReplayCelebration={handleReplayCelebration}
            onReturnBeginning={handleReturnBeginning}
            onToggleMute={() => audioManager.toggleMute()}
          />
        )}
      </main>

      {/* Smooth Cinematic Chapter Transition Overlay */}
      <ChapterTransition
        transition={transition}
        reducedMotion={reducedMotion}
        onMidpoint={handleTransitionMidpoint}
        onComplete={handleTransitionComplete}
      />

      {/* Preserved Live Personalization & Accessibility Drawer */}
      <PersonalizeDrawer
        open={settingsOpen && !isRecipientMode}
        activeScene={progress.activeScene}
        content={content}
        storageWarning={storageWarning}
        reducedMotion={reducedMotion}
        skipAnimations={skipAnimations}
        fallback2D={fallback2D}
        onClose={() => setSettingsOpen(false)}
        onUpdateContent={handleUpdateContent}
        onResetContent={handleResetContent}
        onPreviewScene={requestSceneTransition}
        onEnterRecipientPreview={() => {
          setSettingsOpen(false);
          setRecipientPreview(true);
        }}
        onToggleReducedMotion={setReducedMotion}
        onToggleSkipAnimations={setSkipAnimations}
        onToggleFallback2D={setFallback2D}
      />
    </div>
  );
}
