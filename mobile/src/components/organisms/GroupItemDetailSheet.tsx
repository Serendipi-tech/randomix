import { useState } from 'react';
import type { ComponentType } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { Colors, Spacing } from '@/constants/theme';
import { hexToRgba } from '@/utils/color';
import { useAppTheme } from '@/utils/useAppTheme';
import { getLucideIcon } from '@/utils/lucideIconRegistry';
import { BottomSheet } from '@/components/organisms/BottomSheet';
import { CategoryPickerSheet } from '@/components/organisms/CategoryPickerSheet';
import { ConfirmSheet } from '@/components/molecules/confirm-sheet';
import { Button } from '@/components/atoms/Button';
import { FriendCard } from '@/components/cards/FriendCard';
import type { GroupItem } from '@/utils/useGroupItems';

type IconComponent = ComponentType<{ size?: number; color?: string }>;

type GroupItemDetailSheetProps = {
  visible: boolean;
  onClose: () => void;
  groupItem: GroupItem | null;
  /** Altri GroupItem della stessa categoria in questa GroupList, per "Sposta in...". */
  otherItemsInCategory: GroupItem[];
  onSplit: (userItemId: string) => void;
  onMoveTo: (userItemId: string, targetGroupItemId: string) => void;
  onDelete: (groupItemId: string) => void;
  deleting: boolean;
  t: (key: string) => string;
};

/** Sheet di gestione per un GroupItem (solo OWNER/ADMIN, vedi group-list screen): elenco dei membri
 *  collegati con azione scorpora/sposta per ciascuno, più eliminazione dell'item se senza link. */
export function GroupItemDetailSheet({
  visible,
  onClose,
  groupItem,
  otherItemsInCategory,
  onSplit,
  onMoveTo,
  onDelete,
  deleting,
  t,
}: GroupItemDetailSheetProps) {
  const { colorScheme } = useAppTheme();
  const colors = Colors[colorScheme];
  const [movingUserItemId, setMovingUserItemId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!groupItem) return null;

  const CategoryIcon = getLucideIcon(groupItem.category.icon) as IconComponent | undefined;
  const links = groupItem.userItemLinks;

  return (
    <>
      <BottomSheet visible={visible && !confirmDelete} onClose={onClose}>
        <View style={styles.header}>
          {CategoryIcon && (
            <View style={[styles.iconWrap, { backgroundColor: hexToRgba(colors.primary, 0.12) }]}>
              <CategoryIcon size={20} color={colors.primary} />
            </View>
          )}
          <Text style={[styles.title, { color: colors.textColor }]} numberOfLines={1}>
            {groupItem.name}
          </Text>
          {links.length === 0 && (
            <Button
              variant="destructive"
              size="compact"
              icon={Trash2}
              loading={deleting}
              onPress={() => setConfirmDelete(true)}
            />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {links.length === 0 ? (
            <Text style={[styles.empty, { color: colors.disabled }]}>{t('groupList.itemDetail.deleteBlocked')}</Text>
          ) : (
            links.map((link) => (
              <View key={link.userItemId} style={styles.linkRow}>
                <FriendCard
                  username={link.owner.username}
                  imageUri={link.owner.avatarUrl ?? undefined}
                  subtitle={link.name}
                  onRemove={links.length > 1 ? () => onSplit(link.userItemId) : undefined}
                  onPress={
                    otherItemsInCategory.length > 0 ? () => setMovingUserItemId(link.userItemId) : undefined
                  }
                />
              </View>
            ))
          )}
        </ScrollView>
      </BottomSheet>

      <CategoryPickerSheet
        visible={movingUserItemId !== null}
        onClose={() => setMovingUserItemId(null)}
        options={otherItemsInCategory.map((gi) => ({ value: gi.id, label: gi.name, icon: gi.category.icon }))}
        selected={null}
        onSelect={(targetGroupItemId) => {
          if (movingUserItemId) onMoveTo(movingUserItemId, targetGroupItemId);
          setMovingUserItemId(null);
        }}
        searchPlaceholder={t('groupList.itemDetail.moveTo')}
        emptyLabel={t('groupList.itemDetail.noOtherItems')}
      />

      <ConfirmSheet
        visible={confirmDelete}
        title={t('groupList.itemDetail.deleteConfirmTitle')}
        message={t('groupList.itemDetail.deleteConfirmMessage')}
        confirmLabel={t('groupList.itemDetail.delete')}
        cancelLabel={t('groupList.newItem.cancel')}
        colorScheme={colorScheme}
        onConfirm={() => {
          setConfirmDelete(false);
          onDelete(groupItem.id);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  linkRow: {
    gap: 0,
  },
  empty: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
});
