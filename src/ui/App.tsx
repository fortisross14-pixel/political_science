import { useCallback, useEffect, useRef, useState } from 'react';
import { weekday } from '../engine/calendar';
import { continueSim, stepDay } from '../engine/sim';
import type { GameState } from '../engine/types';
import { clearSave, loadGame, saveGame } from '../storage/save';
import { play } from './audio';
import { Game } from './Game';
import { SPEED_MS, useSettings } from './settings';
import { Start } from './Start';

/** The sound for whatever stopped the clock. */
function stopSound(s: GameState) {
  const k = s.pending?.kind;
  if (k === 'meeting' || k === 'night' || k === 'sign') play('gavel');
  else if (k === 'event' || k === 'notice' || k === 'opening' || k === 'debate') play('chime');
  else play('click');
}

const stopped = (s: GameState) => !!s.pending || !!s.gameOver || !!s.career.mayorElect || (s.stopReason !== undefined && s.stopReason !== 'Paused');

export function App() {
  const [state, setState] = useState<GameState | undefined>(() => loadGame());
  const [running, setRunning] = useState(false);
  const [settings, setSettings] = useSettings();
  const stateRef = useRef(state);
  stateRef.current = state;

  const update = useCallback((next: GameState) => {
    setState(next);
    saveGame(next);
  }, []);

  // The live clock: one day per step, stopping when something needs the player.
  useEffect(() => {
    if (!running) return;
    const ms = SPEED_MS[settings.speed];
    const timer = setTimeout(() => {
      const cur = stateRef.current;
      if (!cur) return setRunning(false);
      const next = ms === 0 ? continueSim(cur) : stepDay({ ...cur, stopReason: undefined });
      if (ms > 0 && weekday(next.day) === 1) play('tick');
      if (ms === 0 || stopped(next)) {
        setRunning(false);
        update(next);
        stopSound(next);
      } else setState(next);
    }, ms);
    return () => clearTimeout(timer);
  }, [running, state, settings.speed, update]);

  const toggleRun = useCallback(() => {
    const cur = stateRef.current;
    if (!cur || cur.pending || cur.gameOver || cur.career.mayorElect) return;
    if (running) {
      setRunning(false);
      update({ ...cur, stopReason: 'Paused' });
    } else {
      play('click');
      setRunning(true);
    }
  }, [running, update]);

  const step = useCallback(() => {
    const cur = stateRef.current;
    if (!cur || cur.pending || cur.gameOver || running) return;
    const next = stepDay(cur);
    update(next);
    if (stopped(next)) stopSound(next);
  }, [running, update]);

  // Space = Continue / pause; Shift+Space = one day.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current || e.code !== 'Space') return;
      const tag = (e.target as HTMLElement).tagName;
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(tag)) return;
      e.preventDefault();
      if (e.shiftKey) step();
      else toggleRun();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, toggleRun]);

  if (!state) return <Start onStart={update} />;
  return (
    <Game
      state={state}
      update={update}
      running={running}
      onContinue={toggleRun}
      onStep={step}
      settings={settings}
      setSettings={setSettings}
      onQuit={() => {
        clearSave();
        setRunning(false);
        setState(undefined);
      }}
    />
  );
}
