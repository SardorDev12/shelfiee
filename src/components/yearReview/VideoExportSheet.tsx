import { useEffect, useRef, useState, type RefObject } from 'react';
import { View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { canDownloadVideo, downloadYearVideo, shareYearVideo } from '@/features/yearReview/shareYearVideo';
import { coverUrlsOf, VideoCancelledError, VideoUnavailableError, type VideoExportResult, type VideoPhase } from '@/features/yearReview/videoExportTypes';
import { planVideo, VIDEO_SECONDS } from '@/features/yearReview/videoTimeline';
import { useI18n } from '@/lib/i18n';
import type { YearReview } from '@/lib/yearInReview';
import { useTheme } from '@/theme';

import type { VideoStageHandle } from './VideoStage';

type State =
  | { status: 'working'; phase: VideoPhase; fraction: number; eta: number | null }
  | { status: 'done'; result: VideoExportResult }
  | { status: 'error'; kind: 'unavailable' | 'failed'; detail: string };

/** How much of the bar each phase fills: drawing the frames is nearly all of the work. */
const PHASE_SPAN: Record<VideoPhase, [number, number]> = {
  preparing: [0, 0.02],
  rendering: [0.02, 0.88],
  encoding: [0.88, 0.96],
  audio: [0.96, 1],
};

/**
 * The "save as video" flow: while the 60-second video is made (a progress bar and a
 * cancel button), then Share and, on the web, Download. The story is drawn off-screen
 * by a VideoStage the screen mounts; this sheet only drives it.
 */
export function VideoExportSheet({
  visible,
  onClose,
  stageRef,
  review,
  avatarUrl,
  slideKeys,
  shareMessage,
}: {
  visible: boolean;
  onClose: () => void;
  stageRef: RefObject<VideoStageHandle | null>;
  review: YearReview;
  avatarUrl: string | null;
  slideKeys: string[];
  shareMessage: string;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'working', phase: 'preparing', fraction: 0, eta: null });
  const [attempt, setAttempt] = useState(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) return;
    const abort = new AbortController();
    controller.current = abort;
    setState({ status: 'working', phase: 'preparing', fraction: 0, eta: null });
    let renderStart = 0;

    (async () => {
      // Let the off-screen stage mount before the first frame is asked for.
      await new Promise((resolve) => setTimeout(resolve, 60));
      const stage = stageRef.current;
      if (!stage) throw new VideoUnavailableError();
      // Loaded when needed, so the encoder code stays out of the app's main bundle.
      const { exportYearVideo } = await import('@/features/yearReview/exportYearVideo');
      const result = await exportYearVideo({
        plan: planVideo(slideKeys, VIDEO_SECONDS),
        stage,
        coverUrls: coverUrlsOf(review),
        avatarUrl,
        signal: abort.signal,
        onProgress: (phase, within) => {
          if (abort.signal.aborted) return;
          const [from, to] = PHASE_SPAN[phase];
          const fraction = from + (to - from) * Math.max(0, Math.min(1, within));
          if (phase === 'rendering' && !renderStart) renderStart = Date.now();
          const done = phase === 'rendering' && within > 0.05 ? (Date.now() - renderStart) / within : null;
          const eta = done == null ? null : Math.max(0, Math.round((done * (1 - within)) / 1000));
          setState({ status: 'working', phase, fraction, eta });
        },
      });
      if (!abort.signal.aborted) setState({ status: 'done', result });
    })().catch((cause: unknown) => {
      if (abort.signal.aborted || cause instanceof VideoCancelledError) return;
      if (cause instanceof VideoUnavailableError) setState({ status: 'error', kind: 'unavailable', detail: '' });
      else setState({ status: 'error', kind: 'failed', detail: cause instanceof Error ? cause.message : String(cause) });
    });

    return () => abort.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, attempt]);

  function close() {
    controller.current?.abort();
    onClose();
  }

  const title = state.status === 'done' ? t('yir.video.done') : state.status === 'error' ? t('yir.video.errorTitle') : t('yir.video.working');

  return (
    <Sheet visible={visible} onClose={close} title={title}>
      <View style={{ gap: theme.spacing.md }}>
        {state.status === 'working' ? (
          <>
            <View style={{ height: 8, borderRadius: 99, backgroundColor: theme.colors.surfaceSunken, overflow: 'hidden' }}>
              <View style={{ height: '100%', width: `${Math.round(state.fraction * 100)}%`, backgroundColor: theme.colors.primary }} />
            </View>
            <Text variant="caption" color="textMuted">
              {`${Math.round(state.fraction * 100)}% · ${t(`yir.video.phase.${state.phase}`)}${state.eta != null ? ` · ${t('yir.video.eta', { minutes: Math.max(1, Math.round(state.eta / 60)) })}` : ''}`}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('yir.video.keepOpen')}
            </Text>
            <Button title={t('common.cancel')} variant="secondary" block onPress={close} />
          </>
        ) : null}

        {state.status === 'done' ? (
          <>
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
              {[`${Math.floor(VIDEO_SECONDS / 60)}:${String(VIDEO_SECONDS % 60).padStart(2, '0')}`, '9:16', 'MP4', state.result.sizeBytes ? `${Math.max(1, Math.round(state.result.sizeBytes / 1_000_000))} MB` : null]
                .filter((chip): chip is string => Boolean(chip))
                .map((chip) => (
                  <View key={chip} style={{ backgroundColor: theme.colors.primarySoft, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3 }}>
                    <Text variant="caption" style={{ color: theme.colors.primaryOnSoft, fontWeight: '700' }}>
                      {chip}
                    </Text>
                  </View>
                ))}
            </View>
            {state.result.silent ? (
              <Text variant="caption" color="textMuted">
                {t('yir.video.silent')}
              </Text>
            ) : null}
            <Button title={t('yir.share')} block onPress={() => void shareYearVideo(state.result, shareMessage, t('yir.summary.title', { year: review.year }))} />
            {canDownloadVideo ? <Button title={t('yir.video.download')} variant="secondary" block onPress={() => downloadYearVideo(state.result)} /> : null}
            <Button title={t('yir.close')} variant="ghost" block onPress={close} />
          </>
        ) : null}

        {state.status === 'error' ? (
          <>
            <Text variant="body" color="textMuted">
              {state.kind === 'unavailable' ? t('yir.video.unavailable') : t('yir.video.failed')}
            </Text>
            {state.kind === 'failed' && state.detail ? (
              <Text variant="caption" color="textSubtle">
                {state.detail}
              </Text>
            ) : null}
            {state.kind === 'failed' ? <Button title={t('yir.video.retry')} block onPress={() => setAttempt((value) => value + 1)} /> : null}
            <Button title={t('yir.close')} variant="secondary" block onPress={close} />
          </>
        ) : null}
      </View>
    </Sheet>
  );
}
