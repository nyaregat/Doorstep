'use client';

import { FormEvent, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquare, Send } from 'lucide-react';
import { startConversationAction } from '@/app/booking-actions';
import { useToast } from '@/components/ui/toast';

export function MessageProviderForm({
  providerId,
  businessName,
}: {
  providerId: string;
  businessName: string;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [busy, startTransition] = useTransition();
  const [body, setBody] = useState('');
  const [error, setError] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const formData = new FormData();
    formData.set('provider_id', providerId);
    formData.set('body', body.trim());

    startTransition(async () => {
      const result = await startConversationAction(formData);
      if (result.error) {
        setError(result.error);
        notify(result.error, 'error');
        return;
      }
      setBody('');
      notify(result.message || 'Message sent.', 'success');
      if (result.conversationId) {
        router.push(`/dashboard/customer?tab=messages&thread=${result.conversationId}`);
      }
    });
  }

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
      <label className="ds-field">
        <span>Ask {businessName} a question</span>
        <textarea
          className="ds-textarea"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Introduce your job, ask about availability, or clarify scope before booking..."
          required
        />
      </label>
      {error && (
        <p className="ds-alert ds-alert-error" role="alert">
          {error}
        </p>
      )}
      <div className="ds-actions-row">
        <button className="ds-btn ds-btn-secondary ds-btn-sm" type="submit" disabled={busy || !body.trim()}>
          <Send size={14} aria-hidden="true" />
          Send message
        </button>
        <button
          type="button"
          className="ds-btn ds-btn-ghost ds-btn-sm"
          disabled={busy}
          onClick={() => {
            const fd = new FormData();
            fd.set('provider_id', providerId);
            startTransition(async () => {
              const res = await startConversationAction(fd);
              if (res.conversationId) {
                router.push(`/dashboard/customer?tab=messages&thread=${res.conversationId}`);
              } else if (res.error) {
                setError(res.error);
              }
            });
          }}
        >
          <MessageSquare size={14} aria-hidden="true" />
          Open inbox
        </button>
      </div>
    </form>
  );
}
