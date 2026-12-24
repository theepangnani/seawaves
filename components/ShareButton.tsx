'use client';

import { Button } from './ui/Button';
import { useToast } from './ui/Toast';

/** The phone's own share sheet where there is one, otherwise it copies the link. */
export function ShareButton({ title, url }: { title: string; url: string }) {
  const toast = useToast();

  async function share() {
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closing the share sheet is a choice, not a failure.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied. Paste it anywhere to share.');
    } catch {
      toast(`Could not copy. The link is ${url}`, 'error');
    }
  }

  return <Button variant="secondary" onClick={share} className="w-full sm:w-auto">Share</Button>;
}
