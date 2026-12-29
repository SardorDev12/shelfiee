import createIconSet from '@expo/vector-icons/createIconSet';
import { FontDisplay } from 'expo-font';
import { Platform } from 'react-native';

import { ioniconsGlyphs } from './ioniconsGlyphs';

/**
 * The app's icons: Ionicons, but with a font holding only the ~80 icons the app
 * uses (21 KB instead of 381 KB — see scripts/build-icon-font.py). It is the same
 * component the stock Ionicons is, built from a smaller font, so usage is
 * unchanged: `<Ionicons name="book-outline" size={22} color={...} />`.
 *
 * An icon name that isn't in the trimmed font is a type error. Run
 * `python3 scripts/build-icon-font.py` after using a new icon.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const file = require('../../assets/fonts/ionicons-subset.ttf');
// Web: keep an icon's place blank until the font arrives. There is no fallback font for icons, and
// without a stated display Chrome warns that it is using one on a slow network.
const font = Platform.OS === 'web' ? { uri: file, display: FontDisplay.BLOCK } : file;
const Ionicons = createIconSet(ioniconsGlyphs, 'ionicons-subset', font);

export default Ionicons;
