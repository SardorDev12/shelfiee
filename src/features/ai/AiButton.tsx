import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import Ionicons from '@/components/Ionicons';
import { Text } from '@/components/ui';
import { askNextRead } from '@/features/ai/nextRead';
import { useAuth } from '@/features/auth/AuthProvider';
import { useI18n } from '@/lib/i18n';
import { useLibrary } from '@/lib/queries/library';
import { useTheme } from '@/theme';

/**
 * The floating AI button at the bottom right, and the small menu that opens
 * from it. `onAsked` runs after a suggestion was requested (the Library tab
 * uses it to switch to the Reading tab, where the card is).
 */
export function AiButton({ hidden, onAsked }: { hidden: boolean; onAsked?: () => void }) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { data: library } = useLibrary();
  const [open, setOpen] = useState(false);

  if (!user || !library || (hidden && !open)) return null;

  const rows = [
    { icon: 'book-outline', label: t('ai.suggest'), soon: false },
    { icon: 'stats-chart-outline', label: t('ai.insights'), soon: true },
    { icon: 'search-outline', label: t('ai.similar'), soon: true },
  ] as const;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {open ? (
        <>
          <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.overlay, opacity: 0.6 }]} onPress={() => setOpen(false)} accessibilityLabel={t('common.cancel')} />
          <View style={[styles.menu, { backgroundColor: theme.layer.floating, borderColor: theme.colors.border, ...theme.shadow.raised }]}>
            {rows.map((row, index) => (
              <Pressable
                key={row.label}
                disabled={row.soon}
                accessibilityRole="button"
                accessibilityState={{ disabled: row.soon }}
                onPress={() => {
                  setOpen(false);
                  void askNextRead(user.id, library, locale);
                  onAsked?.();
                }}
                style={({ pressed }) => [
                  styles.row,
                  index > 0 && { borderTopWidth: 1, borderTopColor: theme.colors.border },
                  pressed && { opacity: 0.6 },
                ]}
              >
                <Ionicons name={row.icon} size={20} color={row.soon ? theme.colors.textSubtle : theme.colors.primary} />
                <Text variant="label" style={{ flex: 1, color: row.soon ? theme.colors.textSubtle : theme.colors.text }}>
                  {row.label}
                </Text>
                {row.soon ? (
                  <Text variant="caption" color="textSubtle">
                    {t('ai.soon')}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={t('ai.button')}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: open ? theme.colors.primary : theme.layer.floating,
            borderColor: open ? theme.colors.primary : theme.colors.border,
            ...theme.shadow.raised,
          },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Ionicons name={open ? 'close' : 'sparkles-outline'} size={22} color={open ? theme.colors.textInverted : theme.colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 16, bottom: 16, width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  menu: { position: 'absolute', right: 16, bottom: 76, width: 264, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
});
