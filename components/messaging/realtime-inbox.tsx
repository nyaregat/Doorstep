'use client';

import { FormEvent, useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Flag, ImageIcon, MessageSquare, Send, ShieldBan, ShieldCheck } from 'lucide-react';
import {
  blockUserAction,
  markMessagesReadAction,
  sendMessageAction,
  unblockUserAction,
} from '@/app/booking-actions';
import { formatKenyanDateTime } from '@/lib/kenya';
import { createBrowserSupabaseClient } from '@/lib/supabase/browser';
import { hasSupabasePublicConfig } from '@/lib/supabase/config';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';

export type InboxMessage = {
  id: string;
  conversation_id?: string | null;
  booking_id?: string | null;
  sender_id: string;
  recipient_id: string;
  body: string;
  message_kind?: string;
  attachment_path?: string | null;
  read_at: string | null;
  created_at: string;
};

export type InboxThread = {
  id: string;
  bookingId: string | null;
  peerId: string;
  peerName: string;
  subtitle: string;
  statusLabel?: string;
  lastMessageAt: string;
  messages: InboxMessage[];
};

export function RealtimeInbox({
  currentUserId,
  threads,
  blockedPeerIds,
  initialThreadId,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  emptyActionHref,
}: {
  currentUserId: string;
  threads: InboxThread[];
  blockedPeerIds: string[];
  initialThreadId?: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel?: string;
  emptyActionHref?: string;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [busy, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState(
    initialThreadId && threads.some((t) => t.id === initialThreadId) ? initialThreadId : threads[0]?.id || '',
  );
  const [liveMessagesByThread, setLiveMessagesByThread] = useState<Record<string, InboxMessage[]>>({});
  const [draft, setDraft] = useState('');

  const activeThread = useMemo(
    () => threads.find((t) => t.id === selectedId) || threads[0] || null,
    [selectedId, threads],
  );

  const activeMessages = useMemo(() => {
    if (!activeThread) return [];
    const base = activeThread.messages || [];
    const extra = liveMessagesByThread[activeThread.id] || [];
    const seen = new Set(base.map((m) => m.id));
    const merged = [...base];
    for (const msg of extra) {
      if (!seen.has(msg.id)) {
        seen.add(msg.id);
        merged.push(msg);
      }
    }
    return merged.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [activeThread, liveMessagesByThread]);

  useEffect(() => {
    if (!activeThread || !hasSupabasePublicConfig()) return;
    const supabase = createBrowserSupabaseClient();
    const filter = activeThread.bookingId
      ? `booking_id=eq.${activeThread.bookingId}`
      : `conversation_id=eq.${activeThread.id}`;

    const channel = supabase
      .channel(`inbox-${activeThread.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter },
        (payload: { new: unknown }) => {
          const next = payload.new as InboxMessage;
          setLiveMessagesByThread((prev) => {
            const existing = prev[activeThread.id] || [];
            if (existing.some((m) => m.id === next.id)) return prev;
            return { ...prev, [activeThread.id]: [...existing, next] };
          });
          if (next.recipient_id === currentUserId) {
            router.refresh();
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeThread, currentUserId, router]);

  if (threads.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare size={22} />}
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        actionHref={emptyActionHref}
      />
    );
  }

  const isBlockedByMe = activeThread ? blockedPeerIds.includes(activeThread.peerId) : false;
  const unreadInActive = activeMessages.some((m) => m.recipient_id === currentUserId && !m.read_at);

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeThread || !draft.trim()) return;
    const formData = new FormData();
    formData.set('conversation_id', activeThread.id);
    if (activeThread.bookingId) formData.set('booking_id', activeThread.bookingId);
    formData.set('recipient_id', activeThread.peerId);
    formData.set('body', draft.trim());

    startTransition(async () => {
      const result = await sendMessageAction(formData);
      if (result.error) {
        notify(result.error, 'error');
        return;
      }
      setDraft('');
      router.refresh();
    });
  }

  function handleMarkRead() {
    if (!activeThread) return;
    const formData = new FormData();
    formData.set('conversation_id', activeThread.id);
    if (activeThread.bookingId) formData.set('booking_id', activeThread.bookingId);
    startTransition(async () => {
      const result = await markMessagesReadAction(formData);
      if (result.error) notify(result.error, 'error');
      else router.refresh();
    });
  }

  function handleToggleBlock() {
    if (!activeThread) return;
    const formData = new FormData();
    formData.set('blocked_id', activeThread.peerId);
    startTransition(async () => {
      const result = isBlockedByMe
        ? await unblockUserAction(formData)
        : await blockUserAction(formData);
      if (result.error) notify(result.error, 'error');
      else {
        notify(result.message || 'Messaging preference updated.', 'success');
        router.refresh();
      }
    });
  }

  return (
    <div className="ds-inbox-grid">
      <div className="ds-inbox-threads" role="list" aria-label="Conversations">
        {threads.map((thread) => {
          const unread = thread.messages.filter((m) => m.recipient_id === currentUserId && !m.read_at).length;
          const isCurrent = activeThread?.id === thread.id;
          return (
            <button
              key={thread.id}
              type="button"
              className={`ds-thread-btn ${isCurrent ? 'is-active' : ''}`}
              onClick={() => setSelectedId(thread.id)}
            >
              <div className="ds-actions-row" style={{ justifyContent: 'space-between', width: '100%' }}>
                <strong>{thread.peerName}</strong>
                {unread > 0 && <Badge tone="amber">{unread}</Badge>}
              </div>
              <span className="ds-muted" style={{ fontSize: '0.82rem' }}>
                {thread.subtitle}
                {thread.statusLabel ? ` · ${thread.statusLabel}` : ''}
              </span>
            </button>
          );
        })}
      </div>

      {activeThread && (
        <div className="ds-card ds-chat-pane">
          <div className="ds-panel-head" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
            <div>
              <strong>{activeThread.peerName}</strong>
              <p className="ds-muted" style={{ fontSize: '0.84rem' }}>
                {activeThread.subtitle}
              </p>
            </div>
            <div className="ds-actions-row">
              {unreadInActive && (
                <button
                  type="button"
                  className="ds-btn ds-btn-ghost ds-btn-sm"
                  disabled={busy}
                  onClick={handleMarkRead}
                >
                  Mark read
                </button>
              )}
              <button
                type="button"
                className="ds-btn ds-btn-ghost ds-btn-sm"
                disabled={busy}
                onClick={handleToggleBlock}
              >
                {isBlockedByMe ? (
                  <>
                    <ShieldCheck size={14} aria-hidden="true" />
                    Unblock
                  </>
                ) : (
                  <>
                    <ShieldBan size={14} aria-hidden="true" />
                    Block
                  </>
                )}
              </button>
              <Link className="ds-btn ds-btn-ghost ds-btn-sm" href="/report">
                <Flag size={14} aria-hidden="true" />
                Report
              </Link>
            </div>
          </div>

          <div className="ds-chat-messages" aria-live="polite">
            {activeMessages.length === 0 ? (
              <p className="ds-muted" style={{ fontSize: '0.9rem' }}>
                No messages yet. Start the conversation below.
              </p>
            ) : (
              activeMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`ds-chat-bubble ${msg.sender_id === currentUserId ? 'is-mine' : ''}`}
                >
                  <span>{msg.body}</span>
                  <small>{formatKenyanDateTime(msg.created_at)}</small>
                </div>
              ))
            )}
          </div>

          {isBlockedByMe ? (
            <div className="ds-alert ds-alert-warning" role="status">
              <span>You have blocked this user. Unblock to send new messages.</span>
            </div>
          ) : (
            <form onSubmit={handleSend} style={{ display: 'grid', gap: 8 }}>
              <div className="ds-actions-row" style={{ alignItems: 'flex-end' }}>
                <textarea
                  className="ds-textarea"
                  name="body"
                  maxLength={2000}
                  rows={2}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message. Avoid ID numbers, passwords, or off-platform payment requests."
                  required
                  style={{ minHeight: 68, flex: '1 1 240px' }}
                />
                <button className="ds-btn ds-btn-primary ds-btn-sm" type="submit" disabled={busy || !draft.trim()}>
                  <Send size={14} aria-hidden="true" />
                  Send
                </button>
              </div>
              <span className="ds-muted" style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ImageIcon size={13} aria-hidden="true" />
                Text messaging active · Photo attachments are planned for a future update.
              </span>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
