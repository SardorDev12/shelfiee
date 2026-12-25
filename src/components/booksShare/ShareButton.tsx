import { Pressable } from 'react-native';

import Ionicons from '@/components/Ionicons';
import { Text } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

/** The gold "Share" pill in the colour block headers of the finished-books and goal pages. */
export function ShareButton({ onPress }: { onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('share.books.title')}
      hitSlop={6}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, backgroundColor: '#E2C37C', paddingHorizontal: 14, paddingVertical: 9 }, pressed && { opacity: 0.8 }]}
    >
      <Ionicons name="share-outline" size={16} color="#2A2108" />
      <Text variant="label" style={{ color: '#2A2108', fontWeight: '800' }}>
        {t('share.books.button')}
      </Text>
    </Pressable>
  );
}
