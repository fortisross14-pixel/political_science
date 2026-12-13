// Career files: download one to keep somewhere safe, or read one back in.
import type { GameState } from '../engine/types';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const safeName = (s: string) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'career';

/** The career as it is on screen now, in the same wrapper the game saves. */
export function downloadCareer(state: GameState) {
  download(`political-science-${safeName(state.player.name)}-day-${state.day}.json`, JSON.stringify({ v: 1, savedAt: Date.now(), state }));
}

/** A slot's stored file, exactly as it is, even when the game cannot read it. */
export function downloadRaw(slot: number, raw: string) {
  download(`political-science-career-${slot}.json`, raw);
}

/** Ask for a file and read it as text. */
export function pickFile(): Promise<string | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(undefined);
      f.text().then(resolve, () => resolve(undefined));
    };
    input.click();
  });
}
