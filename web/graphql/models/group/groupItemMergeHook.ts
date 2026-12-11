import { Prisma } from '../../../prisma/generated/prisma/client';
import { prisma } from '../../builder';
import { nameSimilarity, GROUP_ITEM_MERGE_THRESHOLD } from '../../../src/lib/itemSimilarity';

interface UserItemForMerge {
  id: string;
  name: string;
  categoryId: string;
  userId: string;
}

// Innescato da addListToGroupList (bulk, all'importazione) e addItemToList (singolo, per ogni
// GroupList in cui la lista è già condivisa) — stessa logica di matching. Idempotente: se lo
// User_Item è già linkato a un GroupItem di questa groupListId non fa nulla, un'importazione o un
// innesco ripetuto non crea doppioni.
export async function linkOrCreateGroupItem(groupListId: string, userItem: UserItemForMerge): Promise<void> {
  const existingLink = await prisma.groupItem_UserItem.findUnique({
    where: { userItemId_groupListId: { userItemId: userItem.id, groupListId } },
  });
  if (existingLink) return;

  // candidati: stessa categoria, escludendo quelli già linkati a un User_Item dello stesso utente
  // (due item diversi della stessa persona non vanno mai fusi tra loro, vedi §2.1 del piano)
  const candidates = await prisma.groupItem.findMany({
    where: {
      groupListId,
      categoryId: userItem.categoryId,
      userItemLinks: { none: { userItem: { userId: userItem.userId } } },
    },
    select: { id: true, name: true },
  });

  let bestMatchId: string | null = null;
  let bestScore = 0;
  for (const candidate of candidates) {
    const score = nameSimilarity(userItem.name, candidate.name);
    if (score >= GROUP_ITEM_MERGE_THRESHOLD && score > bestScore) {
      bestScore = score;
      bestMatchId = candidate.id;
    }
  }

  try {
    if (bestMatchId) {
      // link verso il candidato esistente: operazione singola, atomica di per sé
      await prisma.groupItem_UserItem.create({
        data: { groupItemId: bestMatchId, groupListId, userItemId: userItem.id },
      });
    } else {
      // nessun candidato: GroupItem nuovo + suo primo link, create annidata in un'unica query
      await prisma.groupItem.create({
        data: {
          groupListId,
          name: userItem.name,
          categoryId: userItem.categoryId,
          userItemLinks: { create: { userItemId: userItem.id } },
        },
      });
    }
  } catch (e) {
    // import concorrente che ha già fatto lo stesso lavoro: ignora in silenzio, non è un errore
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return;
    throw e;
  }
}
