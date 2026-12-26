import { useEffect, useState } from 'react';

import { TextField } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { parsePlannedYear } from '@/lib/plannedYear';

/**
 * "Plan to read in": just a year typed in a box. Empty means "someday". It saves when the box loses focus
 * or the keyboard's done key is pressed; something that is not a year (2000 to 2100) puts the saved year back.
 */
export function PlanYearField({ year, onCommit }: { year: number | null; onCommit: (year: number | null) => void }) {
  const { t } = useI18n();
  const [text, setText] = useState(year ? String(year) : '');

  // Another device or screen changed the year: show it.
  useEffect(() => {
    setText(year ? String(year) : '');
  }, [year]);

  function commit() {
    const parsed = parsePlannedYear(text);
    if (text.trim() !== '' && parsed == null) {
      setText(year ? String(year) : '');
      return;
    }
    if (parsed !== (year ?? null)) onCommit(parsed);
  }

  return (
    <TextField
      label={t('plan.title')}
      placeholder={t('plan.placeholder')}
      value={text}
      onChangeText={(value) => setText(value.replace(/[^0-9]/g, '').slice(0, 4))}
      onBlur={commit}
      onSubmitEditing={commit}
      keyboardType="number-pad"
      inputMode="numeric"
      maxLength={4}
      returnKeyType="done"
    />
  );
}
