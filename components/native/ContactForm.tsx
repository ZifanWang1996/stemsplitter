'use client';

import { useState, type FormEvent } from 'react';
import type { uiStringsFor } from '../../lib/ui-strings';

export function ContactForm({ t }: { t: ReturnType<typeof uiStringsFor> }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true); setStatus(t.sending);
    try {
      const response = await fetch('/api/_site/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), path: location.pathname }) });
      if (response.status === 429) { setStatus(t.contactRate); return; }
      if (!response.ok) throw new Error();
      form.reset(); setStatus(t.contactSent);
    } catch { setStatus(t.contactError); }
    finally { setBusy(false); }
  }
  return <form className="support-form" data-shipsite-contact action="/api/_site/contact" method="post" onSubmit={submit}>
    <label>{t.replyEmail}<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
    <label>{t.message}<textarea name="message" rows={6} maxLength={6000} required /></label>
    <button className="button primary" type="submit" disabled={busy}>{t.sendMessage}</button>
    <p data-shipsite-status role="status" aria-live="polite">{status}</p>
  </form>;
}
