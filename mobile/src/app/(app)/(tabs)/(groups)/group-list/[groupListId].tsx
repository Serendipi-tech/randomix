import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dices, Plus } from 'lucide-react-native';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing } from '@/constants/theme';
import { resolveListIcon } from '@/constants/list-icons';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useNavbarClearance } from '@/utils/useNavbarClearance';
import { RadialBackground } from '@/components/molecules/radial-background';
import { PageHeader } from '@/components/molecules/PageHeader';
import { SectionHeader } from '@/components/molecules/SectionHeader';
import { EmptyState } from '@/components/molecules/EmptyState';
import { CardShell } from '@/components/cards/CardShell';
import { ListCard } from '@/components/cards/ListCard';
import { ItemCard } from '@/components/cards/ItemCard';
import { Button } from '@/components/atoms/Button';
import { GroupItemDetailSheet } from '@/components/organisms/GroupItemDetailSheet';
import { useGroupListManage, useGroupListSharedListIds } from '@/utils/useGroupList';
import { useGroupItemMutations, useGroupItems, type GroupItem } from '@/utils/useGroupItems';
import { useMyLists } from '@/utils/useLists';
import { useToast } from '@/utils/useToast';

export default function GroupListScreen() {
  const { t } = useTranslation('groups');
  const colorScheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[colorScheme];
  const router = useRouter();
  const toast = useToast();
  const itemsBottomPadding = useNavbarClearance();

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
  const { deleteGroupItem, deleting, relinkUserItem, relinking } = useGroupItemMutations(groupListId);
  const [selectedGroupItemId, setSelectedGroupItemId] = useState<string | null>(null);

  const selectedGroupItem = groupItems.find((gi) => gi.id === selectedGroupItemId) ?? null;
  const otherItemsInCategory = selectedGroupItem
    ? groupItems.filter((gi) => gi.id !== selectedGroupItem.id && gi.category.id === selectedGroupItem.category.id)
    : [];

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
      <PageHeader onBack={() => router.back()} />

      {/* Condivisione delle proprie liste in questa GroupList */}
      <View style={styles.manageBar}>
        <SectionHeader
          title={t('groupList.myLists')}
          onToggle={() => setShowManage((v) => !v)}
          collapsed={!showManage}
        />
        {showManage &&
          (myLists.length === 0 ? (
            <EmptyState title={t('groupList.noLists')} />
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
                return (
                  <ListCard
                    key={l.id}
                    title={l.name}
                    icon={resolveListIcon(l.icon)}
                    color={l.color}
                    itemsCount={l.itemCount}
                    isHidden={l.isHidden}
                    onPress={() => {
                      if (busy) return;
                      handleToggleShare(l.id, shared);
                    }}
                    trailingAction={
                      <Text
                        style={[
                          styles.manageRowAction,
                          { color: shared ? colors.secondary : colors.primary },
                        ]}
                      >
                        {busy ? '…' : shared ? t('groupList.removeMyList') : t('groupList.addMyList')}
                      </Text>
                    }
                  />
                );
              })}
            </ScrollView>
          ))}
      </View>

      {/* Item del gruppo (pool unificato via GroupItem) */}
      <FlatList
        data={groupItems}
        keyExtractor={(item: GroupItem) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.itemsListContent, { paddingBottom: itemsBottomPadding }]}
        renderItem={({ item }) => (
          <ItemCard
            title={item.name}
            category={item.category.name}
            categoryIcon={item.category.icon}
            badge={
              item.userItemLinks.length > 1
                ? t('groupList.itemLinkedCount', { count: item.userItemLinks.length })
                : undefined
            }
            onPress={canManage ? () => setSelectedGroupItemId(item.id) : undefined}
          />
        )}
        ListHeaderComponent={
          <View style={styles.itemsHeaderSection}>
            <SectionHeader
              title={t('groupList.items')}
              trailing={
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
                      onPress={() => router.push({ pathname: '/group-item-form', params: { groupListId } })}
                    />
                  )}
                </View>
              }
            />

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
          </View>
        }
        ListEmptyComponent={<EmptyState title={t('groupList.noItems')} />}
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
  itemsListContent: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  itemsHeaderSection: {
    gap: Spacing.two,
  },
  itemsHeaderActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  lastAcceptedTitle: {
    fontSize: 12,
    opacity: 0.7,
  },
});
