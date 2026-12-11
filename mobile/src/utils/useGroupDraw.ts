import { useMutation } from '@apollo/client';
import { GroupMutations } from '@randomix/graphql-schema';
import type { GroupItem } from './useGroupItems';

const { DRAW_FROM_GROUP_LIST, ACCEPT_GROUP_DRAW } = GroupMutations;

interface DrawFromGroupListMutation {
  drawFromGroupList: GroupItem;
}

export function useGroupDraw() {
  const [drawMutation, { loading: drawing, error: drawError }] =
    useMutation<DrawFromGroupListMutation>(DRAW_FROM_GROUP_LIST);

  // niente ProfileStats: il sorteggio di gruppo non tocca mai i User_Item personali, vedi
  // docs/PLANES/gruppi-randomizzatore.md
  const [acceptMutation, { loading: accepting, error: acceptError }] = useMutation(ACCEPT_GROUP_DRAW, {
    refetchQueries: ['GroupListItems'],
  });

  // previousEntryId presente solo alla rigenerazione: fa scattare +1 skipped sul precedente
  const draw = async (groupListId: string, previousEntryId?: string) => {
    const { data } = await drawMutation({ variables: { groupListId, previousEntryId } });
    return data?.drawFromGroupList ?? null;
  };

  const accept = async (groupItemId: string) => {
    await acceptMutation({ variables: { groupItemId } });
  };

  return {
    draw,
    accept,
    drawing,
    accepting,
    error: drawError ?? acceptError ?? null,
  };
}
