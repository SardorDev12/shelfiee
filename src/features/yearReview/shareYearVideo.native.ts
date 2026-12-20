import { Share } from 'react-native';

import type { VideoExportResult } from './videoExportTypes';

/** Phone: the system share sheet (it also has "Save Video"). */
export async function shareYearVideo(result: VideoExportResult, message: string, title: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (!result.uri) return 'cancelled';
  try {
    const RNShare = (await import('react-native-share')).default;
    await RNShare.open({ url: result.uri, type: 'video/mp4', message, title, failOnCancel: false });
    return 'shared';
  } catch {
    try {
      await Share.share({ url: result.uri, message });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
}

export function downloadYearVideo(): void {
  // Phones save through the share sheet.
}

export const canDownloadVideo = false;
