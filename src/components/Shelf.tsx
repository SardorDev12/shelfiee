import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

/** Inner padding of the panel; the wooden plank runs out to its edges. */
export const SHELF_PADDING = 14;
const PLANK_HEIGHT = 9;

/**
 * Books standing on shelves: a deep green (light grey-green in the light theme)
 * panel, the children in rows of `columns`, and a wooden plank under every row.
 * The children set their own width.
 */
export function Shelf({ children, columns, gap = 10 }: { children: ReactNode; columns: number; gap?: number }) {
  const theme = useTheme();
  const dark = theme.scheme === 'dark';
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));

  return (
    <View style={{ backgroundColor: dark ? '#1B3F33' : '#DDE9E2', borderRadius: 22, paddingTop: SHELF_PADDING, paddingHorizontal: SHELF_PADDING, overflow: 'hidden' }}>
      {rows.map((row, index) => (
        <View key={index} style={{ marginBottom: PLANK_HEIGHT + 12 }}>
          <View style={{ flexDirection: 'row', gap }}>{row}</View>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -SHELF_PADDING,
              right: -SHELF_PADDING,
              bottom: -PLANK_HEIGHT,
              height: PLANK_HEIGHT,
              backgroundColor: '#B88C52',
              borderTopWidth: 2,
              borderTopColor: '#D3AA6F',
              shadowColor: '#000',
              shadowOpacity: 0.35,
              shadowRadius: 6,
              shadowOffset: { width: 0, height: 4 },
            }}
          />
        </View>
      ))}
    </View>
  );
}
