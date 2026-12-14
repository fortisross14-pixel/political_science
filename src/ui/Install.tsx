// Install the game as an app: the browser's own prompt where there is one, or how to do it on an iPhone.
import { useEffect, useState } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let saved: InstallEvent | undefined;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    saved = e as InstallEvent;
  });
}

const installed = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
const iphone = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

export function InstallButton() {
  const [ev, setEv] = useState<InstallEvent | undefined>(saved);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); saved = e as InstallEvent; setEv(saved); };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  if (installed()) return null;
  if (ev)
    return <button className="btn" onClick={async () => { await ev.prompt(); await ev.userChoice; saved = undefined; setEv(undefined); }}>Install the app</button>;
  if (iphone())
    return (
      <span className="install-hint">
        <button className="btn" onClick={() => setHint(!hint)}>Install the app</button>
        {hint && <span className="muted small"> Tap Share, then “Add to Home Screen”.</span>}
      </span>
    );
  return null;
}
