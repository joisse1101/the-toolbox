import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';
import { selectionIn } from './report-text.ts';

// How long the selection must stay the same before it counts.
const SETTLE_MS = 250;
// About the width of the Comment button, to keep it inside the report.
const BUTTON_WIDTH = 90;

export interface Selected {
  report: ReportText;
  range: TextRange;
  /** Below the end of the selection, from the top left of the report's parent. */
  top: number;
  left: number;
}

function read(root: HTMLElement, skip: HTMLElement): Selected | null {
  const selection = window.getSelection();
  if (selection?.anchorNode && skip.contains(selection.anchorNode)) return null;
  const found = selectionIn(root, selection);
  const rects = found && selection ? selection.getRangeAt(0).getClientRects() : null;
  const last = rects?.[rects.length - 1];
  const parent = root.parentElement;
  if (!found || !last || !parent) return null;
  const base = parent.getBoundingClientRect();
  const left = Math.min(last.right - base.left - BUTTON_WIDTH / 2, base.width - BUTTON_WIDTH);
  return { ...found, top: last.bottom - base.top, left: Math.max(0, left) };
}

// Calls `onSelected` with what is selected in the report once it stops changing: not while a pointer or Shift is held,
// which is while the user is still selecting. It reads the page and changes nothing in it.
export function useSelectionWatch(root: RefObject<HTMLElement | null>, skip: HTMLElement, isOn: boolean, onSelected: (selected: Selected | null) => void) {
  const callback = useRef(onSelected);
  useEffect(() => {
    callback.current = onSelected;
  });

  useEffect(() => {
    if (!isOn) return undefined;
    let timer: number | undefined;
    let isPointerDown = false;
    let isShiftDown = false;
    let isChanged = false;

    const check = () => {
      if (isPointerDown || isShiftDown || !root.current) return;
      isChanged = false;
      callback.current(read(root.current, skip));
    };
    const plan = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(check, SETTLE_MS);
    };
    const onChange = () => {
      isChanged = true;
      plan();
    };
    const onPointer = (event: PointerEvent) => {
      isPointerDown = event.type === 'pointerdown';
      if (!isPointerDown && isChanged) plan();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Shift') return;
      isShiftDown = event.type === 'keydown';
      if (!isShiftDown && isChanged) plan();
    };
    const release = () => {
      isPointerDown = false;
      isShiftDown = false;
    };

    const events = [
      ['selectionchange', onChange], ['pointerdown', onPointer], ['pointerup', onPointer], ['pointercancel', onPointer],
      ['keydown', onKey], ['keyup', onKey],
    ] as [string, EventListener][];
    for (const [type, listener] of events) document.addEventListener(type, listener, true);
    window.addEventListener('blur', release);
    return () => {
      window.clearTimeout(timer);
      for (const [type, listener] of events) document.removeEventListener(type, listener, true);
      window.removeEventListener('blur', release);
    };
  }, [root, skip, isOn]);
}
