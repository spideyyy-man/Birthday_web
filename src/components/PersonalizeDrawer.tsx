import { useState, type ChangeEvent } from 'react';
import { Check, Copy, RotateCcw, Upload, X } from 'lucide-react';
import type { BirthdayContentConfig } from '../config/birthdayContent';

interface PersonalizeDrawerProps {
  open: boolean;
  content: BirthdayContentConfig;
  reducedMotion: boolean;
  skipAnimations: boolean;
  fallback2D: boolean;
  onClose: () => void;
  onUpdateContent: (next: BirthdayContentConfig) => void;
  onResetContent: () => void;
  onToggleReducedMotion: (next: boolean) => void;
  onToggleSkipAnimations: (next: boolean) => void;
  onToggleFallback2D: (next: boolean) => void;
}

type EditorTab = 'basics' | 'evidence' | 'stars' | 'wishes' | 'finale' | 'preferences';

const INPUT_CLASS =
  'mt-1.5 w-full rounded-lg border border-[#E8DCC7]/18 bg-[#161112] px-3.5 py-2.5 text-sm text-[#E8DCC7] placeholder:text-[#8E7F75] transition-colors focus:border-[#C29A65]';

export function PersonalizeDrawer({
  open,
  content,
  reducedMotion,
  skipAnimations,
  fallback2D,
  onClose,
  onUpdateContent,
  onResetContent,
  onToggleReducedMotion,
  onToggleSkipAnimations,
  onToggleFallback2D,
}: PersonalizeDrawerProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('basics');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handlePhotoUpload = (itemId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const nextItems = content.chapter2.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              imageUrl: reader.result as string,
              imagePlaceholderNote: 'Custom uploaded photograph',
              photoAttribution: undefined,
            }
          : item
      );
      onUpdateContent({
        ...content,
        chapter2: { ...content.chapter2, items: nextItems },
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(content, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard rejection in restricted sandboxes
    }
  };

  const tabs: Array<{ id: EditorTab; label: string }> = [
    { id: 'basics', label: 'Basics' },
    { id: 'evidence', label: 'Evidence' },
    { id: 'stars', label: 'Traits' },
    { id: 'wishes', label: 'Wishes & Letter' },
    { id: 'finale', label: 'Finale' },
    { id: 'preferences', label: 'Accessibility' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#120D0E]/78"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalize-drawer-title"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#C29A65]/28 bg-[#211A1B] text-[#E8DCC7] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#E8DCC7]/12 px-6 py-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C29A65]">
              Editable Case Configuration
            </p>
            <h2 id="personalize-drawer-title" className="mt-0.5 font-display text-xl font-medium">
              Personalize & Accessibility
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close personalization panel"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[#B8A894] transition-colors hover:bg-white/8 hover:text-[#C29A65] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E8DCC7]/12 px-6 py-3"
          role="tablist"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#C29A65] font-semibold text-[#211A1B]'
                  : 'text-[#B8A894] hover:bg-white/6 hover:text-[#E8DCC7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 editorial-scroll">
          {activeTab === 'basics' && (
            <>
              <p className="text-xs leading-relaxed text-[#B8A894]">
                Edit any detail below. Changes apply live across all five chapters, the personal
                letter, and the 3D scenes, and save automatically in your browser.
              </p>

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
                  value={content.senderName}
                  onChange={(e) =>
                    onUpdateContent({ ...content, senderName: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">Birthday Date</span>
                <input
                  type="text"
                  value={content.birthdayDate}
                  onChange={(e) =>
                    onUpdateContent({ ...content, birthdayDate: e.target.value })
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
              {content.chapter2.items.map((item, idx) => (
                <div key={item.id} className="border-b border-[#E8DCC7]/12 pb-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]">
                      {item.evidenceNumber}
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E8DCC7]/22 px-3 py-1 text-[11px] font-medium text-[#E8DCC7] transition-colors hover:border-[#C29A65] hover:text-[#C29A65]">
                      <Upload className="h-3 w-3" aria-hidden="true" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => handlePhotoUpload(item.id, e)}
                      />
                    </label>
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
                    placeholder="Photo URL (or use Upload Photo above)"
                    value={item.imageUrl?.startsWith('data:') ? '' : (item.imageUrl ?? '')}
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
                    className="mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#C29A65] placeholder:text-[#8E7F75] focus:border-[#C29A65]"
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
                    className="mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#E8DCC7] focus:border-[#C29A65]"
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
                    className="mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#B8A894] focus:border-[#C29A65]"
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'stars' && (
            <div className="space-y-5">
              {content.chapter3.stars.map((star) => (
                <div key={star.id} className="border-b border-[#E8DCC7]/12 pb-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]">
                    {star.code}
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
                    className="mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#E8DCC7] focus:border-[#C29A65]"
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'wishes' && (
            <div className="space-y-5">
              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">
                  Personal Letter Salutation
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
                <span className="text-xs font-medium text-[#C29A65]">
                  Personal Letter Body
                </span>
                <textarea
                  rows={6}
                  value={content.chapter4.letterBody}
                  onChange={(e) =>
                    onUpdateContent({
                      ...content,
                      chapter4: { ...content.chapter4, letterBody: e.target.value },
                    })
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#E8DCC7]/16 bg-[#161112] px-3.5 py-2.5 text-xs leading-relaxed text-[#E8DCC7] focus:border-[#C29A65]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#C29A65]">Letter Sign-Off</span>
                <input
                  type="text"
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

              {content.chapter4.wishes.map((wish) => (
                <div key={wish.id} className="border-t border-[#E8DCC7]/12 pt-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]">
                    Gift {wish.number}
                  </span>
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
                    className="mt-2 w-full rounded-lg border border-[#E8DCC7]/14 bg-[#161112] px-3.5 py-2 text-xs text-[#E8DCC7] focus:border-[#C29A65]"
                  />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'finale' && (
            <div className="space-y-4">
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

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8DCC7]/12 px-6 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetContent}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E8DCC7]/20 px-3.5 py-1.5 text-xs font-medium text-[#B8A894] transition-colors hover:border-[#A34F46] hover:text-[#E8DCC7] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E8DCC7]/20 px-3.5 py-1.5 text-xs font-medium text-[#B8A894] transition-colors hover:border-[#C29A65] hover:text-[#C29A65] cursor-pointer"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#C29A65]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied JSON' : 'Copy Config'}</span>
            </button>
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
