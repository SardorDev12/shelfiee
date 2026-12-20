import type { VideoExportResult } from './videoExportTypes';

const FILE_NAME = 'shelfiee-yil-hikoyasi.mp4';

/** Web: the share sheet where the browser can share a video file, otherwise a download. */
export async function shareYearVideo(result: VideoExportResult, message: string, title: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (!result.blob) return 'cancelled';
  const file = new File([result.blob], FILE_NAME, { type: 'video/mp4' });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  try {
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], text: message, title });
      return 'shared';
    }
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return 'cancelled';
  }
  downloadYearVideo(result);
  return 'downloaded';
}

export function downloadYearVideo(result: VideoExportResult): void {
  if (!result.blob) return;
  const url = URL.createObjectURL(result.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** The browser can share video files (phones and some desktops); the sheet shows a Download button as well either way. */
export const canDownloadVideo = true;
