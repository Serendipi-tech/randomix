import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Users } from 'lucide-react-native';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useNavbarClearance } from '@/utils/useNavbarClearance';
import { toRelativeTime } from '@/utils/relativeTime';
import { RadialBackground } from '@/components/molecules/radial-background';
import { PageHeader } from '@/components/molecules/PageHeader';
import { SectionHeader } from '@/components/molecules/SectionHeader';
import { EmptyState } from '@/components/molecules/EmptyState';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/molecules/Input';
import { CardShell } from '@/components/cards/CardShell';
import { NotificationCard } from '@/components/cards/NotificationCard';
import { ListCardSkeleton } from '@/components/atoms/list-card-skeleton';
import { GroupCard } from '@/components/group/group-card';
import { useMyGroups, useCreateGroup, type GroupSummary } from '@/utils/useGroups';
import { useGroupInvites } from '@/utils/useGroupInvites';

// Stessi limiti del DB (Group.name @db.VarChar(30), description @db.VarChar(100))
const GROUP_NAME_MAX_LENGTH = 30;
const GROUP_DESCRIPTION_MAX_LENGTH = 100;

const SKELETON_COUNT = 3;

export default function GroupsScreen() {
  const { t } = useTranslation('groups');
  const { t: tNotifications } = useTranslation('notifications');
  const colorScheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[colorScheme];
  const router = useRouter();
  const listBottomPadding = useNavbarClearance();

  const { groups, loading: loadingGroups, error: groupsError, refetch } = useMyGroups();
  const { invites, acceptInvite, rejectInvite } = useGroupInvites();
  const { createGroup, creating } = useCreateGroup();

  const [showCreate, setShowCreate] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [answeringId, setAnsweringId] = useState<string | null>(null);

  const showSkeleton = loadingGroups && groups.length === 0;

  const handleCreate = async () => {
    setCreateError(null);
    if (!groupName.trim()) {
      setCreateError(t('createModal.nameRequired'));
      return;
    }
    try {
      await createGroup(groupName.trim(), groupDescription.trim() || undefined);
      setGroupName('');
      setGroupDescription('');
      setShowCreate(false);
    } catch (e) {
      setCreateError((e as Error).message);
    }
  };

  const handleAnswer = async (inviteId: string, answer: (id: string) => Promise<unknown>) => {
    setAnsweringId(inviteId);
    try {
      await answer(inviteId);
    } catch (_) {
    } finally {
      setAnsweringId(null);
    }
  };

  const roleLabel = (role: string) =>
    t(`member.roles.${role}`, { defaultValue: role });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <RadialBackground colorScheme={colorScheme} />
      <PageHeader />
      <FlatList
        showsVerticalScrollIndicator={false}
        data={showSkeleton ? [] : groups}
        keyExtractor={(g: GroupSummary) => g.id}
        contentContainerStyle={[styles.content, { paddingBottom: listBottomPadding }]}
        onRefresh={refetch}
        refreshing={loadingGroups && groups.length > 0}
        renderItem={({ item }) => (
          <GroupCard
            name={item.name}
            description={item.description}
            memberCount={item.memberCount}
            membersLabel={item.memberCount === 1 ? 'member' : 'members'}
            roleLabel={roleLabel(item.myRole)}
            onPress={() =>
              router.push({ pathname: '/group/[id]', params: { id: item.id } })
            }
          />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            {showCreate && (
              <CardShell backgroundColor={colors.foreground} radius={20} padding={16} borderWidth={0}>
                <View style={styles.createCardContent}>
                <Input
                  placeholder={t('createModal.namePlaceholder')}
                  value={groupName}
                  onChangeText={setGroupName}
                  autoCapitalize="words"
                  maxLength={GROUP_NAME_MAX_LENGTH}
                />
                <Input
                  placeholder={t('createModal.descriptionPlaceholder')}
                  value={groupDescription}
                  onChangeText={setGroupDescription}
                  maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
                />
                {createError && (
                  <Text style={[styles.errorText, { color: colors.error }]}>{createError}</Text>
                )}
                <Button
                  label={t('createModal.submit')}
                  onPress={handleCreate}
                  loading={creating}
                />
                <Button
                  variant="secondary"
                  label={t('createModal.cancel')}
                  onPress={() => {
                    setShowCreate(false);
                    setCreateError(null);
                  }}
                  disabled={creating}
                />
                </View>
              </CardShell>
            )}

            {!showCreate && (
              <Button
                label={t('create')}
                onPress={() => setShowCreate(true)}
              />
            )}

            {invites.length > 0 && (
              <View style={styles.invitesSection}>
                <SectionHeader title={t('invites.title')} />
                {invites.map((invite) => {
                  const relative = toRelativeTime(invite.createdAt);
                  return (
                    <NotificationCard
                      key={invite.id}
                      title={invite.groupName}
                      body={t('invites.from', { sender: invite.sender.username })}
                      timeLabel={tNotifications(`time.${relative.unit}`, { count: relative.value })}
                      accentColor={colors.info}
                      icon={Users}
                      actions={{
                        acceptLabel: t('invites.accept'),
                        rejectLabel: t('invites.reject'),
                        onAccept: () => handleAnswer(invite.id, acceptInvite),
                        onReject: () => handleAnswer(invite.id, rejectInvite),
                        disabled: answeringId === invite.id,
                      }}
                    />
                  );
                })}
              </View>
            )}

            {showSkeleton &&
              Array.from({ length: SKELETON_COUNT }).map((_, i) => (
                <ListCardSkeleton key={i} colorScheme={colorScheme} />
              ))}
          </View>
        }
        ListEmptyComponent={
          showSkeleton ? null : (
            <EmptyState
              title={groupsError ? t('error') : t('empty.title')}
              subtitle={groupsError ? undefined : t('empty.subtitle')}
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.two + Spacing.one,
  },
  header: {
    gap: Spacing.two + Spacing.one,
  },
  invitesSection: {
    gap: Spacing.two,
  },
  createCardContent: {
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
