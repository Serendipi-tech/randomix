import { GraphQLError } from 'graphql';
import { builder, prisma } from '../../builder';
import { cleanupOrphanedGroupItemLinks } from '../group/groupItemCleanup';
import { getActiveMembership } from '../membership/limitations';
import './index';

const CreateListInput = builder.inputType('CreateListInput', {
  fields: (t) => ({
    name: t.string({ required: true }),
    icon: t.string({ required: true }),
    color: t.string({ required: true }),
    description: t.string({ required: false }),
    isHidden: t.boolean({ required: false }),
    categoryIds: t.idList({ required: false }),
  }),
});

const UpdateListInput = builder.inputType('UpdateListInput', {
  fields: (t) => ({
    name: t.string({ required: false }),
    icon: t.string({ required: false }),
    color: t.string({ required: false }),
    description: t.string({ required: false }),
    isHidden: t.boolean({ required: false }),
    categoryIds: t.idList({ required: false }),
  }),
});

const NAME_MAX_LENGTH = 20;
const DESCRIPTION_MAX_LENGTH = 100;

function requireAuth(userId: string | null): asserts userId is string {
  if (!userId) {
    throw new GraphQLError('Non autenticato.', { extensions: { code: 'UNAUTHENTICATED' } });
  }
}

function validateListFields(name: string | null | undefined, description: string | null | undefined) {
  if (name != null && name.trim().length > NAME_MAX_LENGTH) {
    throw new GraphQLError(`Il nome non può superare i ${NAME_MAX_LENGTH} caratteri.`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
  if (description != null && description.length > DESCRIPTION_MAX_LENGTH) {
    throw new GraphQLError(`La descrizione non può superare i ${DESCRIPTION_MAX_LENGTH} caratteri.`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
}

// verifica il limite maxLists del piano attivo prima di creare una nuova lista
async function checkMaxListsLimit(userId: string) {
  const limitations = await getActiveMembership(userId);
  if (limitations?.maxLists == null) return;

  const listsCount = await prisma.list.count({ where: { userId } });
  if (listsCount >= limitations.maxLists) {
    throw new GraphQLError('Hai raggiunto il numero massimo di liste consentite dal tuo piano.', {
      extensions: { code: 'LIMIT_REACHED' },
    });
  }
}

// la lista deve esistere ed essere dell'utente, altrimenti NOT_FOUND
async function requireOwnedList(listId: string, userId: string) {
  const list = await prisma.list.findFirst({ where: { id: listId, userId } });
  if (!list) {
    throw new GraphQLError('Lista non trovata.', { extensions: { code: 'NOT_FOUND' } });
  }
  return list;
}

builder.mutationField('createList', (t) =>
  t.prismaField({
    type: 'List',
    args: { input: t.arg({ type: CreateListInput, required: true }) },
    resolve: async (query, _root, { input }, ctx) => {
      requireAuth(ctx.userId);
      validateListFields(input.name, input.description);
      await checkMaxListsLimit(ctx.userId);
      return prisma.list.create({
        ...query,
        data: {
          name: input.name.trim(),
          icon: input.icon,
          color: input.color,
          description: input.description ?? null,
          isHidden: input.isHidden ?? false,
          userId: ctx.userId,
          ...(input.categoryIds?.length && {
            categories: { connect: input.categoryIds.map((id) => ({ id: String(id) })) },
          }),
        },
      });
    },
  }),
);

builder.mutationField('updateList', (t) =>
  t.prismaField({
    type: 'List',
    args: {
      id: t.arg.id({ required: true }),
      input: t.arg({ type: UpdateListInput, required: true }),
    },
    resolve: async (query, _root, { id, input }, ctx) => {
      requireAuth(ctx.userId);
      await requireOwnedList(String(id), ctx.userId);
      validateListFields(input.name, input.description);
      return prisma.list.update({
        ...query,
        where: { id: String(id) },
        data: {
          ...(input.name != null && { name: input.name.trim() }),
          ...(input.icon != null && { icon: input.icon }),
          ...(input.color != null && { color: input.color }),
          ...(input.description !== undefined && { description: input.description }),
          ...(input.isHidden != null && { isHidden: input.isHidden }),
          ...(input.categoryIds && {
            categories: { set: input.categoryIds.map((catId) => ({ id: String(catId) })) },
          }),
        },
      });
    },
  }),
);

builder.mutationField('deleteList', (t) =>
  t.boolean({
    args: { id: t.arg.id({ required: true }) },
    resolve: async (_root, { id }, ctx) => {
      requireAuth(ctx.userId);
      const listId = String(id);
      await requireOwnedList(listId, ctx.userId);

      // GroupList in cui la lista è condivisa e tutti i suoi userItemId, prima della cascade (punto
      // 5.d): la cascade su List_UserItem/memberLists non tocca GroupItem_UserItem, nessuna relazione diretta
      const [sharedGroupLists, listUserItems] = await Promise.all([
        prisma.groupList.findMany({ where: { memberLists: { some: { id: listId } } }, select: { id: true } }),
        prisma.list_UserItem.findMany({ where: { listId }, select: { userItemId: true } }),
      ]);
      const userItemIds = listUserItems.map((l) => l.userItemId);

      await prisma.list.delete({ where: { id: listId } });

      for (const groupList of sharedGroupLists) {
        await cleanupOrphanedGroupItemLinks(groupList.id, userItemIds);
      }
      return true;
    },
  }),
);
