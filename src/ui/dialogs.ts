// Q04: one place that makes every dialog behave. Whatever opens a modal (`aria-modal="true"`),
// keyboard focus stays inside it, the page behind it cannot be reached, and focus goes back
// where it was when the last dialog closes. Shortcut keys ask `modalOpen()` before acting.
import { useEffect } from 'react';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** The regions of the game screen that sit behind a dialog. */
const REGIONS = '.topbar, .statbar, .sidenav, .main, .rail';

/** The dialog on top, if any. */
export function topDialog(): HTMLElement | undefined {
  if (typeof document === 'undefined') return undefined;
  const all = document.querySelectorAll<HTMLElement>('[aria-modal="true"]');
  return all.length ? all[all.length - 1] : undefined;
}

export const modalOpen = () => !!topDialog();

function focusables(el: HTMLElement): HTMLElement[] {
  return [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
}

export function useDialogManager() {
  useEffect(() => {
    let opener: HTMLElement | null = null;
    let wasOpen = false;

    const sync = () => {
      const top = topDialog();
      // Everything behind the dialog is out of reach, except the region that holds it.
      for (const r of document.querySelectorAll<HTMLElement>(REGIONS)) {
        const behind = !!top && !r.contains(top);
        if (behind) r.setAttribute('inert', '');
        else r.removeAttribute('inert');
      }
      if (top && !wasOpen) {
        opener = document.activeElement as HTMLElement | null;
        if (!top.contains(document.activeElement)) (focusables(top)[0] ?? top).focus?.();
      }
      if (!top && wasOpen) {
        if (opener && opener.isConnected) opener.focus();
        opener = null;
      }
      wasOpen = !!top;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const top = topDialog();
      if (!top) return;
      const f = focusables(top);
      if (!f.length) {
        e.preventDefault();
        return;
      }
      const first = f[0]!;
      const last = f[f.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (!active || !top.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    const obs = new MutationObserver(sync);
    obs.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', onKey, true);
    sync();
    return () => {
      obs.disconnect();
      document.removeEventListener('keydown', onKey, true);
    };
  }, []);
}
