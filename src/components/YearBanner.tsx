import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/theme';

/** A bright entry card to "your year in Shelfiee" (the story in app/reading/year.tsx). */
export function YearBanner({ year }: { year: number }) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/reading/year', params: { year: String(year) } })}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          backgroundColor: '#EE4B5A',
          borderRadius: theme.radius.xl,
          padding: theme.spacing.lg,
          overflow: 'hidden',
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.md,
        },
        pressed && { opacity: 0.9 },
      ]}
    >
      <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: '#F4793F', opacity: 0.8 }} />
      <View pointerEvents="none" style={{ position: 'absolute', right: 60, bottom: -70, width: 120, height: 120, borderRadius: 60, backgroundColor: '#6D4BD8', opacity: 0.5 }} />
      <Text style={{ fontSize: 34 }}>🎉</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 20, lineHeight: 23, fontWeight: '800', letterSpacing: -0.3, color: '#FFFFFF' }}>
          {t('yir.banner.title', { year })}
        </Text>
        <Text variant="caption" style={{ color: '#FFFFFF', opacity: 0.92 }}>
          {t('yir.banner.sub')}
        </Text>
      </View>
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 99, paddingVertical: 9, paddingHorizontal: 15 }}>
        <Text variant="label" style={{ color: '#C23342', fontWeight: '800' }}>
          {t('yir.banner.watch')}
        </Text>
      </View>
    </Pressable>
  );
}
