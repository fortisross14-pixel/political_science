import { useCallback, useEffect, useState } from 'react';
import { continueSim, stepDay } from '../engine/sim';
import type { GameState } from '../engine/types';
import { clearSave, loadGame, saveGame } from '../storage/save';
import { Game } from './Game';
import { Start } from './Start';

export function App() {
  const [state, setState] = useState<GameState | undefined>(() => loadGame());

  const update = useCallback((next: GameState) => {
    setState(next);
    saveGame(next);
  }, []);

  // Space = Continue, when nothing is waiting for an answer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!state || e.code !== 'Space') return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      e.preventDefault();
      if (!state.pending && !state.gameOver) update(e.shiftKey ? stepDay(state) : continueSim(state));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, update]);

  if (!state) return <Start onStart={update} />;
  return (
    <Game
      state={state}
      update={update}
      onQuit={() => {
        clearSave();
        setState(undefined);
      }}
    />
  );
}
