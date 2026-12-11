import { prisma } from '../../builder';

// Per ogni userItemId: se non è più raggiungibile da nessuna lista ancora in groupList.memberLists,
// cancella il suo GroupItem_UserItem per quella groupListId. Il GroupItem non viene mai toccato qui
// (anche se resta a 0 link) — lo cancella solo l'admin con deleteGroupItem, a parte.
//
// Niente `$transaction` con callback: il pooler Supabase in transaction-mode non le supporta (vedi
// builder.ts). Va chiamato DOPO che il chiamante ha già committato il suo disconnect/rimozione
// (scollegamento già visibile a questa query, essendo un passo sequenziale, non annidato in quella
// transazione) — è idempotente, quindi un fallimento qui si auto-ripara al prossimo trigger sulla
// stessa GroupList.
export async function cleanupOrphanedGroupItemLinks(groupListId: string, userItemIds: string[]): Promise<void> {
  if (userItemIds.length === 0) return;

  const stillReachable = await prisma.list_UserItem.findMany({
    where: {
      userItemId: { in: userItemIds },
      list: { groupLists: { some: { id: groupListId } } },
    },
    select: { userItemId: true },
  });
  const reachableIds = new Set(stillReachable.map((l) => l.userItemId));
  const orphanedIds = userItemIds.filter((id) => !reachableIds.has(id));
  if (orphanedIds.length === 0) return;

  await prisma.groupItem_UserItem.deleteMany({
    where: { groupListId, userItemId: { in: orphanedIds } },
  });
}
