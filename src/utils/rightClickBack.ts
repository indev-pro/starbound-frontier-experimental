import { useEffect, useRef } from 'react';

interface RightClickEntry {
  id: number;
  priority: number;
  handler: () => void;
}

const entries: RightClickEntry[] = [];
let nextEntryId = 1;
let listenerAttached = false;

function handleGlobalContextMenu(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable)
  ) {
    return;
  }

  e.preventDefault();

  if (entries.length === 0) return;

  // Pick the highest priority entry; break ties by most recently registered
  let top = entries[0];
  for (let i = 1; i < entries.length; i++) {
    const candidate = entries[i];
    if (
      candidate.priority > top.priority ||
      (candidate.priority === top.priority && candidate.id > top.id)
    ) {
      top = candidate;
    }
  }

  top.handler();
}

function ensureGlobalListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  window.addEventListener('contextmenu', handleGlobalContextMenu);
  listenerAttached = true;
}

/**
 * Registers a right-click ("close / back") handler while `enabled` is true.
 * Higher `priority` values take precedence over lower ones; ties break by
 * most recently activated layer.
 */
export function useRightClickBack(
  enabled: boolean,
  onBack: () => void,
  priority = 50
) {
  const handlerRef = useRef(onBack);
  handlerRef.current = onBack;

  useEffect(() => {
    if (!enabled) return;
    ensureGlobalListener();

    const id = nextEntryId++;
    const entry: RightClickEntry = {
      id,
      priority,
      handler: () => handlerRef.current(),
    };
    entries.push(entry);

    return () => {
      const idx = entries.findIndex((item) => item.id === id);
      if (idx !== -1) {
        entries.splice(idx, 1);
      }
    };
  }, [enabled, priority]);
}
