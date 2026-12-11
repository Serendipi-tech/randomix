import { useRouter, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { RadialBackground } from '@/components/molecules/radial-background';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/molecules/Input';
import { PageHeader } from '@/components/molecules/PageHeader';
import { CategoryPickerSheet, type CategoryOption } from '@/components/organisms/CategoryPickerSheet';
import { useGroupItemMutations } from '@/utils/useGroupItems';
import { useCategories } from '@/utils/useCategories';
import { useToast } from '@/utils/useToast';

type GroupItemFormParams = {
  groupListId?: string;
};

/** Schermata di sola creazione item di gruppo: stessa struttura/componenti di item-form.tsx
 *  (lista personale). Niente tag: il modello GroupItem non li prevede. */
export default function GroupItemFormScreen() {
  const { t } = useTranslation('groups');
  const colorScheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[colorScheme];
  const router = useRouter();
  const toast = useToast();

  const params = useLocalSearchParams<GroupItemFormParams>();

  const { createGroupItem, creating, error } = useGroupItemMutations(params.groupListId ?? '');
  const { categories } = useCategories();
  const categoryOptions = useMemo<CategoryOption[]>(
    () => categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon })),
    [categories],
  );

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const canSave = name.trim().length > 0 && !!category;

  const save = async () => {
    setLocalError(null);
    if (!category) return;
    if (!params.groupListId) {
      setLocalError(t('groupList.newItem.missing'));
      return;
    }
    try {
      await createGroupItem({
        groupListId: params.groupListId,
        name: name.trim(),
        categoryId: category,
        description: description.trim() || null,
      });
      toast.success(t('groupList.newItem.added'));
      router.back();
    } catch (e) {
      setLocalError((e as Error).message);
    }
  };

  const displayError = localError ?? error?.message ?? null;

  return (
    <SafeAreaView style={styles.safe}>
      <RadialBackground colorScheme={colorScheme} />
      <PageHeader onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Input
          label={t('groupList.newItem.name')}
          required
          placeholder={t('groupList.newItem.namePlaceholder')}
          value={name}
          onChangeText={setName}
        />

        <View>
          <Text style={[styles.fieldLabel, { color: colors.textColor }]}>{t('groupList.newItem.category')}</Text>
          <Button
            variant="soft"
            label={
              category
                ? (categoryOptions.find((option) => option.value === category)?.label ?? t('groupList.newItem.categoryPlaceholder'))
                : t('groupList.newItem.categoryPlaceholder')
            }
            onPress={() => setShowCategoryPicker(true)}
          />
        </View>

        <Input
          label={t('groupList.newItem.description')}
          placeholder={t('groupList.newItem.descriptionPlaceholder')}
          value={description}
          onChangeText={setDescription}
          variant="textarea"
        />

        {displayError && <Text style={[styles.error, { color: colors.error }]}>{displayError}</Text>}
      </ScrollView>

      {/* Azioni fisse in fondo alla pagina, stessa struttura di item-form.tsx */}
      <View style={styles.footer}>
        <View style={styles.actionItem}>
          <Button variant="secondary" label={t('groupList.newItem.cancel')} onPress={() => router.back()} />
        </View>
        <View style={styles.actionItem}>
          <Button variant="primary" label={t('groupList.newItem.submit')} onPress={save} loading={creating} disabled={!canSave} />
        </View>
      </View>

      <CategoryPickerSheet
        visible={showCategoryPicker}
        onClose={() => setShowCategoryPicker(false)}
        options={categoryOptions}
        selected={category}
        onSelect={setCategory}
        searchPlaceholder={t('groupList.newItem.categorySearch')}
        emptyLabel={t('groupList.newItem.noCategories')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  error: {
    fontSize: 14,
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.five,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
  },
  actionItem: {
    flex: 1,
  },
});
