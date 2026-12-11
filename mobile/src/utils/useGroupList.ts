import { useMutation, useQuery } from '@apollo/client';
import { GroupMutations, GroupQueries } from '@randomix/graphql-schema';

const { GROUP_LIST_SHARED_LIST_IDS } = GroupQueries;
const { ADD_LIST_TO_GROUP_LIST, REMOVE_LIST_FROM_GROUP_LIST } = GroupMutations;

// Il pool unificato di item del gruppo (GroupItem) vive in useGroupItems.ts; il sorteggio di
// gruppo in useGroupDraw.ts (vedi docs/PLANES/gruppi-randomizzatore.md).

export function useGroupListSharedListIds(groupListId: string) {
  const { data, loading, error } = useQuery<{ groupListSharedListIds: string[] }>(
    GROUP_LIST_SHARED_LIST_IDS,
    { variables: { groupListId }, fetchPolicy: 'cache-and-network' },
  );

  return { sharedIds: data?.groupListSharedListIds ?? [], loading, error: error ?? null };
}

export function useGroupListManage(groupListId: string) {
  // GroupListItems va ricaricata: aggiungere/togliere una lista fa entrare/uscire i suoi item dal
  // pool di gruppo (hook di merge/pulizia lato resolver, vedi docs/PLANES/gruppi.md §1-2 Fase B).
  const refetchQueries = ['GroupDetail', 'GroupListItems', 'GroupListSharedListIds'];

  const [addMutate, { loading: adding }] = useMutation(ADD_LIST_TO_GROUP_LIST, { refetchQueries });
  const [removeMutate, { loading: removing }] = useMutation(REMOVE_LIST_FROM_GROUP_LIST, {
    refetchQueries,
  });

  const addList = (listId: string) => addMutate({ variables: { groupListId, listId } });
  const removeList = (listId: string) => removeMutate({ variables: { groupListId, listId } });

  return { addList, adding, removeList, removing };
}
