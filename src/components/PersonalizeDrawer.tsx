import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  FileUp,
  Flame,
  RotateCcw,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_BIRTHDAY_CONTENT,
  type BirthdayContentConfig,
} from '../config/birthdayContent';
import type { SceneId } from '../config/themeTokens';
import {
  compressImageFile,
  estimateContentBytes,
  parseImportedJsonConfig,
} from '../core/personalizationCodec';
import { SendGiftPanel } from './SendGiftPanel';

interface PersonalizeDrawerProps {
  open: boolean;
  activeScene: SceneId;
  content: BirthdayContentConfig;
  storageWarning?: string | null;
  reducedMotion: boolean;
  skipAnimations: boolean;
  fallback2D: boolean;
  onClose: () => void;
  onUpdateContent: (next: BirthdayContentConfig) => void;
  onResetContent: () => void;
  onPreviewScene: (scene: SceneId) => void;
  onEnterRecipientPreview: () => void;
  onToggleReducedMotion: (next: boolean) => void;
  onToggleSkipAnimations: (next: boolean) => void;
  onToggleFallback2D: (next: boolean) => void;
}

type EditorTab =
  | 'quick'
  | 'basics'
  | 'evidence'
  | 'stars'
  | 'wishes'
  | 'finale'
  | 'share'
  | 'preferences';

const INPUT_CLASS =
  'mt-1.5 w-full rounded-lg border border-[#E8DCC7]/18 bg-[#161112] px-3.5 py-2.5 text-sm text-[#E8DCC7] placeholder:text-[#8E7F75] transition-colors focus:border-[#C29A65] focus:outline-none';

const SMALL_INPUT_CLASS =
  'mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#E8DCC7] placeholder:text-[#8E7F75] transition-colors focus:border-[#C29A65] focus:outline-none';

const CANDLE_OPTIONS = [3, 4, 5, 6, 7] as const;

const TAB_SCENE_MAP: Partial<Record<EditorTab, { scene: SceneId; label: string }>> = {
  basics: { scene: 1, label: 'Investigation' },
  evidence: { scene: 2, label: 'Evidence Archive' },
  stars: { scene: 3, label: 'Character Study' },
  wishes: { scene: 4, label: 'Wishes Garden' },
  finale: { scene: 5, label: 'Birthday Finale' },
};

