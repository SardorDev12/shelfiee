import { Share, type View } from 'react-native';

import type { BooksCardData } from '@/lib/booksShare';

export type ShareBooksImagesInput = {
  /** What every picture says (only the web uses it; phones capture the cards below). */
  cards: BooksCardData[];
  /** One ref per picture, in order: the full-size cards that are drawn off screen. */
  cardRefs: React.RefObject<View | null>[];
  message: string;
  dialogTitle: string;
};

/**
 * Captures every picture as a 1080 × 1920 PNG (react-native-view-shot) and hands them all to the system
 * share sheet in one go (react-native-share). A phone whose installed app was built without those native
 * modules falls back to sharing only the text. The web has its own version in shareBooksImages.ts.
 *
 * Resolves true when something was shared.
 */
export async function shareBooksImages(input: ShareBooksImagesInput): Promise<boolean> {
  try {
    const { captureRef } = await import('react-native-view-shot');
    const urls: string[] = [];
    for (const ref of input.cardRefs) {
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 });
      urls.push(uri.startsWith('file://') ? uri : `file://${uri}`);
    }
    if (urls.length === 0) return false;
    const RNShare = (await import('react-native-share')).default;
    await RNShare.open({ urls, type: 'image/png', message: input.message, title: input.dialogTitle, failOnCancel: false });
    return true;
  } catch {
    try {
      await Share.share({ message: input.message });
      return true;
    } catch {
      return false;
    }
  }
}

/** Saving to the gallery needs a native module this app does not have yet; only the web saves files. */
export const canSaveBooksImages = false;
export async function saveBooksImages(_cards: BooksCardData[]): Promise<boolean> {
  return false;
}
