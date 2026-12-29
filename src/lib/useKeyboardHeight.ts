import { useEffect, useState, type RefObject } from 'react';
import { Keyboard, Platform } from 'react-native';

import { overlapOf } from './keyboardOverlap';

/**
 * Tracks the on-screen keyboard's height so it can be added as extra bottom
 * padding to a ScrollView.
 *
 * Android: under edge-to-edge (mandatory since Expo SDK 54), the OS no
 * longer shrinks the window for the keyboard on its own. Without this, a
 * field below the fold has no scroll room to be revealed into at all: the
 * ScrollView's content is exactly screen-height tall (keyboard or not), so
 * it isn't scrollable in the first place.
 *
 * Web: RN Web's `Keyboard` is a stub — `addListener` never fires — so this
 * needs its own source. Mobile browsers resize `visualViewport` when their
 * on-screen keyboard opens but leave `window.innerHeight` (the layout
 * viewport) alone, so the gap between the two *is* the keyboard height; a
 * fixed-height flex layout (which is what RN Web renders) never shrinks on
 * its own to reveal what the keyboard now covers.
 *
 * iOS is left at 0 — its on-screen keyboard already resizes the app window
 * itself, unlike Android's edge-to-edge and unlike the web layout viewport.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'android') {
      const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => {
        setHeight(event.endCoordinates.height);
      });
      const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
        setHeight(0);
      });

      return () => {
        showSubscription.remove();
        hideSubscription.remove();
      };
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.visualViewport) {
      const viewport = window.visualViewport;
      const handleResize = () => {
        setHeight(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
      };
      handleResize();
      viewport.addEventListener('resize', handleResize);
      return () => viewport.removeEventListener('resize', handleResize);
    }

    return undefined;
  }, []);

  return height;
}

/**
 * How much of *this box* the keyboard covers, for lifting its footer.
 *
 * useKeyboardHeight() is a property of the window, and on the web it can be wrong for a box that is
 * not as tall as the window: when the browser already shrinks the layout for the keyboard (an iPhone
 * home-screen app), or has the box end above the screen's bottom (a sheet), lifting by the whole
 * keyboard height lifts too much and leaves a gap with the content squeezed above it. On the web the
 * overlap is measured from the box itself against the visible viewport, so a box the keyboard does
 * not reach is not lifted at all. Elsewhere it is the same as useKeyboardHeight().
 */
export function useKeyboardOverlap(box: RefObject<unknown>): number {
  const windowHeight = useKeyboardHeight();
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return undefined;
    const viewport = window.visualViewport;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const node = box.current as { getBoundingClientRect?: () => DOMRect } | null;
        const rect = node?.getBoundingClientRect?.();
        setOverlap(rect ? overlapOf(rect.bottom, viewport.offsetTop, viewport.height) : 0);
      });
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    window.addEventListener('resize', measure);
    window.addEventListener('focusin', measure);
    window.addEventListener('focusout', measure);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      window.removeEventListener('focusin', measure);
      window.removeEventListener('focusout', measure);
    };
  }, [box]);

  return Platform.OS === 'web' ? overlap : windowHeight;
}

/** iPhone and iPad browsers (an iPad says it is a Mac, but a Mac has no touch screen). */
function isAppleTouch(): boolean {
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/**
 * Whether a text field has the keyboard up, for placing a dialog right above the keyboard. Unlike
 * useKeyboardHeight() this also works where the height cannot be measured: the iPhone home-screen app
 * and iOS shrink the window themselves, so the height reads 0 while the keyboard is open. The phone
 * apps listen to the keyboard; iPhone and iPad browsers follow which element has focus.
 */
export function useKeyboardOpen(): boolean {
  const height = useKeyboardHeight();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      const show = Keyboard.addListener('keyboardWillShow', () => setOpen(true));
      const hide = Keyboard.addListener('keyboardWillHide', () => setOpen(false));
      return () => {
        show.remove();
        hide.remove();
      };
    }
    // Other web browsers report the keyboard's height (below), so a focused field alone moves nothing:
    // on a computer there is no keyboard to sit on.
    if (Platform.OS === 'web' && typeof document !== 'undefined' && isAppleTouch()) {
      const isField = (node: EventTarget | null) => {
        const element = node as HTMLElement | null;
        return Boolean(element && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.isContentEditable));
      };
      // Leaving a field is reported late, after the tap or click that caused it: a dialog that moved
      // back right away would pull the button out from under the finger, and nothing would happen.
      let timer: ReturnType<typeof setTimeout> | undefined;
      let pointerDown = false;
      const closeSoon = () => {
        clearTimeout(timer);
        timer = setTimeout(() => (pointerDown ? closeSoon() : setOpen(false)), 250);
      };
      const onIn = (event: FocusEvent) => {
        if (!isField(event.target)) return;
        clearTimeout(timer);
        setOpen(true);
      };
      const onDown = () => {
        pointerDown = true;
      };
      const onUp = () => {
        pointerDown = false;
      };
      document.addEventListener('focusin', onIn);
      document.addEventListener('focusout', closeSoon);
      document.addEventListener('pointerdown', onDown, true);
      document.addEventListener('pointerup', onUp, true);
      document.addEventListener('pointercancel', onUp, true);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('focusin', onIn);
        document.removeEventListener('focusout', closeSoon);
        document.removeEventListener('pointerdown', onDown, true);
        document.removeEventListener('pointerup', onUp, true);
        document.removeEventListener('pointercancel', onUp, true);
      };
    }
    return undefined;
  }, []);

  return open || height > 0;
}
