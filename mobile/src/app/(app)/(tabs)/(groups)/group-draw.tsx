import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Colors, Spacing } from '@/constants/theme';
import { hexToRgba } from '@/utils/color';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { RadialBackground } from '@/components/molecules/radial-background';
import { Button } from '@/components/atoms/Button';
import { PageHeader } from '@/components/molecules/PageHeader';
import { StickerShape } from '@/components/atoms/sticker-shape';
import { useGroupDraw } from '@/utils/useGroupDraw';
import { useNavbarClearance } from '@/utils/useNavbarClearance';
import type { GroupItem } from '@/utils/useGroupItems';

// Mirror di draw.tsx (randomizer/liste personali) adattato a GroupItem: niente rating/tag
// personali, badge "N membri" al loro posto. Schermata dedicata, non riuso di draw.tsx — vive in
// (groups) invece di (home), vedi docs/PLANES/gruppi-randomizzatore.md §D4.
export default function GroupDrawScreen() {
  const { t } = useTranslation('groups');
  const colorScheme: 'light' | 'dark' = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[colorScheme];
  const router = useRouter();
  const actionsBottomPadding = useNavbarClearance();

  const { groupListId, groupListColor } = useLocalSearchParams<{
    groupListId: string;
    groupListName?: string;
    groupListColor?: string;
  }>();
  const { draw, accept, drawing, accepting } = useGroupDraw();

  const [entry, setEntry] = useState<GroupItem | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);

  const runDraw = async (previousEntryId?: string) => {
    setDrawError(null);
    try {
      const result = await draw(groupListId, previousEntryId);
      setEntry(result);
    } catch (e) {
      setDrawError((e as Error).message);
    }
  };

  // prima estrazione all'apertura della schermata
  useEffect(() => {
    runDraw();
  }, []);

  const handleAccept = async () => {
    if (!entry) return;
    try {
      await accept(entry.id);
      setAccepted(true);
    } catch (e) {
      setDrawError((e as Error).message);
    }
  };

  const accentColor = groupListColor || colors.primary;

  return (
    <SafeAreaView style={styles.safe}>
      <RadialBackground colorScheme={colorScheme} />
      <PageHeader onBack={() => router.back()} />

      <View style={styles.center}>
        <StickerShape variant="star" color={colors.warning} size={22} rotation={-12} style={styles.stickerStar} />
        <StickerShape variant="dot" color={colors.success} size={14} style={styles.stickerDot} />

        {drawError ? (
          <Text style={[styles.errorTitle, { color: colors.textColor }]}>{drawError}</Text>
        ) : entry ? (
          <Animated.View key={entry.id} entering={ZoomIn.springify().damping(14)}>
            <View style={styles.card}>
              <LinearGradient
                colors={[accentColor, colors.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryLabel}>{entry.category.name}</Text>
              </View>
              <Text style={styles.itemName}>{entry.name}</Text>
              {entry.userItemLinks.length > 1 && (
                <Text style={styles.membersBadge}>
                  {t('groupList.itemLinkedCount', { count: entry.userItemLinks.length })}
                </Text>
              )}
              {accepted && <Text style={styles.acceptedText}>{t('groupList.accepted')}</Text>}
            </View>
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.actions, { paddingBottom: actionsBottomPadding }]}>
        {accepted ? (
          <Button
            label={t('groupList.backToList')}
            onPress={() => router.back()}
          />
        ) : (
          <>
            <Button
              label={t('groupList.accept')}
              onPress={handleAccept}
              loading={accepting}
              disabled={!entry || drawing}
            />
            <Button
              variant="secondary"
              label={t('groupList.regenerate')}
              onPress={() => runDraw(entry?.id)}
              loading={drawing}
              disabled={!entry && !drawError}
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  stickerStar: {
    position: 'absolute',
    top: 30,
    right: 32,
  },
  stickerDot: {
    position: 'absolute',
    bottom: 40,
    left: 28,
  },
  card: {
    alignItems: 'center',
    borderRadius: 28,
    padding: Spacing.five,
    gap: Spacing.three,
    overflow: 'hidden',
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 8,
  },
  categoryBadge: {
    paddingVertical: 4,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: hexToRgba(Colors.dark.textColor, 0.25),
  },
  // 12px consentito solo per i badge
  // Card sempre su gradiente vivido (colore lista + primary): testo chiaro fisso, non il
  // textColor del tema (diventerebbe scuro in light mode, illeggibile sul viola)
  categoryLabel: {
    fontSize: 12,
    color: Colors.dark.textColor,
  },
  itemName: {
    fontSize: 28,
    color: Colors.dark.textColor,
    textAlign: 'center',
  },
  membersBadge: {
    fontSize: 14,
    color: Colors.dark.textColor,
    opacity: 0.85,
  },
  acceptedText: {
    fontSize: 16,
    color: Colors.dark.textColor,
  },
  errorTitle: {
    fontSize: 16,
    textAlign: 'center',
  },
  actions: {
    padding: Spacing.four,
    gap: Spacing.two,
  },
});