export function PersonalizeDrawer({
  open,
  activeScene,
  content,
  storageWarning,
  reducedMotion,
  skipAnimations,
  fallback2D,
  onClose,
  onUpdateContent,
  onResetContent,
  onPreviewScene,
  onEnterRecipientPreview,
  onToggleReducedMotion,
  onToggleSkipAnimations,
  onToggleFallback2D,
}: PersonalizeDrawerProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('quick');
  const [copiedJson, setCopiedJson] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadMetaById, setUploadMetaById] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const panelRef = useRef<HTMLDivElement | null>(null);

  // Close cleanly on Escape key & reset confirmation state when drawer closes
  useEffect(() => {
    if (!open) {
      setConfirmingReset(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const storageKb = useMemo(() => {
    return Math.max(1, Math.round(estimateContentBytes(content) / 1024));
  }, [content]);

  if (!open) return null;

  const handlePhotoUpload = async (itemId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploadingId(itemId);
    try {
      const { dataUrl, width, height, approxKb } = await compressImageFile(file, 1200, 0.82);
      const nextItems = content.chapter2.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              imageUrl: dataUrl,
              imagePlaceholderNote: 'Custom uploaded photograph',
              photoAttribution: undefined,
            }
          : item
      );
      onUpdateContent({
        ...content,
        chapter2: { ...content.chapter2, items: nextItems },
      });
      setUploadMetaById((prev) => ({
        ...prev,
        [itemId]: `${width}×${height} · ${approxKb} KB`,
      }));
    } catch {
      setUploadError('Could not process that image. Please choose a JPEG, PNG, or WebP photo.');
    } finally {
      setUploadingId(null);
    }
  };

  const handleResetPhoto = (itemId: string) => {
    const defaultItem = DEFAULT_BIRTHDAY_CONTENT.chapter2.items.find((it) => it.id === itemId);
    if (!defaultItem) return;
    const nextItems = content.chapter2.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            imageUrl: defaultItem.imageUrl,
            imagePlaceholderNote: defaultItem.imagePlaceholderNote,
            photoAttribution: defaultItem.photoAttribution,
          }
        : item
    );
    onUpdateContent({
      ...content,
      chapter2: { ...content.chapter2, items: nextItems },
    });
    setUploadMetaById((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(content, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Ignore clipboard rejection in restricted sandboxes
    }
  };

  const handleDownloadJsonFile = () => {
    const safeName = (content.recipientName || 'birthday')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([JSON.stringify(content, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeName || 'birthday'}-gift-config.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const result = parseImportedJsonConfig(reader.result);
      if (result.ok) {
        onUpdateContent(result.content);
        setImportText('');
        setImportFeedback({
          kind: 'success',
          text: `Loaded gift configuration for ${result.content.recipientName || 'recipient'}.`,
        });
      } else {
        setImportFeedback({ kind: 'error', text: result.error });
      }
    };
    reader.readAsText(file);
  };

  const handleImportPastedJson = () => {
    const result = parseImportedJsonConfig(importText);
    if (result.ok) {
      onUpdateContent(result.content);
      setImportText('');
      setImportFeedback({
        kind: 'success',
        text: `Imported gift configuration for ${result.content.recipientName || 'recipient'}.`,
      });
    } else {
      setImportFeedback({ kind: 'error', text: result.error });
    }
  };

  const tabs: Array<{ id: EditorTab; label: string }> = [
    { id: 'quick', label: 'Quick' },
    { id: 'basics', label: 'Basics' },
    { id: 'evidence', label: 'Evidence' },
    { id: 'stars', label: 'Traits' },
    { id: 'wishes', label: 'Wishes' },
    { id: 'finale', label: 'Finale' },
    { id: 'share', label: 'Share' },
    { id: 'preferences', label: 'Options' },
  ];

  const tabSceneTarget = TAB_SCENE_MAP[activeTab];

  return (
    <div
      data-testid="personalize-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex justify-end bg-[#120D0E]/74"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalize-drawer-title"
    >
      <div
        ref={panelRef}
        className="flex h-full w-full max-w-xl flex-col border-l border-[#C29A65]/28 bg-[#211A1B] text-[#E8DCC7] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#E8DCC7]/12 px-5 py-4 sm:px-6 sm:py-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C29A65]">
              Editable Case Configuration
            </p>
            <h2 id="personalize-drawer-title" className="mt-0.5 font-display text-xl font-medium">
              Personalize & Share
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="personalize-recipient-preview-btn"
              onClick={onEnterRecipientPreview}
              title="Preview as recipient (hides Personalize button)"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E8DCC7]/18 px-3 text-[11px] font-medium text-[#D7C6B4] transition-colors hover:border-[#C29A65] hover:text-[#C29A65] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Preview Gift</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close personalization panel"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#B8A894] transition-colors hover:bg-white/8 hover:text-[#C29A65] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div
          className="flex items-center gap-1 overflow-x-auto border-b border-[#E8DCC7]/12 px-4 py-3 sm:px-6"
          role="tablist"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={`personalize-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setConfirmingReset(false);
              }}
              className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#C29A65] font-semibold text-[#211A1B]'
                  : 'text-[#B8A894] hover:bg-white/6 hover:text-[#E8DCC7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Contextual Scene Preview Bar + Storage Quota Warning */}
        {(tabSceneTarget || storageWarning) && (
          <div className="space-y-2 border-b border-[#E8DCC7]/10 bg-[#191314] px-5 py-2.5 sm:px-6">
            {tabSceneTarget && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#B8A894]">
                  {activeScene === tabSceneTarget.scene
                    ? `Live previewing ${tabSceneTarget.label}`
                    : `Editing ${tabSceneTarget.label}`}
                </span>
                <div className="flex items-center gap-2">
                  {activeTab === 'wishes' && activeScene !== 'letter' && (
                    <button
                      type="button"
                      data-testid="preview-scene-letter-btn"
                      onClick={() => onPreviewScene('letter')}
                      className="rounded-md border border-[#E8DCC7]/20 px-2.5 py-1 text-[11px] font-medium text-[#E8DCC7] transition-colors hover:border-[#C29A65] hover:text-[#C29A65] cursor-pointer"
                    >
                      Preview Letter
                    </button>
                  )}
                  {activeScene !== tabSceneTarget.scene && (
                    <button
                      type="button"
                      data-testid={`preview-scene-${tabSceneTarget.scene}-btn`}
                      onClick={() => onPreviewScene(tabSceneTarget.scene)}
                      className="rounded-md border border-[#C29A65]/45 bg-[#C29A65]/12 px-2.5 py-1 text-[11px] font-medium text-[#E6C084] transition-colors hover:border-[#C29A65] hover:bg-[#C29A65]/22 cursor-pointer"
                    >
                      Preview {tabSceneTarget.label}
                    </button>
                  )}
                </div>
              </div>
            )}

            {storageWarning && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-[#D47A6A]/40 bg-[#4A2220]/50 px-3 py-2 text-[11px] text-[#FADAD4]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F29C8E]" />
                <span>{storageWarning}</span>
              </div>
            )}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6 editorial-scroll">
          {activeTab === 'quick' && (
            <div className="space-y-5">
              <p className="text-xs leading-relaxed text-[#B8A894]">
                Just the essentials. Everything else already has a good default; fine-tune it in the
                other tabs if you like.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#C29A65]">Their name</span>
                  <input
                    type="text"
                    data-testid="quick-recipient-input"
                    value={content.recipientName}
                    onChange={(e) => onUpdateContent({ ...content, recipientName: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#C29A65]">Your name</span>
                  <input
                    type="text"
                    placeholder="Optional"
                    value={content.senderName}
                    onChange={(e) => onUpdateContent({ ...content, senderName: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">Opens on (optional)</span>
                <input
                  type="date"
                  data-testid="quick-opens-on-input"
                  value={content.opensOn ?? ''}
                  onChange={(e) => onUpdateContent({ ...content, opensOn: e.target.value || undefined })}
                  className={INPUT_CLASS}
                />
                <span className="mt-1 block text-[11px] text-[#8E7F75]">
                  Before this day they see a countdown. Leave it empty to let them open it right away.
                </span>
              </label>

              <fieldset className="space-y-3">
                <legend className="text-xs font-medium text-[#C29A65]">Photos and memories</legend>
                {uploadError && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-[#D47A6A]/40 bg-[#4A2220]/50 px-3 py-2 text-[11px] text-[#FADAD4]"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F29C8E]" aria-hidden="true" />
                    <span>{uploadError}</span>
                  </p>
                )}
                {content.chapter2.items.map((item, idx) => (
                  <div key={item.id} className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-[#E8DCC7]/20 bg-[#141012]">
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E8DCC7]/22 px-2.5 py-1 text-[11px] font-medium text-[#E8DCC7] transition-colors hover:border-[#C29A65] hover:text-[#C29A65] focus-within:border-[#C29A65]">
                        <Upload className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {uploadingId === item.id
                            ? 'Compressing…'
                            : item.imageUrl?.startsWith('data:')
                              ? `Change photo ${idx + 1}`
                              : `Choose photo ${idx + 1}`}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingId === item.id}
                          className="sr-only"
                          onChange={(e) => void handlePhotoUpload(item.id, e)}
                        />
                      </label>
                      <input
                        type="text"
                        aria-label={`One line about memory ${idx + 1}`}
                        placeholder="One line about this memory"
                        value={item.personalMessage}
                        onChange={(e) =>
                          onUpdateContent({
                            ...content,
                            chapter2: {
                              ...content.chapter2,
                              items: content.chapter2.items.map((it) =>
                                it.id === item.id ? { ...it, personalMessage: e.target.value } : it
                              ),
                            },
                          })
                        }
                        className={SMALL_INPUT_CLASS}
                      />
                    </div>
                  </div>
                ))}
              </fieldset>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">Your letter</span>
                <textarea
                  rows={6}
                  value={content.chapter4.letterBody}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter4: { ...content.chapter4, letterBody: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <SendGiftPanel content={content} />
            </div>
          )}

          {activeTab === 'basics' && (
            <>
              <p className="text-xs leading-relaxed text-[#B8A894]">
                Edit any detail below. Changes update live across all six 3D worlds and save
                automatically in your browser. Use <strong className="text-[#E8DCC7]">Send gift</strong>{' '}
                in the Quick tab when you&apos;re ready to send it.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#C29A65]">Recipient Name</span>
                  <input
                    type="text"
                    data-testid="personalize-recipient-input"
                    value={content.recipientName}
                    onChange={(e) =>
                      onUpdateContent({ ...content, recipientName: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#C29A65]">Your Name (Sender)</span>
                  <input
                    type="text"
                    placeholder="Optional"
                    value={content.senderName}
                    onChange={(e) =>
                      onUpdateContent({ ...content, senderName: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#C29A65]">Organization Name</span>
                  <input
                    type="text"
                    data-testid="personalize-org-input"
                    value={content.organisationName}
                    onChange={(e) =>
                      onUpdateContent({ ...content, organisationName: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#C29A65]">Birthday Date</span>
                  <input
                    type="text"
                    placeholder="Optional (e.g. October 14)"
                    value={content.birthdayDate}
                    onChange={(e) =>
                      onUpdateContent({ ...content, birthdayDate: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">
                  Investigation Heading
                </span>
                <input
                  type="text"
                  data-testid="personalize-ch1-headline-input"
                  value={content.chapter1.headline}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter1: { ...content.chapter1, headline: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <div className="space-y-3 border-t border-[#E8DCC7]/12 pt-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C29A65]">
                  Chapter I — Typewriter Sequence
                </p>
                {content.chapter1.sentences.map((sentence, idx) => (
                  <label key={idx} className="block">
                    <span className="text-[11px] font-medium text-[#B8A894]">
                      Sentence {idx + 1} (supports [Recipient Name])
                    </span>
                    <textarea
                      rows={2}
                      value={sentence}
                      onChange={(e) => {
                        const nextSentences = content.chapter1.sentences.map((s, sIdx) =>
                          sIdx === idx ? e.target.value : s
                        );
                        onUpdateContent({
                          ...content,
                          chapter1: { ...content.chapter1, sentences: nextSentences },
                        });
                      }}
                      className={INPUT_CLASS}
                    />
                  </label>
                ))}
              </div>
            </>
          )}

          {activeTab === 'evidence' && (
            <div className="space-y-6">
              {uploadError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#D47A6A]/40 bg-[#4A2220]/50 px-3.5 py-2.5 text-xs text-[#FADAD4]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F29C8E]" />
                  <span>{uploadError}</span>
                </div>
              )}

              {content.chapter2.items.map((item, idx) => {
                const defaultItem = DEFAULT_BIRTHDAY_CONTENT.chapter2.items[idx];
                const isCustomPhoto = item.imageUrl !== defaultItem?.imageUrl;
                const isUploadedData = Boolean(item.imageUrl?.startsWith('data:'));
                const isUploading = uploadingId === item.id;

                return (
                  <div key={item.id} className="border-b border-[#E8DCC7]/12 pb-5">
                    <div className="flex items-start gap-3.5">
                      {/* Live Photo Thumbnail Preview */}
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border border-[#E8DCC7]/20 bg-[#141012]">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            data-testid={`evidence-thumb-${item.id}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-[#8E7F75]">
                            No photo
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]">
                            Exhibit {String.fromCharCode(65 + idx)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E8DCC7]/22 px-2.5 py-1 text-[11px] font-medium text-[#E8DCC7] transition-colors hover:border-[#C29A65] hover:text-[#C29A65]">
                              <Upload className="h-3 w-3" aria-hidden="true" />
                              <span>{isUploading ? 'Compressing...' : 'Upload Photo'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isUploading}
                                className="sr-only"
                                onChange={(e) => void handlePhotoUpload(item.id, e)}
                              />
                            </label>
                            {isCustomPhoto && (
                              <button
                                type="button"
                                data-testid={`reset-photo-${item.id}`}
                                onClick={() => handleResetPhoto(item.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#E8DCC7]/16 px-2 py-1 text-[11px] text-[#B8A894] transition-colors hover:border-[#A34F46] hover:text-[#E8DCC7] cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                <span>Reset</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="mt-1 text-[11px] text-[#8E7F75]">
                          {isUploadedData
                            ? `Uploaded photo${uploadMetaById[item.id] ? ` (${uploadMetaById[item.id]})` : ' · auto-compressed'}`
                            : isCustomPhoto
                              ? 'Custom web photo URL'
                              : 'Default sample photo · upload auto-compresses to fit storage'}
                        </p>
                      </div>
                    </div>

                    <input
                      type="text"
                      aria-label={`Exhibit ${idx + 1} title`}
                      value={item.title}
                      onChange={(e) => {
                        const next = content.chapter2.items.map((it) =>
                          it.id === item.id ? { ...it, title: e.target.value } : it
                        );
                        onUpdateContent({
                          ...content,
                          chapter2: { ...content.chapter2, items: next },
                        });
                      }}
                      className={INPUT_CLASS}
                    />

                    <input
                      type="url"
                      aria-label={`Exhibit ${idx + 1} photo URL`}
                      placeholder="Paste public photo URL (works in shareable links)"
                      value={isUploadedData ? '' : (item.imageUrl ?? '')}
                      onChange={(e) => {
                        const next = content.chapter2.items.map((it) =>
                          it.id === item.id
                            ? { ...it, imageUrl: e.target.value, photoAttribution: undefined }
                            : it
                        );
                        onUpdateContent({
                          ...content,
                          chapter2: { ...content.chapter2, items: next },
                        });
                      }}
                      className="mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#C29A65] placeholder:text-[#8E7F75] focus:border-[#C29A65] focus:outline-none"
                    />

                    <textarea
                      rows={2}
                      aria-label={`Exhibit ${idx + 1} archival description`}
                      value={item.description}
                      onChange={(e) => {
                        const next = content.chapter2.items.map((it) =>
                          it.id === item.id ? { ...it, description: e.target.value } : it
                        );
                        onUpdateContent({
                          ...content,
                          chapter2: { ...content.chapter2, items: next },
                        });
                      }}
                      className={SMALL_INPUT_CLASS}
                    />

                    <textarea
                      rows={2}
                      aria-label={`Exhibit ${idx + 1} personal note`}
                      value={item.personalMessage}
                      onChange={(e) => {
                        const next = content.chapter2.items.map((it) =>
                          it.id === item.id ? { ...it, personalMessage: e.target.value } : it
                        );
                        onUpdateContent({
                          ...content,
                          chapter2: { ...content.chapter2, items: next },
                        });
                      }}
                      className="mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#B8A894] focus:border-[#C29A65] focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'stars' && (
            <div className="space-y-5">
              <label className="block border-b border-[#E8DCC7]/12 pb-4">
                <span className="text-xs font-medium text-[#C29A65]">
                  Character Study Tagline
                </span>
                <input
                  type="text"
                  data-testid="personalize-ch3-headline-input"
                  value={content.chapter3.headline}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter3: { ...content.chapter3, headline: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              {content.chapter3.stars.map((star, idx) => (
                <div key={star.id} className="border-b border-[#E8DCC7]/12 pb-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]">
                    Gemstone {idx + 1}
                  </span>
                  <input
                    type="text"
                    aria-label={`${star.code} trait name`}
                    value={star.traitName}
                    onChange={(e) => {
                      const next = content.chapter3.stars.map((s) =>
                        s.id === star.id ? { ...s, traitName: e.target.value } : s
                      );
                      onUpdateContent({
                        ...content,
                        chapter3: { ...content.chapter3, stars: next },
                      });
                    }}
                    className={INPUT_CLASS}
                  />
                  <textarea
                    rows={2}
                    aria-label={`${star.code} message`}
                    value={star.message}
                    onChange={(e) => {
                      const next = content.chapter3.stars.map((s) =>
                        s.id === star.id ? { ...s, message: e.target.value } : s
                      );
                      onUpdateContent({
                        ...content,
                        chapter3: { ...content.chapter3, stars: next },
                      });
                    }}
                    className={SMALL_INPUT_CLASS}
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'wishes' && (
            <div className="space-y-5">
              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">
                  Wishes Garden Heading
                </span>
                <input
                  type="text"
                  value={content.chapter4.headline}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter4: { ...content.chapter4, headline: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <div className="space-y-4 border-t border-[#E8DCC7]/12 pt-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C29A65]">
                  Heartfelt Letter
                </p>
                <label className="block">
                  <span className="text-xs font-medium text-[#B8A894]">
                    Salutation (supports [Recipient Name])
                  </span>
                  <input
                    type="text"
                    value={content.chapter4.letterSalutation}
                    onChange={(e) =>
                      onUpdateContent({
                        ...content,
                        chapter4: { ...content.chapter4, letterSalutation: e.target.value },
                      })
                    }
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#B8A894]">Letter Body</span>
                  <textarea
                    rows={6}
                    value={content.chapter4.letterBody}
                    onChange={(e) =>
                      onUpdateContent({
                        ...content,
                        chapter4: { ...content.chapter4, letterBody: e.target.value },
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#E8DCC7]/16 bg-[#161112] px-3.5 py-2.5 text-xs leading-relaxed text-[#E8DCC7] focus:border-[#C29A65] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#B8A894]">
                    Sign-Off (optional)
                  </span>
                  <input
                    type="text"
                    placeholder="Optional (e.g. Always rooting for you,)"
                    value={content.chapter4.letterSignOff}
                    onChange={(e) =>
                      onUpdateContent({
                        ...content,
                        chapter4: { ...content.chapter4, letterSignOff: e.target.value },
                      })
                    }
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              {content.chapter4.wishes.map((wish) => (
                <div key={wish.id} className="border-t border-[#E8DCC7]/12 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]">
                      Gift {wish.number}
                    </span>

                    {/* Live 3D Gift Box & Ribbon Color Pickers */}
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#B8A894] cursor-pointer">
                        <span>Box</span>
                        <input
                          type="color"
                          aria-label={`Gift ${wish.number} box color`}
                          data-testid={`wish-box-color-${wish.id}`}
                          value={wish.boxColor}
                          onChange={(e) => {
                            const next = content.chapter4.wishes.map((w) =>
                              w.id === wish.id ? { ...w, boxColor: e.target.value } : w
                            );
                            onUpdateContent({
                              ...content,
                              chapter4: { ...content.chapter4, wishes: next },
                            });
                          }}
                          className="h-6 w-7 cursor-pointer rounded border border-[#E8DCC7]/25 bg-transparent p-0.5"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#B8A894] cursor-pointer">
                        <span>Ribbon</span>
                        <input
                          type="color"
                          aria-label={`Gift ${wish.number} ribbon color`}
                          data-testid={`wish-ribbon-color-${wish.id}`}
                          value={wish.ribbonColor}
                          onChange={(e) => {
                            const next = content.chapter4.wishes.map((w) =>
                              w.id === wish.id ? { ...w, ribbonColor: e.target.value } : w
                            );
                            onUpdateContent({
                              ...content,
                              chapter4: { ...content.chapter4, wishes: next },
                            });
                          }}
                          className="h-6 w-7 cursor-pointer rounded border border-[#E8DCC7]/25 bg-transparent p-0.5"
                        />
                      </label>
                    </div>
                  </div>

                  <input
                    type="text"
                    aria-label={`Wish ${wish.number} title`}
                    value={wish.title}
                    onChange={(e) => {
                      const next = content.chapter4.wishes.map((w) =>
                        w.id === wish.id ? { ...w, title: e.target.value } : w
                      );
                      onUpdateContent({
                        ...content,
                        chapter4: { ...content.chapter4, wishes: next },
                      });
                    }}
                    className={INPUT_CLASS}
                  />
                  <textarea
                    rows={2}
                    aria-label={`Wish ${wish.number} text`}
                    value={wish.wishText}
                    onChange={(e) => {
                      const next = content.chapter4.wishes.map((w) =>
                        w.id === wish.id ? { ...w, wishText: e.target.value } : w
                      );
                      onUpdateContent({
                        ...content,
                        chapter4: { ...content.chapter4, wishes: next },
                      });
                    }}
                    className={SMALL_INPUT_CLASS}
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'finale' && (
            <div className="space-y-4">
              {/* Interactive 3D Birthday Candle Count Selector */}
              <div className="rounded-lg border border-[#E8DCC7]/14 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C29A65]">
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Birthday Candles on Cake</span>
                  </span>
                  <span className="text-xs text-[#B8A894]">
                    {content.chapter5.candleCount} flames
                  </span>
                </div>
                <div
                  className="mt-3 grid grid-cols-5 gap-2"
                  role="radiogroup"
                  aria-label="Number of birthday candles"
                >
                  {CANDLE_OPTIONS.map((count) => {
                    const active = content.chapter5.candleCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`candle-count-${count}`}
                        onClick={() =>
                          onUpdateContent({
                            ...content,
                            chapter5: { ...content.chapter5, candleCount: count },
                          })
                        }
                        className={`min-h-[38px] rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#C29A65] bg-[#C29A65] text-[#211A1B]'
                            : 'border-[#E8DCC7]/18 bg-[#161112] text-[#E8DCC7] hover:border-[#C29A65]/60'
                        }`}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">
                  Finale Arrival Prompt
                </span>
                <input
                  type="text"
                  value={content.chapter5.discoveryPrompt}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter5: { ...content.chapter5, discoveryPrompt: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">
                  Main Celebration Headline
                </span>
                <input
                  type="text"
                  value={content.chapter5.headline}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter5: { ...content.chapter5, headline: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">
                  Supporting Celebration Message
                </span>
                <textarea
                  rows={4}
                  value={content.chapter5.finalMessage}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter5: { ...content.chapter5, finalMessage: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">Closing Line</span>
                <input
                  type="text"
                  value={content.chapter5.closingText}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter5: { ...content.chapter5, closingText: e.target.value },
                    })
                  }
                  className={INPUT_CLASS}
                />
              </label>
            </div>
          )}

          {activeTab === 'share' && (
            <div className="space-y-5">
              <SendGiftPanel content={content} />

              {/* Export & Import Gift File (.json) */}
              <div className="space-y-3 rounded-lg border border-[#E8DCC7]/14 bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]">
                    Backup, Export & Import (.json)
                  </span>
                  <span className="text-[11px] text-[#8E7F75]">~{storageKb} KB saved</span>
                </div>
                <p className="text-xs leading-relaxed text-[#B8A894]">
                  Download a complete gift file (including compressed uploaded photos) or import a
                  saved file on another device.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="download-gift-json-btn"
                    onClick={handleDownloadJsonFile}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#E8DCC7]/22 px-3 py-1.5 text-xs font-medium text-[#E8DCC7] transition-colors hover:border-[#C29A65] hover:text-[#C29A65] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download .json</span>
                  </button>

                  <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-[#E8DCC7]/22 px-3 py-1.5 text-xs font-medium text-[#E8DCC7] transition-colors hover:border-[#C29A65] hover:text-[#C29A65]">
                    <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Import .json File</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="sr-only"
                      onChange={handleImportJsonFile}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => void handleCopyJson()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#E8DCC7]/22 px-3 py-1.5 text-xs font-medium text-[#B8A894] transition-colors hover:border-[#C29A65] hover:text-[#C29A65] cursor-pointer"
                  >
                    {copiedJson ? (
                      <Check className="h-3.5 w-3.5 text-[#C29A65]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedJson ? 'Copied JSON' : 'Copy JSON'}</span>
                  </button>
                </div>

                <div className="pt-1">
                  <label className="block">
                    <span className="text-[11px] font-medium text-[#B8A894]">
                      Or paste a JSON config to import
                    </span>
                    <textarea
                      rows={3}
                      data-testid="import-json-textarea"
                      placeholder='{"recipientName": "..."}'
                      value={importText}
                      onChange={(e) => {
                        setImportText(e.target.value);
                        if (importFeedback) setImportFeedback(null);
                      }}
                      className="mt-1.5 w-full rounded-md border border-[#E8DCC7]/14 bg-[#120D0E] px-3 py-2 font-mono text-[11px] text-[#E8DCC7] placeholder:text-[#76685E] focus:border-[#C29A65] focus:outline-none"
                    />
                  </label>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="import-json-apply-btn"
                      onClick={handleImportPastedJson}
                      className="rounded-md border border-[#C29A65]/50 px-3 py-1.5 text-xs font-medium text-[#E6C084] transition-colors hover:bg-[#C29A65]/15 cursor-pointer"
                    >
                      Apply Pasted JSON
                    </button>
                    {importFeedback && (
                      <span
                        data-testid="import-json-feedback"
                        className={`text-[11px] ${
                          importFeedback.kind === 'success'
                            ? 'text-[#A8D5A2]'
                            : 'text-[#F29C8E]'
                        }`}
                      >
                        {importFeedback.text}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'preferences' && (
            <div className="space-y-3.5">
              <label className="flex items-start justify-between gap-4 rounded-lg border border-[#E8DCC7]/14 bg-white/[0.03] p-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[#E8DCC7]">
                    Reduced Motion Mode
                  </span>
                  <span className="mt-0.5 block text-xs text-[#B8A894]">
                    Minimizes 3D camera motion, disables stamp bounce, and shortens chapter
                    transitions.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => onToggleReducedMotion(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#C29A65]"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-lg border border-[#E8DCC7]/14 bg-white/[0.03] p-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[#E8DCC7]">
                    Skip Typewriter Animations
                  </span>
                  <span className="mt-0.5 block text-xs text-[#B8A894]">
                    Reveals all investigation notes, captions, and letters immediately.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={skipAnimations}
                  onChange={(e) => onToggleSkipAnimations(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#C29A65]"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-lg border border-[#E8DCC7]/14 bg-white/[0.03] p-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[#E8DCC7]">
                    2D Archival Fallback Mode
                  </span>
                  <span className="mt-0.5 block text-xs text-[#B8A894]">
                    Uses a lightweight non-3D editorial backdrop for older devices or battery saving.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={fallback2D}
                  onChange={(e) => onToggleFallback2D(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#C29A65]"
                />
              </label>
            </div>
          )}
        </div>

        {/* Footer Actions — Two-Step Reset Confirmation + Share Shortcut + Done */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8DCC7]/12 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            {confirmingReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="confirm-reset-btn"
                  onClick={() => {
                    setConfirmingReset(false);
                    setUploadMetaById({});
                    setUploadError(null);
                    setImportFeedback(null);
                    onResetContent();
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D47A6A] bg-[#8E2B2A] px-3 py-1.5 text-xs font-semibold text-[#FFF4EE] transition-colors hover:bg-[#A63534] cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="inline-flex min-h-[38px] items-center whitespace-nowrap rounded-md border border-[#E8DCC7]/20 px-3 py-1.5 text-xs font-medium text-[#B8A894] transition-colors hover:text-[#E8DCC7] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="reset-defaults-btn"
                onClick={() => setConfirmingReset(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E8DCC7]/20 px-3.5 py-1.5 text-xs font-medium text-[#B8A894] transition-colors hover:border-[#A34F46] hover:text-[#E8DCC7] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Defaults</span>
              </button>
            )}

            {activeTab !== 'share' && !confirmingReset && (
              <button
                type="button"
                onClick={() => setActiveTab('share')}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#C29A65]/35 px-3 py-1.5 text-xs font-medium text-[#E6C084] transition-colors hover:border-[#C29A65] hover:bg-[#C29A65]/12 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Share</span>
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="personalize-done-btn"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center whitespace-nowrap rounded-md bg-[#C29A65] px-6 py-1.5 text-xs font-semibold text-[#211A1B] transition-colors hover:bg-[#D4AE7A] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
