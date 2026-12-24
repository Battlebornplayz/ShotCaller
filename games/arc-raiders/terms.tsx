import { useContext, useId, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import { termsIn } from '../../shared/arcRaid';
import { ArcLook } from './arcShared';
import { arcContent } from './content';

/** Game words in plain words, once: on the first card that uses one, until you say you know it. */

const KEY = 'sc.arc.words';
function read(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

let known = new Set(read());
/** Which cards on screen use a word, in the order they came up. The first explains it. */
const users = new Map<string, string[]>();
let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version++;
  for (const fn of listeners) fn();
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function learned(words: string[]): void {
  known = new Set([...known, ...words]);
  localStorage.setItem(KEY, JSON.stringify([...known]));
  changed();
}

export function forgetWords(): void {
  known = new Set();
  localStorage.removeItem(KEY);
  changed();
}

export function Terms({ text, except }: { text: string; except?: string }) {
  const arc = useContext(ArcLook);
  const id = useId();
  useSyncExternalStore(subscribe, () => version);
  const found = useMemo(
    () => termsIn(arcContent.glossary, text).filter((t) => t.term !== except),
    [text, except],
  );
  useLayoutEffect(() => {
    for (const t of found) users.set(t.term, [...(users.get(t.term) ?? []), id]);
    changed();
    return () => {
      for (const t of found)
        users.set(
          t.term,
          (users.get(t.term) ?? []).filter((u) => u !== id),
        );
      changed();
    };
  }, [found, id]);
  const mine = found.filter((t) => !known.has(t.term) && users.get(t.term)?.[0] === id);
  if (!arc.explainTerms || !mine.length) return null;
  return (
    <div className="arc-words arc-rise">
      {mine.map((t) => (
        <div key={t.term}>
          <b>{t.term}:</b> {t.meaning}
        </div>
      ))}
      <button className="btn" onClick={() => learned(mine.map((t) => t.term))}>
        Got it
      </button>
    </div>
  );
}
