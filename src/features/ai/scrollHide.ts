import { useCallback, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** Hides the floating AI button while the list scrolls down, shows it again on the way up and near the top. */
export function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    if (y < 40) setHidden(false);
    else if (y - last.current > 6) setHidden(true);
    else if (last.current - y > 6) setHidden(false);
    last.current = y;
  }, []);
  return { hidden, onScroll };
}
