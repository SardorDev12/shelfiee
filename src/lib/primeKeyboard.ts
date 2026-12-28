import { Platform } from 'react-native';

/**
 * Call inside the press that opens a dialog with a number field. iPhone Safari
 * only shows the keyboard for a focus made during a tap, and the dialog's field
 * does not exist yet then: a throwaway field takes the keyboard, and focus
 * moves to the real one once it appears. Does nothing in the native apps.
 */
export function primeKeyboard() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.setAttribute('inputmode', 'numeric');
  input.setAttribute('aria-hidden', 'true');
  // 16px keeps iOS from zooming the page in.
  input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(input);
  input.focus();
  setTimeout(() => input.remove(), 1000);
}
