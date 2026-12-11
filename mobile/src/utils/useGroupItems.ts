import { useMutation, useQuery } from '@apollo/client';
import { GroupMutations, GroupQueries } from '@randomix/graphql-schema';

const { GROUP_LIST_ITEMS } = GroupQueries;
const { CREATE_GROUP_ITEM, DELETE_GROUP_ITEM, RELINK_USER_ITEM } = GroupMutations;

export interface GroupItemLink {
  userItemId: string;
  name: string;
  owner: { id: string; username: string; avatarUrl: string | null };
}

export interface GroupItem {
  id: string;
  name: string;
  description: string | null;
  category: { id: string; name: string; nameEn: string | null; icon: string };
  userItemLinks: GroupItemLink[];
  count: number;
  skippedCount: number;
  acceptedCount: number;
  lastAcceptedAt: string | null;
  lastAcceptedBy: { id: string; username: string; avatarUrl: string | null } | null;
}

interface GroupListItemsQuery {
  groupListItems: GroupItem[];
}

export function useGroupItems(groupListId: string) {
  const { data, loading, error } = useQuery<GroupListItemsQuery>(GROUP_LIST_ITEMS, {
    variables: { groupListId },
    fetchPolicy: 'cache-and-network',
  });

  const items = data?.groupListItems ?? [];
  // ultimo sorteggio accettato in evidenza, vedi docs/PLANES/gruppi-randomizzatore.md §D5 — solo
  // l'ultimo, nessuno storico completo
  const lastAccepted = items.reduce<GroupItem | null>((latest, item) => {
    if (!item.lastAcceptedAt) return latest;
    if (!latest || item.lastAcceptedAt > latest.lastAcceptedAt!) return item;
    return latest;
  }, null);

  return { items, lastAccepted, loading, error: error ?? null };
}

export interface CreateGroupItemInput {
  groupListId: string;
  name: string;
  categoryId: string;
  description?: string | null;
}

export function useGroupItemMutations(groupListId: string) {
  const refetchQueries = ['GroupListItems'];

  const [createMutation, { loading: creating, error: createError }] = useMutation<{ createGroupItem: GroupItem }>(
    CREATE_GROUP_ITEM,
    { refetchQueries },
  );
  const [deleteMutation, { loading: deleting, error: deleteError }] = useMutation(DELETE_GROUP_ITEM, {
    refetchQueries,
  });
  const [relinkMutation, { loading: relinking, error: relinkError }] = useMutation<{ relinkUserItem: GroupItem }>(
    RELINK_USER_ITEM,
    { refetchQueries },
  );

  const createGroupItem = async (input: CreateGroupItemInput) => {
    const { data } = await createMutation({ variables: input });
    return data?.createGroupItem.id ?? null;
  };

  const deleteGroupItem = async (groupItemId: string) => {
    await deleteMutation({ variables: { groupItemId } });
  };

  // targetGroupItemId assente = scorporo (il resolver crea un GroupItem a sé per userItemId)
  const relinkUserItem = async (userItemId: string, targetGroupItemId?: string) => {
    await relinkMutation({ variables: { userItemId, groupListId, targetGroupItemId: targetGroupItemId ?? null } });
  };

  return {
    createGroupItem,
    creating,
    deleteGroupItem,
    deleting,
    relinkUserItem,
    relinking,
    error: createError ?? deleteError ?? relinkError ?? null,
  };
}
