import { useEffect, type RefObject } from 'react';

/**
 * While `active` is true, calls `onDismiss` when the user clicks outside `ref`
 * or presses Escape. Used by every popup menu (header menu, column menu).
 *
 * A "custom hook" is just a function whose name starts with `use` and that
 * calls other hooks. It lets several components share the same behaviour.
 */
export function useDismiss(ref: RefObject<HTMLElement>, active: boolean, onDismiss: () => void) {
  useEffect(() => {
    if (!active) return; // listeners only exist while the popup is open

    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onDismiss();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [ref, active, onDismiss]);
}
