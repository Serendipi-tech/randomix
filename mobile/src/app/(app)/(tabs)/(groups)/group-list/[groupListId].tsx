import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Dices, Plus } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing } from '@/constants/theme';
import { resolveListIcon } from '@/constants/list-icons';
import { hexToRgba } from '@/utils/color';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getLucideIcon } from '@/utils/lucideIconRegistry';
import { RadialBackground } from '@/components/molecules/radial-background';
import { PageHeader } from '@/components/molecules/PageHeader';
import { CardShell } from '@/components/cards/CardShell';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/molecules/Input';
import { CategoryPickerSheet, type CategoryOption } from '@/components/organisms/CategoryPickerSheet';
import { GroupItemDetailSheet } from '@/components/organisms/GroupItemDetailSheet';
import { useGroupListManage, useGroupListSharedListIds } from '@/utils/useGroupList';
import { useGroupItemMutations, useGroupItems } from '@/utils/useGroupItems';
import { useCategories } from '@/utils/useCategories';
import { useMyLists } from '@/utils/useLists';
import { useToast } from '@/utils/useToast';

type IconComponent = ComponentType<{ size?: number; color?: string }>;

export default function GroupListScreen() {
  const { t } = useTranslation('groups');
  const colorScheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[colorScheme];
  const router = useRouter();
  const toast = useToast();

  const { groupListId, listName, listColor, canManage: canManageParam } = useLocalSearchParams<{
    groupListId: string;
    listName?: string;
    listColor?: string;
    canManage?: string;
  }>();
  const canManage = canManageParam === '1';

  const { lists: allMyLists } = useMyLists();
  // le liste nascoste agli amici non vanno offerte per la condivisione in un gruppo (T30)
  const myLists = allMyLists.filter((l) => !l.isHidden);
  const { sharedIds } = useGroupListSharedListIds(groupListId);
  const { addList, removeList } = useGroupListManage(groupListId);

  const [showManage, setShowManage] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleToggleShare = async (listId: string, shared: boolean) => {
    setTogglingId(listId);
    try {
      if (shared) await removeList(listId);
      else await addList(listId);
    } catch (_) {
    } finally {
      setTogglingId(null);
    }
  };

  // Item del gruppo (pool unificato via GroupItem, vedi docs/PLANES/gruppi.md §1-2)
  const { items: groupItems, lastAccepted } = useGroupItems(groupListId);
  const { createGroupItem, creating, deleteGroupItem, deleting, relinkUserItem, relinking } =
    useGroupItemMutations(groupListId);
  const { categories } = useCategories();
  const categoryOptions = useMemo<CategoryOption[]>(
    () => categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon })),
    [categories],
  );

  const [showCreateItem, setShowCreateItem] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<string | null>(null);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [newItemError, setNewItemError] = useState<string | null>(null);
  const [selectedGroupItemId, setSelectedGroupItemId] = useState<string | null>(null);

  const selectedGroupItem = groupItems.find((gi) => gi.id === selectedGroupItemId) ?? null;
  const otherItemsInCategory = selectedGroupItem
    ? groupItems.filter((gi) => gi.id !== selectedGroupItem.id && gi.category.id === selectedGroupItem.category.id)
    : [];

  const handleCreateItem = async () => {
    setNewItemError(null);
    if (!newItemName.trim() || !newItemCategory) {
      setNewItemError(t('groupList.newItem.missing'));
      return;
    }
    try {
      await createGroupItem({ groupListId, name: newItemName.trim(), categoryId: newItemCategory });
      setNewItemName('');
      setNewItemCategory(null);
      setShowCreateItem(false);
    } catch (e) {
      setNewItemError((e as Error).message);
    }
  };

  const handleSplit = async (userItemId: string) => {
    try {
      await relinkUserItem(userItemId);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleMoveTo = async (userItemId: string, targetGroupItemId: string) => {
    try {
      await relinkUserItem(userItemId, targetGroupItemId);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleDeleteGroupItem = async (groupItemId: string) => {
    try {
      await deleteGroupItem(groupItemId);
      setSelectedGroupItemId(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <RadialBackground colorScheme={colorScheme} />
      <LinearGradient
        colors={[hexToRgba(colors.accent, 0.13), colors.background]}
        style={StyleSheet.absoluteFill}
      />
      <PageHeader onBack={() => router.back()} />

      {/* Condivisione delle proprie liste in questa GroupList */}
      <View style={styles.manageBar}>
        <Pressable onPress={() => setShowManage((v) => !v)} style={styles.manageToggle}>
          <Text style={[styles.manageTitle, { color: colors.textColor }]}>
            {t('groupList.myLists')}
          </Text>
          <Text style={[styles.manageChevron, { color: colors.textColor }]}>
            {showManage ? '▾' : '▸'}
          </Text>
        </Pressable>
        {showManage &&
          (myLists.length === 0 ? (
            <Text style={[styles.manageEmpty, { color: colors.textColor }]}>
              {t('groupList.noLists')}
            </Text>
          ) : (
            <ScrollView
              style={styles.manageList}
              contentContainerStyle={styles.manageListContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
            >
              {myLists.map((l) => {
                const shared = sharedIds.includes(l.id);
                const busy = togglingId === l.id;
                const ListIcon = resolveListIcon(l.icon);
                return (
                  <CardShell
                    key={l.id}
                    onPress={() => {
                      if (busy) return;
                      handleToggleShare(l.id, shared);
                    }}
                  >
                    <View style={styles.manageRow}>
                      <View style={styles.manageRowNameGroup}>
                        <ListIcon size={16} color={colors.textColor} />
                        <Text style={[styles.manageRowName, { color: colors.textColor }]} numberOfLines={1}>
                          {l.name}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.manageRowAction,
                          { color: shared ? colors.secondary : colors.primary },
                        ]}
                      >
                        {busy ? '…' : shared ? t('groupList.removeMyList') : t('groupList.addMyList')}
                      </Text>
                    </View>
                  </CardShell>
                );
              })}
            </ScrollView>
          ))}
      </View>

      {/* Item del gruppo (pool unificato via GroupItem) */}
      <ScrollView style={styles.itemsSection} showsVerticalScrollIndicator={false}>
        <View style={styles.itemsHeader}>
          <Text style={[styles.manageTitle, { color: colors.textColor }]}>{t('groupList.items')}</Text>
          <View style={styles.itemsHeaderActions}>
            <Button
              variant="soft"
              size="compact"
              icon={Dices}
              disabled={groupItems.length === 0}
              onPress={() =>
                router.push({
                  pathname: '/group-draw',
                  params: { groupListId, groupListName: listName, groupListColor: listColor },
                })
              }
            />
            {canManage && (
              <Button
                variant="soft"
                size="compact"
                icon={Plus}
                onPress={() => setShowCreateItem((v) => !v)}
              />
            )}
          </View>
        </View>

        {lastAccepted && (
          <CardShell variant="callout" borderColor={colors.accent}>
            <View style={styles.manageRow}>
              <View style={styles.manageRowNameGroup}>
                <Dices size={16} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.lastAcceptedTitle, { color: colors.textColor }]}>
                    {t('groupList.lastAcceptedTitle')}
                  </Text>
                  <Text style={[styles.manageRowName, { color: colors.textColor }]} numberOfLines={1}>
                    {lastAccepted.name}
                  </Text>
                </View>
              </View>
              {lastAccepted.lastAcceptedBy && (
                <Text style={[styles.manageRowAction, { color: colors.disabled }]}>
                  {t('groupList.lastAcceptedBy', { username: lastAccepted.lastAcceptedBy.username })}
                </Text>
              )}
            </View>
          </CardShell>
        )}

        {showCreateItem && (
          <View style={[styles.createCard, { backgroundColor: colors.foreground }]}>
            <Input
              placeholder={t('groupList.newItem.namePlaceholder')}
              value={newItemName}
              onChangeText={setNewItemName}
              autoCapitalize="words"
            />
            <Button
              variant="soft"
              label={
                newItemCategory
                  ? categoryOptions.find((o) => o.value === newItemCategory)?.label
                  : t('groupList.newItem.categoryPlaceholder')
              }
              onPress={() => setShowCategoryPicker(true)}
            />
            {newItemError && <Text style={{ color: colors.error }}>{newItemError}</Text>}
            <View style={styles.createCardActions}>
              <View style={styles.createCardAction}>
                <Button
                  variant="secondary"
                  label={t('groupList.newItem.cancel')}
                  onPress={() => setShowCreateItem(false)}
                />
              </View>
              <View style={styles.createCardAction}>
                <Button
                  label={t('groupList.newItem.submit')}
                  loading={creating}
                  onPress={handleCreateItem}
                />
              </View>
            </View>
          </View>
        )}

        {groupItems.length === 0 ? (
          <Text style={[styles.manageEmpty, { color: colors.textColor }]}>{t('groupList.noItems')}</Text>
        ) : (
          groupItems.map((item) => {
            const CategoryIcon = getLucideIcon(item.category.icon) as IconComponent | undefined;
            return (
              <CardShell
                key={item.id}
                onPress={canManage ? () => setSelectedGroupItemId(item.id) : undefined}
              >
                <View style={styles.manageRow}>
                  <View style={styles.manageRowNameGroup}>
                    {CategoryIcon && <CategoryIcon size={16} color={colors.textColor} />}
                    <Text style={[styles.manageRowName, { color: colors.textColor }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>
                  {item.userItemLinks.length > 1 && (
                    <Text style={[styles.manageRowAction, { color: colors.disabled }]}>
                      {t('groupList.itemLinkedCount', { count: item.userItemLinks.length })}
                    </Text>
                  )}
                </View>
              </CardShell>
            );
          })
        )}
      </ScrollView>

      <CategoryPickerSheet
        visible={showCategoryPicker}
        onClose={() => setShowCategoryPicker(false)}
        options={categoryOptions}
        selected={newItemCategory}
        onSelect={setNewItemCategory}
        searchPlaceholder={t('groupList.newItem.categoryPlaceholder')}
        emptyLabel={t('groupList.newItem.categoryPlaceholder')}
      />

      <GroupItemDetailSheet
        visible={selectedGroupItem !== null}
        onClose={() => setSelectedGroupItemId(null)}
        groupItem={selectedGroupItem}
        otherItemsInCategory={otherItemsInCategory}
        onSplit={handleSplit}
        onMoveTo={handleMoveTo}
        onDelete={handleDeleteGroupItem}
        deleting={deleting || relinking}
        t={t}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  manageBar: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.two,
  },
  manageToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  manageTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  manageChevron: {
    fontSize: 16,
    opacity: 0.7,
  },
  manageEmpty: {
    fontSize: 14,
    opacity: 0.7,
  },
  manageList: {
    maxHeight: 220,
  },
  manageListContent: {
    gap: Spacing.two,
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  manageRowNameGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  manageRowName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  manageRowAction: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemsSection: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemsHeaderActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  lastAcceptedTitle: {
    fontSize: 12,
    opacity: 0.7,
  },
  createCard: {
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  createCardActions: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  createCardAction: {
    flex: 1,
  },
});
