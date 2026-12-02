import { useEffect, useRef, useState } from 'react';
import { loadToolState, saveToolState, ToolKey } from '../../services/member-tools-service';
import { getStudentSession } from '../../lib/session';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/**
 * A tool's draft, kept in the member's account (and in this browser as a
 * fallback), saved a moment after the last change.
 */
export function useToolDraft<T>(tool: ToolKey, initial: T) {
  const localKey = `iba_tool_${tool}_${getStudentSession()?.profileId || 'guest'}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(localKey);
      return raw ? { ...initial, ...JSON.parse(raw) } : initial;
    } catch {
      return initial;
    }
  });
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const dirty = useRef(false);

  useEffect(() => {
    let alive = true;
    loadToolState<T>(tool)
      .then((data) => {
        if (alive && data && !dirty.current) setValue({ ...initial, ...data });
      })
      .catch(() => {})
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool]);

  useEffect(() => {
    if (!dirty.current) return;
    try {
      localStorage.setItem(localKey, JSON.stringify(value));
    } catch {
      /* storage full: the account copy still saves */
    }
    setSaveState('saving');
    const timer = setTimeout(() => {
      saveToolState(tool, value)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'));
    }, 900);
    return () => clearTimeout(timer);
  }, [value, tool, localKey]);

  const update = (next: T | ((prev: T) => T)) => {
    dirty.current = true;
    setValue(next);
  };

  return { value, update, loaded, saveState };
}

export function saveLabel(state: SaveState): string {
  if (state === 'saving') return 'Saving…';
  if (state === 'saved') return 'Saved to your account';
  if (state === 'error') return 'Saved on this device only';
  return '';
}
