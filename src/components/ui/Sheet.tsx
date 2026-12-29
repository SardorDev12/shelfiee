import Ionicons from '@/components/Ionicons';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ScrollRefContext } from '@/lib/scrollRefContext';
import { useKeyboardHeight, useKeyboardOpen } from '@/lib/useKeyboardHeight';
import { useLayout, useTheme } from '@/theme';

import { Text } from './Text';

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Caps the sheet height as a fraction of the window. */
  maxHeightRatio?: number;
  /**
   * Overrides the ScrollView ref this Sheet would otherwise create for
   * itself and hand to every TextField inside it via ScrollRefContext (see
   * that file) — same mechanism as Screen's identical prop. A sheet's form
   * fields are especially at risk of a field near the bottom staying hidden
   * behind the keyboard, since the sheet itself is already height-capped
   * (`maxHeightRatio`).
   */
  scrollRef?: RefObject<ScrollView | null>;
};

/**
 * Modal dialog used for pickers and short forms: a centred card over a dimmed
 * backdrop on every screen size (it used to rise from the bottom edge on
 * phones). Lifts above the keyboard when one is open.
 */
export function Sheet({ visible, onClose, title, children, maxHeightRatio = 0.85, scrollRef }: SheetProps) {
  const theme = useTheme();
  const { width, height } = useLayout();
  // Under edge-to-edge the OS no longer shrinks the window for the keyboard,
  // so the dialog is centred in the space above it instead.
  const keyboardHeight = useKeyboardHeight();
  // With the keyboard up the dialog sits right on top of it instead of floating in the middle of what is left.
  const keyboardOpen = useKeyboardOpen();
  // The web's window height already shrinks for the keyboard, so subtracting the keyboard from it as well
  // squashed the dialog; start from the full layout height there.
  const fullHeight = Platform.OS === 'web' && typeof window !== 'undefined' ? window.innerHeight : height;
  const ownScrollRef = useRef<ScrollView>(null);
  const resolvedScrollRef = scrollRef ?? ownScrollRef;

  // Web: tapping a field moves the dialog down to the keyboard in the middle of the tap, so the rest of the
  // tap lands on the backdrop. Only a tap that *started* outside the panel may close the dialog.
  const panelRef = useRef<View>(null);
  const startedInPanel = useRef(false);
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onDown = (event: Event) => {
      const panel = panelRef.current as unknown as Node | null;
      startedInPanel.current = Boolean(panel && panel.contains(event.target as Node));
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.colors.overlay, paddingBottom: (keyboardOpen ? 8 : 16) + keyboardHeight }, keyboardOpen && { justifyContent: 'flex-end' }]}
        onPress={() => {
          if (!startedInPanel.current) onClose();
        }}
        accessibilityLabel="Close"
      >
        <Pressable
          ref={panelRef}
          // Swallows the press so tapping inside the panel does not dismiss it.
          onPress={(e) => e.stopPropagation()}
          style={{
            backgroundColor: theme.layer.floating,
            width: Math.min(460, width - 32),
            maxHeight: (fullHeight - keyboardHeight - 32) * maxHeightRatio,
            paddingTop: title ? 0 : theme.spacing.lg,
            borderRadius: theme.radius.xl,
            ...theme.shadow.raised,
          }}
        >
          {title ? (
            <View
              style={[
                styles.header,
                { paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md },
              ]}
            >
              <Text variant="heading" style={styles.headerTitle}>
                {title}
              </Text>
              <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
                <Ionicons name="close" size={22} color={theme.colors.textMuted} />
              </Pressable>
            </View>
          ) : null}

          <ScrollRefContext.Provider value={resolvedScrollRef}>
          <ScrollView
            ref={resolvedScrollRef}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.lg,
              paddingBottom: theme.spacing.lg,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          </ScrollRefContext.Provider>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { flex: 1 },
});
