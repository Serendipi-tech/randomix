import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/constants/theme';
import { useAppTheme } from '@/utils/useAppTheme';
import { getLucideIcon } from '@/utils/lucideIconRegistry';
import { CardShell } from '@/components/cards/CardShell';
import { StatusBadge } from '@/components/atoms/StatusBadge';
import { Rating } from '@/components/atoms/Rating';
import { TagList } from '@/components/molecules/TagList';
import { ItemCardDetails, type ItemCardDetailsProps } from '@/components/organisms/ItemCardDetails';

type ThemeColors = (typeof Colors)[keyof typeof Colors];

type ItemTag = { name: string; color: string };

type ItemCardProps = {
  title: string;
  category?: string;
  /** Nome export Lucide (es. "Book") della categoria: se presente, mostrato accanto al testo. */
  categoryIcon?: string;
  status?: string;
  /** Colore del badge di stato già risolto; se assente, dedotto dal nome dello stato. */
  statusColor?: string;
  imageUri?: string;
  rating?: number;
  tags?: ItemTag[];
  /** Etichetta neutra accanto alla categoria (es. "collegato a 3"): alternativa a `status` quando
   *  non c'è un concetto di stato personale, solo testo senza pallino colorato. */
  badge?: string;
  /** Dati/azioni del bottomsheet di dettaglio: se presente, il tap sulla card lo apre SEMPRE. */
  detail?: Omit<ItemCardDetailsProps, 'visible' | 'onClose'>;
  /** Tap alternativo quando la card non ha un dettaglio (es. anteprima statica). */
  onPress?: () => void;
};

const IMAGE_WIDTH = 72;
const TITLE_HEIGHT = 44;

// Mappa neutra nome-stato -> colore del tema, nessun enum di dominio: fallback su info
function resolveStatusColor(status: string, colors: ThemeColors): string {
  const map: Record<string, string> = {
    NOT_STARTED: colors.border,
    IN_PROGRESS: colors.info,
    COMPLETED: colors.success,
    DRAFT: colors.border,
    FAILED: colors.error,
  };
  return map[status.toUpperCase()] ?? colors.info;
}

/** Card di item: categoria + stato, titolo ad altezza fissa e footer con tag e rating (stella frazionaria + valore).
 *  Colonna immagine full-bleed a destra solo se c'è `imageUri` (altrimenti nessuna immagine). Shell condivisa (CardShell); tap gestito dal chiamante. */
export function ItemCard({
  title,
  category,
  categoryIcon,
  status,
  statusColor,
  imageUri,
  rating,
  tags,
  badge,
  detail,
  onPress,
}: ItemCardProps) {
  const { colorScheme } = useAppTheme();
  const colors = Colors[colorScheme];
  const [detailOpen, setDetailOpen] = useState(false);
  const [ratingEditorVisible, setRatingEditorVisible] = useState(false);
  // getLucideIcon legge da una mappa statica fissata all'import (ICON_REGISTRY): non crea mai un
  // componente nuovo, è un falso positivo della regola (soppresso dove l'uso JSX viene segnalato, poco sotto).
  const CategoryIcon = categoryIcon ? getLucideIcon(categoryIcon) : undefined;

  const hasFooter = (tags && tags.length > 0) || rating !== undefined;
  // Regola fissa: con un dettaglio il tap apre sempre il bottomsheet; altrimenti resta il tap del chiamante
  const handlePress = detail ? () => setDetailOpen(true) : onPress;

  return (
    <>
      <CardShell onPress={handlePress}>
      {/* Margine negativo per annullare il padding del guscio e ottenere il layout full-bleed */}
      <View style={styles.fullBleed}>
        <View style={[styles.body, !imageUri && styles.bodyNoImage]}>
          <View style={styles.topGroup}>
            <View style={styles.header}>
              {category && (
                <View style={styles.categoryGroup}>
                  {/* eslint-disable-next-line react-hooks/static-components -- vedi commento sopra */}
                  {CategoryIcon && <CategoryIcon size={13} color={colors.textColor} />}
                  <Text style={[styles.category, { color: colors.textColor }]} numberOfLines={1}>
                    {category}
                  </Text>
                </View>
              )}
              {status && <StatusBadge label={status} color={statusColor ?? resolveStatusColor(status, colors)} />}
              {!status && badge && (
                <Text style={[styles.badge, { color: colors.textColor }]} numberOfLines={1}>
                  {badge}
                </Text>
              )}
            </View>

            <View style={styles.titleWrap}>
              <Text style={[styles.title, { color: colors.textColor }]} numberOfLines={2} ellipsizeMode="tail">
                {title}
              </Text>
            </View>
          </View>

          {hasFooter && (
            <View style={styles.footer}>
              {tags && tags.length > 0 && (
                <View style={styles.tags}>
                  <TagList tags={tags} />
                </View>
              )}
              {rating !== undefined && (
                <Rating variant="compact" value={rating} color={colors.warning} inactiveColor={colors.border} />
              )}
            </View>
          )}
        </View>

        {/* Colonna immagine solo se c'è una cover reale: niente placeholder */}
        {imageUri && (
          <View style={styles.imageWrap}>
            <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
          </View>
        )}
      </View>
      </CardShell>

      {detail && (
        <ItemCardDetails
          visible={detailOpen}
          onClose={() => setDetailOpen(false)}
          {...detail}
          ratingEditorVisible={ratingEditorVisible}
          onRatingEditorVisibleChange={setRatingEditorVisible}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fullBleed: {
    margin: -16,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingLeft: 16,
  },
  // senza colonna immagine il testo ha bisogno del padding destro (come showcase-colors)
  bodyNoImage: {
    paddingRight: 16,
  },
  topGroup: {
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  categoryGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  category: {
    fontSize: 14,
    opacity: 0.7,
    flexShrink: 1,
  },
  badge: {
    fontSize: 14,
    opacity: 0.6,
  },
  titleWrap: {
    height: TITLE_HEIGHT,
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
    fontSize: 17,
    lineHeight: 22,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  tags: {
    flex: 1,
  },
  imageWrap: {
    width: IMAGE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
