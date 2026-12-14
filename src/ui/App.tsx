import { addUnlocks } from './unlocks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { weekday } from '../engine/calendar';
import { continueSim, stepDay, type RunOpts } from '../engine/sim';
import type { GameState } from '../engine/types';
import { adoptOldSave, clearSlot, openSlot, saveSlot } from '../storage/save';
import { play } from './audio';
import { modalOpen, useDialogManager } from './dialogs';
import { Game } from './Game';
import { Home } from './Home';
import { SPEED_MS, useSettings } from './settings';
import { Start } from './Start';

/** The sound for whatever stopped the clock. */
function stopSound(s: GameState) {
  const k = s.pending?.kind;
  if (k === 'meeting' || k === 'night' || k === 'sign') play('gavel');
  else if (k === 'event' || k === 'notice' || k === 'opening' || k === 'debate') play('chime');
  else play('click');
}

const stopped = (s: GameState) => !!s.pending || !!s.gameOver || !!s.career.elect || (s.stopReason !== undefined && s.stopReason !== 'Paused');

/** How often a running clock writes a checkpoint, in real milliseconds. */
const CHECKPOINT_MS = 5000;

/** Where the career's save stands, for the mark in the corner. */
export type SaveInfo = { ok: true; at: number } | { ok: false; message: string };

export function App() {
  // A career saved before there were slots moves into one, once.
  useState(() => adoptOldSave());
  useDialogManager();
  const [state, setState] = useState<GameState | undefined>();
  /** The slot being played, or being filled by a new career. */
  const [slot, setSlot] = useState<number>();
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const [running, setRunning] = useState(false);
  const [settings, setSettings] = useSettings();
  const stateRef = useRef(state);
  /** Days have passed on the live clock since the last save. */
  const dirtyRef = useRef(false);
  const [saveInfo, setSaveInfo] = useState<SaveInfo>();
  const [toast, setToast] = useState<string>();
  const [loadNote, setLoadNote] = useState<string>();
  /** How the clock was asked to run this time. */
  const runRef = useRef<RunOpts>({});

  const persist = useCallback((s: GameState) => {
    if (slotRef.current === undefined) return;
    const r = saveSlot(slotRef.current, s);
    dirtyRef.current = !r.ok;
    setSaveInfo(r.ok ? { ok: true, at: r.savedAt } : { ok: false, message: r.message });
  }, []);

  /** Make a state the current one, and number it. */
  const commit = useCallback((next: GameState, save: boolean) => {
    const rev = (stateRef.current?.rev ?? 0) + 1;
    const s = next.rev === rev ? next : { ...next, rev };
    stateRef.current = s;
    setState(s);
    if (s.unlocked?.length) addUnlocks(s.unlocked);
    if (save) persist(s);
    else dirtyRef.current = true;
    return s;
  }, [persist]);

  /** A change from the player's screen. If the clock moved on since that screen was drawn, it is refused rather than undoing the days. */
  const update = useCallback((next: GameState) => {
    const cur = stateRef.current;
    if (cur && next !== cur && next.rev !== cur.rev && next.day !== cur.day) {
      setToast('The day moved on before that went through. Have another look and try again.');
      return;
    }
    commit(next, true);
  }, [commit]);

  /** Back to the front door. The career is saved first, and the clock stops. */
  const goHome = useCallback(() => {
    const cur = stateRef.current;
    if (cur) persist({ ...cur, stopReason: cur.stopReason ?? 'Paused' });
    setRunning(false);
    stateRef.current = undefined;
    setState(undefined);
    setSlot(undefined);
    setSaveInfo(undefined);
  }, [persist]);

  // The live clock: one day per step, stopping when something needs the player.
  useEffect(() => {
    if (!running) return;
    const ms = SPEED_MS[settings.speed];
    const timer = setTimeout(() => {
      const cur = stateRef.current;
      if (!cur) return setRunning(false);
      const next = ms === 0 ? continueSim(cur, runRef.current) : stepDay({ ...cur, stopReason: undefined }, runRef.current);
      if (ms > 0 && weekday(next.day) === 1) play('tick');
      if (ms === 0 || stopped(next)) {
        setRunning(false);
        commit(next, true);
        stopSound(next);
      } else commit(next, false);
    }, ms);
    return () => clearTimeout(timer);
  }, [running, state, settings.speed, commit]);

  // While the clock runs, a checkpoint every few seconds; and whenever the page is hidden or closed.
  useEffect(() => {
    const flush = () => {
      if (dirtyRef.current && stateRef.current) persist(stateRef.current);
    };
    const timer = running ? setInterval(flush, CHECKPOINT_MS) : undefined;
    const onHide = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      if (timer) clearInterval(timer);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      // Stopping the clock writes what it ran.
      flush();
    };
  }, [running, persist]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleRun = useCallback((opts: Omit<RunOpts, 'quiet'> = {}) => {
    const cur = stateRef.current;
    if (!cur || cur.pending || cur.gameOver || cur.career.elect) return;
    if (running) {
      setRunning(false);
      commit({ ...cur, stopReason: 'Paused' }, true);
    } else {
      runRef.current = { ...opts, quiet: settings.pauseFor === 'decisions' };
      play('click');
      setRunning(true);
    }
  }, [running, commit, settings.pauseFor]);

  const step = useCallback(() => {
    const cur = stateRef.current;
    if (!cur || cur.pending || cur.gameOver || running) return;
    const next = stepDay(cur, { quiet: settings.pauseFor === 'decisions' });
    commit(next, true);
    if (stopped(next)) stopSound(next);
  }, [running, commit, settings.pauseFor]);

  // Space = Continue / pause; Shift+Space = one day. Not while a dialog is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current || e.code !== 'Space' || modalOpen()) return;
      const tag = (e.target as HTMLElement).tagName;
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(tag)) return;
      e.preventDefault();
      if (e.shiftKey) step();
      else toggleRun();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, toggleRun]);

  if (!state && slot === undefined) {
    return (
      <Home
        note={loadNote}
        onContinue={(i) => {
          const r = openSlot(i);
          if (!r.ok) return setLoadNote(r.message);
          setLoadNote(undefined);
          setSlot(i);
          stateRef.current = r.state;
          setState(r.state);
          if (r.fromBackup) setToast('The latest save could not be read, so the one before it was opened.');
        }}
        onNew={setSlot}
        onDelete={clearSlot}
      />
    );
  }
  if (!state) return <Start onStart={(s) => update(settings.guide ? { ...s, guide: { done: [] } } : s)} onBack={goHome} />;
  return (
    <Game
      state={state}
      update={update}
      running={running}
      onContinue={toggleRun}
      onStep={step}
      settings={settings}
      setSettings={setSettings}
      onQuit={goHome}
      saveInfo={saveInfo}
      toast={toast}
    />
  );
}
