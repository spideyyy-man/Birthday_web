import { useState } from 'react';
import { AlertTriangle, Check, Link2, Send, Share2 } from 'lucide-react';
import type { BirthdayContentConfig } from '../config/birthdayContent';
import { giftApiConfigFromEnv, giftLink, sendGift } from '../core/giftApi';

type SendState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; link: string }
  | { kind: 'error'; message: string };

const PRIMARY_BUTTON =
  'inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#C29A65] px-4 py-2.5 text-sm font-semibold text-[#211A1B] transition-colors hover:bg-[#D4AE78] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer';
const SECONDARY_BUTTON =
  'inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E8DCC7]/22 px-3 py-2 text-xs font-medium text-[#E8DCC7] transition-colors hover:border-[#C29A65] hover:text-[#C29A65] cursor-pointer';

/** Uploads the gift and hands the sender a short link to pass on. */
export function SendGiftPanel({ content }: { content: BirthdayContentConfig }) {
  const cfg = giftApiConfigFromEnv();
  const [state, setState] = useState<SendState>({ kind: 'idle' });
  const [copied, setCopied] = useState(false);
  const hasLocalPhotos = content.chapter2.items.some((item) => item.imageUrl?.startsWith('data:'));
  const name = content.recipientName.trim() || 'them';

  const handleSend = async () => {
    if (!cfg) return;
    setState({ kind: 'sending' });
    try {
      const { id } = await sendGift(cfg, content);
      setState({ kind: 'sent', link: giftLink(window.location.origin, id) });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : 'Something went wrong. Please try again.' });
    }
  };

  const handleCopy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // The link stays visible and selectable in the field above
    }
  };

  const handleShare = async (link: string) => {
    const text = `I made you a birthday gift. Open it here: ${link}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `A gift for ${name}`, text, url: link });
      } catch {
        // The sender closed the share sheet
      }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <section
      aria-labelledby="send-gift-heading"
      className="space-y-3 rounded-lg border border-[#C29A65]/30 bg-[#191314] p-4"
      data-testid="send-gift-panel"
    >
      <h3
        id="send-gift-heading"
        className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#C29A65]"
      >
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
        Send the gift
      </h3>

      {!cfg ? (
        <p className="text-xs leading-relaxed text-[#B8A894]">
          Sending isn&apos;t set up on this copy of the site: it needs its Supabase settings. You can still
          download a .json backup in the Share tab.
        </p>
      ) : state.kind === 'sent' ? (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-[#B8A894]">
            Your gift for <strong className="text-[#E8DCC7]">{name}</strong> is ready. Send them this link:
          </p>
          <input
            type="text"
            readOnly
            aria-label="Gift link"
            data-testid="sent-gift-link"
            value={state.link}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-lg border border-[#E8DCC7]/18 bg-[#161112] px-3.5 py-2.5 text-sm text-[#E8DCC7] focus:border-[#C29A65] focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={SECONDARY_BUTTON} onClick={() => void handleCopy(state.link)}>
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
            <button type="button" className={SECONDARY_BUTTON} onClick={() => void handleShare(state.link)}>
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Share
            </button>
          </div>
          <button
            type="button"
            onClick={() => setState({ kind: 'idle' })}
            className="text-[11px] text-[#8E7F75] underline-offset-2 hover:text-[#E8DCC7] hover:underline cursor-pointer"
          >
            Changed something? Send again for a new link
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-[#B8A894]">
            Saves this gift{hasLocalPhotos ? ' and your photos' : ''} online and gives you a short link for{' '}
            <strong className="text-[#E8DCC7]">{name}</strong>. Anyone with the link can open it.
          </p>
          {state.kind === 'error' && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[#D47A6A]/40 bg-[#4A2220]/50 px-3 py-2 text-[11px] text-[#FADAD4]"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F29C8E]" aria-hidden="true" />
              <span>{state.message}</span>
            </p>
          )}
          <button
            type="button"
            data-testid="send-gift-btn"
            disabled={state.kind === 'sending'}
            onClick={() => void handleSend()}
            className={PRIMARY_BUTTON}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {state.kind === 'sending'
              ? hasLocalPhotos
                ? 'Uploading photos…'
                : 'Saving…'
              : state.kind === 'error'
                ? 'Try again'
                : 'Send gift'}
          </button>
        </div>
      )}
    </section>
  );
}
