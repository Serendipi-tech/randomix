import { GraphQLError } from 'graphql';
import { Prisma } from '../../../prisma/generated/prisma/client';
import { builder, prisma } from '../../builder';
import { RolesGroupEnum } from '../../enum';
import { enforceRateLimit } from '../../../src/lib/rateLimit';
import { getActiveMembership } from '../membership/limitations';
import { cleanupOrphanedGroupItemLinks } from './groupItemCleanup';
import { linkOrCreateGroupItem } from './groupItemMergeHook';
import { GroupDetailRef, GroupItemRef, GroupListRef } from './index';
import type { GroupItemShape } from './index';

// include/mapper condivisi fra le mutation GroupItem sotto e groupListItems in group.queries.ts
export const groupItemWithLinksInclude = {
  category: true,
  userItemLinks: {
    where: { userItem: { isHidden: false } }, // difesa in profondità, stesso filtro di groupListItems
    include: { userItem: { select: { id: true, name: true, user: true } } },
  },
  lastAcceptedBy: true,
} satisfies Prisma.GroupItemInclude;

type GroupItemWithLinks = Prisma.GroupItemGetPayload<{ include: typeof groupItemWithLinksInclude }>;

export function toGroupItemShape(groupItem: GroupItemWithLinks): GroupItemShape {
  return {
    id: groupItem.id,
    name: groupItem.name,
    description: groupItem.description,
    category: groupItem.category,
    userItemLinks: groupItem.userItemLinks.map((link) => ({
      userItemId: link.userItem.id,
      name: link.userItem.name,
      owner: link.userItem.user,
    })),
    count: groupItem.count,
    skippedCount: groupItem.skippedCount,
    acceptedCount: groupItem.acceptedCount,
    lastAcceptedAt: groupItem.lastAcceptedAt,
    lastAcceptedBy: groupItem.lastAcceptedBy,
  };
}

type GroupRole = 'OWNER' | 'ADMIN' | 'AUTO_CONTRIBUTOR' | 'CONTRIBUTOR' | 'MEMBER';

function requireAuth(userId: string | null): asserts userId is string {
  if (!userId) {
    throw new GraphQLError('Non autenticato.', { extensions: { code: 'UNAUTHENTICATED' } });
  }
}

function requireRole(role: GroupRole, allowed: GroupRole[]): void {
  if (!allowed.includes(role)) {
    throw new GraphQLError('Permessi insufficienti.', { extensions: { code: 'FORBIDDEN' } });
  }
}

// verifica il limite maxGroupsCreatable del piano attivo prima di creare un nuovo gruppo
async function checkMaxGroupsCreatableLimit(userId: string) {
  const limitations = await getActiveMembership(userId);
  if (limitations?.maxGroupsCreatable == null) return;

  const ownedGroupsCount = await prisma.group.count({ where: { ownerId: userId } });
  if (ownedGroupsCount >= limitations.maxGroupsCreatable) {
    throw new GraphQLError('Hai raggiunto il numero massimo di gruppi creabili dal tuo piano.', {
      extensions: { code: 'LIMIT_REACHED' },
    });
  }
}

// verifica il limite maxGroupsJoinable del piano attivo prima di unirsi a un nuovo gruppo
// (le partecipazioni includono anche i gruppi di cui l'utente è owner, via Group_User)
async function checkMaxGroupsJoinableLimit(userId: string) {
  const limitations = await getActiveMembership(userId);
  if (limitations?.maxGroupsJoinable == null) return;

  const joinedGroupsCount = await prisma.group_User.count({ where: { userId } });
  if (joinedGroupsCount >= limitations.maxGroupsJoinable) {
    throw new GraphQLError('Hai raggiunto il numero massimo di gruppi a cui puoi partecipare per il tuo piano.', {
      extensions: { code: 'LIMIT_REACHED' },
    });
  }
}

// Stessi limiti del DB (Group.name @db.VarChar(30), description @db.VarChar(100)): qui l'errore è
// leggibile, lì sarebbe un vincolo di colonna violato
const GROUP_NAME_MAX_LENGTH = 30;
const GROUP_DESCRIPTION_MAX_LENGTH = 100;

function assertGroupText(name: string | null | undefined, description: string | null | undefined) {
  if (name != null && (name.trim().length === 0 || name.trim().length > GROUP_NAME_MAX_LENGTH)) {
    throw new GraphQLError(`Il nome del gruppo può avere al massimo ${GROUP_NAME_MAX_LENGTH} caratteri.`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
  if (description != null && description.trim().length > GROUP_DESCRIPTION_MAX_LENGTH) {
    throw new GraphQLError(
      `La descrizione può avere al massimo ${GROUP_DESCRIPTION_MAX_LENGTH} caratteri.`,
      { extensions: { code: 'BAD_USER_INPUT' } },
    );
  }
}

// ---- CRUD Gruppo ----

builder.mutationField('createGroup', (t) =>
  t.field({
    type: GroupDetailRef,
    args: {
      name: t.arg.string({ required: true }),
      description: t.arg.string({ required: false }),
    },
    resolve: async (_root, { name, description }, ctx) => {
      requireAuth(ctx.userId);
      assertGroupText(name, description);
      await checkMaxGroupsCreatableLimit(ctx.userId);
      const group = await prisma.group.create({
        data: {
          name: name.trim(),
          description: description?.trim() ?? null,
          ownerId: ctx.userId,
          members: { create: { userId: ctx.userId, role: 'OWNER' } },
        },
        include: {
          members: { include: { user: true } },
          groupLists: { include: { _count: { select: { memberLists: true } } } },
        },
      });
      return { ...group, pendingInvites: [] };
    },
  }),
);

builder.mutationField('updateGroup', (t) =>
  t.field({
    type: GroupDetailRef,
    args: {
      groupId: t.arg.id({ required: true }),
      name: t.arg.string({ required: false }),
      description: t.arg.string({ required: false }),
    },
    resolve: async (_root, { groupId, name, description }, ctx) => {
      requireAuth(ctx.userId);
      const id = String(groupId);
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: id, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);
      assertGroupText(name, description);
      const group = await prisma.group.update({
        where: { id },
        data: {
          ...(name != null ? { name: name.trim() } : {}),
          ...(description !== undefined ? { description: description?.trim() ?? null } : {}),
        },
        include: {
          members: { include: { user: true } },
          groupLists: { include: { _count: { select: { memberLists: true } } } },
        },
      });
      return { ...group, pendingInvites: [] };
    },
  }),
);

builder.mutationField('deleteGroup', (t) =>
  t.boolean({
    args: { groupId: t.arg.id({ required: true }) },
    resolve: async (_root, { groupId }, ctx) => {
      requireAuth(ctx.userId);
      const group = await prisma.group.findFirst({ where: { id: String(groupId), ownerId: ctx.userId } });
      if (!group) throw new GraphQLError('Gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
      await prisma.group.delete({ where: { id: group.id } });
      return true;
    },
  }),
);

// ---- Inviti ----

builder.mutationField('inviteToGroup', (t) =>
  t.boolean({
    args: {
      groupId: t.arg.id({ required: true }),
      userId: t.arg.id({ required: true }),
    },
    resolve: async (_root, { groupId, userId }, ctx) => {
      requireAuth(ctx.userId);
      const gId = String(groupId);
      const targetId = String(userId);

      const [membership, friendship, alreadyMember] = await Promise.all([
        prisma.group_User.findUnique({
          where: { groupId_userId: { groupId: gId, userId: ctx.userId } },
        }),
        prisma.friendship.findFirst({
          where: {
            status: 'ACCEPTED',
            OR: [
              { senderId: ctx.userId, receiverId: targetId },
              { senderId: targetId, receiverId: ctx.userId },
            ],
          },
        }),
        prisma.group_User.findUnique({
          where: { groupId_userId: { groupId: gId, userId: targetId } },
        }),
      ]);

      if (!membership) throw new GraphQLError('Gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);
      if (!friendship) throw new GraphQLError('Puoi invitare solo i tuoi amici.', { extensions: { code: 'FORBIDDEN' } });
      if (alreadyMember) throw new GraphQLError("L'utente è già nel gruppo.", { extensions: { code: 'CONFLICT' } });

      const group = await prisma.group.findUnique({ where: { id: gId }, select: { name: true } });
      const existing = await prisma.notification.findUnique({
        where: {
          senderId_receiverId_groupId_notificationType: {
            senderId: ctx.userId, receiverId: targetId, groupId: gId, notificationType: 'GROUP_INVITE',
          },
        },
      });
      if (existing) await prisma.notification.delete({ where: { id: existing.id } });

      await prisma.notification.create({
        data: {
          title: `Invito nel gruppo "${group!.name}"`,
          notificationType: 'GROUP_INVITE',
          senderId: ctx.userId,
          receiverId: targetId,
          groupId: gId,
        },
      });
      return true;
    },
  }),
);

builder.mutationField('acceptGroupInvite', (t) =>
  t.boolean({
    args: { notificationId: t.arg.id({ required: true }) },
    resolve: async (_root, { notificationId }, ctx) => {
      requireAuth(ctx.userId);
      const notif = await prisma.notification.findFirst({
        where: { id: String(notificationId), receiverId: ctx.userId, notificationType: 'GROUP_INVITE' },
      });
      if (!notif?.groupId) throw new GraphQLError('Invito non trovato.', { extensions: { code: 'NOT_FOUND' } });

      const alreadyMember = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: notif.groupId, userId: ctx.userId } },
      });
      if (!alreadyMember) {
        await checkMaxGroupsJoinableLimit(ctx.userId);
        await prisma.group_User.create({
          data: { groupId: notif.groupId, userId: ctx.userId, role: 'MEMBER' },
        });
      }
      await prisma.notification.update({ where: { id: notif.id }, data: { markedAsRead: true } });
      return true;
    },
  }),
);

builder.mutationField('rejectGroupInvite', (t) =>
  t.boolean({
    args: { notificationId: t.arg.id({ required: true }) },
    resolve: async (_root, { notificationId }, ctx) => {
      requireAuth(ctx.userId);
      const notif = await prisma.notification.findFirst({
        where: { id: String(notificationId), receiverId: ctx.userId, notificationType: 'GROUP_INVITE' },
      });
      if (!notif) throw new GraphQLError('Invito non trovato.', { extensions: { code: 'NOT_FOUND' } });
      await prisma.notification.delete({ where: { id: notif.id } });
      return true;
    },
  }),
);

builder.mutationField('revokeGroupInvite', (t) =>
  t.boolean({
    args: {
      groupId: t.arg.id({ required: true }),
      userId: t.arg.id({ required: true }),
    },
    resolve: async (_root, { groupId, userId }, ctx) => {
      requireAuth(ctx.userId);
      const gId = String(groupId);
      const targetId = String(userId);
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: gId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);
      // revoca ogni invito pendente verso l'utente per questo gruppo, da qualsiasi mittente
      await prisma.notification.deleteMany({
        where: {
          groupId: gId,
          receiverId: targetId,
          notificationType: 'GROUP_INVITE',
          markedAsRead: false,
        },
      });
      return true;
    },
  }),
);

// ---- Gestione membri ----

// scollega tutte le liste di userId condivise nelle GroupList di questo gruppo (chi esce/viene
// rimosso smette di contribuire al pool/draw) e pulisce i link orfani risultanti — il GroupItem non
// si cancella mai, solo il collegamento del suo User_Item personale
async function disconnectUserListsFromGroup(groupId: string, userId: string): Promise<void> {
  const sharedLists = await prisma.list.findMany({
    where: { userId, groupLists: { some: { group: { id: groupId } } } },
    select: { id: true, groupLists: { where: { group: { id: groupId } }, select: { id: true } } },
  });

  for (const list of sharedLists) {
    for (const groupList of list.groupLists) {
      await prisma.groupList.update({
        where: { id: groupList.id },
        data: { memberLists: { disconnect: { id: list.id } } },
      });
      const userItemIds = (
        await prisma.list_UserItem.findMany({ where: { listId: list.id }, select: { userItemId: true } })
      ).map((l) => l.userItemId);
      await cleanupOrphanedGroupItemLinks(groupList.id, userItemIds);
    }
  }
}

builder.mutationField('leaveGroup', (t) =>
  t.boolean({
    args: { groupId: t.arg.id({ required: true }) },
    resolve: async (_root, { groupId }, ctx) => {
      requireAuth(ctx.userId);
      const id = String(groupId);
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: id, userId: ctx.userId } },
      });
      if (!membership) {
        throw new GraphQLError('Non sei membro di questo gruppo.', { extensions: { code: 'NOT_FOUND' } });
      }
      if (membership.role === 'OWNER') {
        const memberCount = await prisma.group_User.count({ where: { groupId: id } });
        if (memberCount > 1) {
          throw new GraphQLError('Trasferisci la proprietà prima di uscire.', { extensions: { code: 'FORBIDDEN' } });
        }
        // unico membro: elimina il gruppo
        await prisma.group.delete({ where: { id } });
        return true;
      }
      await disconnectUserListsFromGroup(id, ctx.userId);
      await prisma.group_User.delete({ where: { groupId_userId: { groupId: id, userId: ctx.userId } } });
      return true;
    },
  }),
);

builder.mutationField('removeGroupMember', (t) =>
  t.boolean({
    args: {
      groupId: t.arg.id({ required: true }),
      userId: t.arg.id({ required: true }),
    },
    resolve: async (_root, { groupId, userId }, ctx) => {
      requireAuth(ctx.userId);
      const gId = String(groupId);
      const targetId = String(userId);

      const [myMembership, target] = await Promise.all([
        prisma.group_User.findUnique({ where: { groupId_userId: { groupId: gId, userId: ctx.userId } } }),
        prisma.group_User.findUnique({ where: { groupId_userId: { groupId: gId, userId: targetId } } }),
      ]);

      if (!myMembership) throw new GraphQLError('Gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
      requireRole(myMembership.role, ['OWNER', 'ADMIN']);
      if (!target) throw new GraphQLError('Membro non trovato.', { extensions: { code: 'NOT_FOUND' } });
      if (target.role === 'OWNER') {
        throw new GraphQLError('Non puoi rimuovere il proprietario.', { extensions: { code: 'FORBIDDEN' } });
      }
      await disconnectUserListsFromGroup(gId, targetId);
      await prisma.group_User.delete({ where: { groupId_userId: { groupId: gId, userId: targetId } } });
      return true;
    },
  }),
);

builder.mutationField('updateGroupMemberRole', (t) =>
  t.boolean({
    args: {
      groupId: t.arg.id({ required: true }),
      userId: t.arg.id({ required: true }),
      role: t.arg({ type: RolesGroupEnum, required: true }),
    },
    resolve: async (_root, { groupId, userId, role }, ctx) => {
      requireAuth(ctx.userId);
      const gId = String(groupId);
      const targetId = String(userId);

      const [myMembership, target] = await Promise.all([
        prisma.group_User.findUnique({ where: { groupId_userId: { groupId: gId, userId: ctx.userId } } }),
        prisma.group_User.findUnique({ where: { groupId_userId: { groupId: gId, userId: targetId } } }),
      ]);

      if (!myMembership || myMembership.role !== 'OWNER') {
        throw new GraphQLError('Solo il proprietario può modificare i ruoli.', { extensions: { code: 'FORBIDDEN' } });
      }
      if (!target) throw new GraphQLError('Membro non trovato.', { extensions: { code: 'NOT_FOUND' } });

      // se si trasferisce la proprietà, il vecchio owner diventa ADMIN
      if (role === 'OWNER') {
        await prisma.$transaction([
          prisma.group_User.update({
            where: { groupId_userId: { groupId: gId, userId: ctx.userId } },
            data: { role: 'ADMIN' },
          }),
          prisma.group_User.update({
            where: { groupId_userId: { groupId: gId, userId: targetId } },
            data: { role: 'OWNER' },
          }),
          prisma.group.update({ where: { id: gId }, data: { ownerId: targetId } }),
        ]);
        return true;
      }

      await prisma.group_User.update({
        where: { groupId_userId: { groupId: gId, userId: targetId } },
        data: { role },
      });
      return true;
    },
  }),
);

// ---- GroupList ----

builder.mutationField('createGroupList', (t) =>
  t.field({
    type: GroupListRef,
    args: {
      groupId: t.arg.id({ required: true }),
      name: t.arg.string({ required: true }),
      icon: t.arg.string({ required: true }),
      color: t.arg.string({ required: true }),
      description: t.arg.string({ required: false }),
    },
    resolve: async (_root, { groupId, name, icon, color, description }, ctx) => {
      requireAuth(ctx.userId);
      const gId = String(groupId);
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: gId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);
      return prisma.groupList.create({
        data: {
          groupId: gId,
          creatorId: ctx.userId,
          name: name.trim(),
          icon,
          color,
          description: description?.trim() ?? null,
        },
        include: { _count: { select: { memberLists: true } } },
      });
    },
  }),
);

builder.mutationField('deleteGroupList', (t) =>
  t.boolean({
    args: { groupListId: t.arg.id({ required: true }) },
    resolve: async (_root, { groupListId }, ctx) => {
      requireAuth(ctx.userId);
      const glId = String(groupListId);
      const groupList = await prisma.groupList.findUnique({
        where: { id: glId },
        select: { groupId: true },
      });
      if (!groupList) throw new GraphQLError('Lista gruppo non trovata.', { extensions: { code: 'NOT_FOUND' } });
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: groupList.groupId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Non autorizzato.', { extensions: { code: 'FORBIDDEN' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);
      await prisma.groupList.delete({ where: { id: glId } });
      return true;
    },
  }),
);

builder.mutationField('addListToGroupList', (t) =>
  t.boolean({
    args: {
      groupListId: t.arg.id({ required: true }),
      listId: t.arg.id({ required: true }),
    },
    resolve: async (_root, { groupListId, listId }, ctx) => {
      requireAuth(ctx.userId);
      const glId = String(groupListId);
      const lId = String(listId);

      const groupList = await prisma.groupList.findUnique({
        where: { id: glId },
        select: { groupId: true },
      });
      if (!groupList) throw new GraphQLError('Lista gruppo non trovata.', { extensions: { code: 'NOT_FOUND' } });

      const [membership, list] = await Promise.all([
        prisma.group_User.findUnique({
          where: { groupId_userId: { groupId: groupList.groupId, userId: ctx.userId } },
        }),
        prisma.list.findFirst({ where: { id: lId, userId: ctx.userId } }),
      ]);
      if (!membership) throw new GraphQLError('Non sei membro di questo gruppo.', { extensions: { code: 'FORBIDDEN' } });
      if (!list) throw new GraphQLError('Lista non trovata.', { extensions: { code: 'NOT_FOUND' } });

      await prisma.groupList.update({
        where: { id: glId },
        data: { memberLists: { connect: { id: lId } } },
      });

      // hook di merge/dedup (punto 6.a del piano): un GroupItem per ogni User_Item non isHidden
      // già nella lista appena connessa, con merge automatico sui candidati simili
      const sharedUserItems = await prisma.list_UserItem.findMany({
        where: { listId: lId, userItem: { isHidden: false } },
        select: { userItem: { select: { id: true, name: true, categoryId: true, userId: true } } },
      });
      for (const { userItem } of sharedUserItems) {
        await linkOrCreateGroupItem(glId, userItem);
      }
      return true;
    },
  }),
);

builder.mutationField('removeListFromGroupList', (t) =>
  t.boolean({
    args: {
      groupListId: t.arg.id({ required: true }),
      listId: t.arg.id({ required: true }),
    },
    resolve: async (_root, { groupListId, listId }, ctx) => {
      requireAuth(ctx.userId);
      const glId = String(groupListId);
      const lId = String(listId);

      const groupList = await prisma.groupList.findUnique({
        where: { id: glId },
        select: { groupId: true },
      });
      if (!groupList) throw new GraphQLError('Lista gruppo non trovata.', { extensions: { code: 'NOT_FOUND' } });

      const [membership, list] = await Promise.all([
        prisma.group_User.findUnique({
          where: { groupId_userId: { groupId: groupList.groupId, userId: ctx.userId } },
        }),
        prisma.list.findFirst({ where: { id: lId, userId: ctx.userId } }),
      ]);
      if (!membership) throw new GraphQLError('Non sei membro di questo gruppo.', { extensions: { code: 'FORBIDDEN' } });
      if (!list) throw new GraphQLError('Lista non trovata.', { extensions: { code: 'NOT_FOUND' } });

      await prisma.groupList.update({
        where: { id: glId },
        data: { memberLists: { disconnect: { id: lId } } },
      });

      // pulizia link orfani (punto 5.a del piano): il disconnect sopra è già committato, questa
      // query successiva lo vede già applicato
      const userItemIds = (
        await prisma.list_UserItem.findMany({ where: { listId: lId }, select: { userItemId: true } })
      ).map((l) => l.userItemId);
      await cleanupOrphanedGroupItemLinks(glId, userItemIds);
      return true;
    },
  }),
);

// ---- GroupItem ----

builder.mutationField('createGroupItem', (t) =>
  t.field({
    type: GroupItemRef,
    args: {
      groupListId: t.arg.id({ required: true }),
      name: t.arg.string({ required: true }),
      categoryId: t.arg.id({ required: true }),
      description: t.arg.string({ required: false }),
    },
    resolve: async (_root, { groupListId, name, categoryId, description }, ctx) => {
      requireAuth(ctx.userId);
      const glId = String(groupListId);
      const catId = String(categoryId);

      const groupList = await prisma.groupList.findUnique({ where: { id: glId }, select: { groupId: true } });
      if (!groupList) throw new GraphQLError('Lista gruppo non trovata.', { extensions: { code: 'NOT_FOUND' } });
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: groupList.groupId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Non autorizzato.', { extensions: { code: 'FORBIDDEN' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);

      const category = await prisma.category.findUnique({ where: { id: catId } });
      if (!category) throw new GraphQLError('Categoria non trovata.', { extensions: { code: 'NOT_FOUND' } });

      const created = await prisma.groupItem.create({
        data: {
          groupListId: glId,
          name: name.trim(),
          categoryId: catId,
          description: description?.trim() ?? null,
          creatorId: ctx.userId,
        },
      });
      return {
        id: created.id,
        name: created.name,
        description: created.description,
        category,
        userItemLinks: [],
        count: created.count,
        skippedCount: created.skippedCount,
        acceptedCount: created.acceptedCount,
        lastAcceptedAt: created.lastAcceptedAt,
        lastAcceptedBy: null,
      };
    },
  }),
);

builder.mutationField('deleteGroupItem', (t) =>
  t.boolean({
    args: { groupItemId: t.arg.id({ required: true }) },
    resolve: async (_root, { groupItemId }, ctx) => {
      requireAuth(ctx.userId);
      const giId = String(groupItemId);
      const groupItem = await prisma.groupItem.findUnique({
        where: { id: giId },
        include: { groupList: { select: { groupId: true } }, _count: { select: { userItemLinks: true } } },
      });
      if (!groupItem) throw new GraphQLError('Elemento di gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: groupItem.groupList.groupId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Non autorizzato.', { extensions: { code: 'FORBIDDEN' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);
      if (groupItem._count.userItemLinks > 0) {
        throw new GraphQLError('Scorpora prima i membri collegati.', { extensions: { code: 'CONFLICT' } });
      }
      await prisma.groupItem.delete({ where: { id: giId } });
      return true;
    },
  }),
);

builder.mutationField('relinkUserItem', (t) =>
  t.field({
    type: GroupItemRef,
    args: {
      userItemId: t.arg.id({ required: true }),
      groupListId: t.arg.id({ required: true }),
      targetGroupItemId: t.arg.id({ required: false }),
    },
    resolve: async (_root, { userItemId, groupListId, targetGroupItemId }, ctx) => {
      requireAuth(ctx.userId);
      const uiId = String(userItemId);
      const glId = String(groupListId);

      const groupList = await prisma.groupList.findUnique({ where: { id: glId }, select: { groupId: true } });
      if (!groupList) throw new GraphQLError('Lista gruppo non trovata.', { extensions: { code: 'NOT_FOUND' } });
      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: groupList.groupId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Non autorizzato.', { extensions: { code: 'FORBIDDEN' } });
      requireRole(membership.role, ['OWNER', 'ADMIN']);

      const userItem = await prisma.user_Item.findFirst({
        where: {
          id: uiId,
          isHidden: false,
          lists: { some: { list: { groupLists: { some: { id: glId } } } } },
        },
      });
      if (!userItem) {
        throw new GraphQLError('Elemento non trovato o non condiviso in questo gruppo.', {
          extensions: { code: 'FORBIDDEN' },
        });
      }

      const existingLink = await prisma.groupItem_UserItem.findUnique({
        where: { userItemId_groupListId: { userItemId: uiId, groupListId: glId } },
      });

      // merge manuale: target esplicito
      if (targetGroupItemId) {
        const target = await prisma.groupItem.findFirst({
          where: { id: String(targetGroupItemId), groupListId: glId },
        });
        if (!target) {
          throw new GraphQLError('Elemento di gruppo non trovato.', { extensions: { code: 'NOT_FOUND' } });
        }
        if (target.categoryId !== userItem.categoryId) {
          throw new GraphQLError('Le categorie non corrispondono.', { extensions: { code: 'BAD_USER_INPUT' } });
        }
        try {
          await prisma.$transaction([
            ...(existingLink ? [prisma.groupItem_UserItem.delete({ where: { id: existingLink.id } })] : []),
            prisma.groupItem_UserItem.create({
              data: { groupItemId: target.id, groupListId: glId, userItemId: uiId },
            }),
          ]);
        } catch (e) {
          if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
            throw new GraphQLError('È già agganciato altrove, scorpora prima.', { extensions: { code: 'CONFLICT' } });
          }
          throw e;
        }
        return prisma.groupItem.findUniqueOrThrow({
          where: { id: target.id },
          include: groupItemWithLinksInclude,
        }).then(toGroupItemShape);
      }

      // scorporo: se il GroupItem attuale ha un solo link (il suo), nessuna operazione
      if (existingLink) {
        const siblingCount = await prisma.groupItem_UserItem.count({
          where: { groupItemId: existingLink.groupItemId },
        });
        if (siblingCount === 1) {
          return prisma.groupItem
            .findUniqueOrThrow({ where: { id: existingLink.groupItemId }, include: groupItemWithLinksInclude })
            .then(toGroupItemShape);
        }
      }

      // nessun link, o link condiviso con altri: crea un GroupItem nuovo e standalone
      const ops = [
        ...(existingLink ? [prisma.groupItem_UserItem.delete({ where: { id: existingLink.id } })] : []),
        prisma.groupItem.create({
          data: {
            groupListId: glId,
            name: userItem.name,
            categoryId: userItem.categoryId,
            creatorId: ctx.userId,
            userItemLinks: { create: { userItemId: uiId } },
          },
        }),
      ];
      const results = await prisma.$transaction(ops);
      const newGroupItemId = results[results.length - 1].id;
      return prisma.groupItem
        .findUniqueOrThrow({ where: { id: newGroupItemId }, include: groupItemWithLinksInclude })
        .then(toGroupItemShape);
    },
  }),
);

// ---- Draw di gruppo ----
// Pesca da GroupItem (vedi docs/PLANES/gruppi-randomizzatore.md), non più dal vecchio catalogo
// Item condiviso. Mirror concettuale di drawFromList/acceptDraw in randomizer.mutations.ts, ma
// GroupItemRef non è un prismaObject: si passa sempre da toGroupItemShape.

builder.mutationField('drawFromGroupList', (t) =>
  t.field({
    type: GroupItemRef,
    args: {
      groupListId: t.arg.id({ required: true }),
      previousEntryId: t.arg.id({ required: false }),
    },
    resolve: async (_root, { groupListId, previousEntryId }, ctx) => {
      requireAuth(ctx.userId);
      const glId = String(groupListId);

      const groupList = await prisma.groupList.findUnique({
        where: { id: glId },
        select: { groupId: true },
      });
      if (!groupList) throw new GraphQLError('Lista gruppo non trovata.', { extensions: { code: 'NOT_FOUND' } });

      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId: groupList.groupId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Non sei membro.', { extensions: { code: 'FORBIDDEN' } });

      const prevId = previousEntryId ? String(previousEntryId) : undefined;
      const entries = await prisma.groupItem.findMany({
        where: {
          groupListId: glId,
          // evito di riestrarre subito lo stesso elemento
          ...(prevId ? { id: { not: prevId } } : {}),
        },
        select: { id: true },
      });
      if (entries.length === 0) {
        throw new GraphQLError('Nessun elemento estraibile nella lista.', { extensions: { code: 'EMPTY_LIST' } });
      }

      // skipped aumenta SOLO alla rigenerazione, mai su chiusura o abbandono
      if (prevId) {
        await prisma.groupItem.updateMany({
          where: { id: prevId, groupListId: glId },
          data: { skippedCount: { increment: 1 } },
        });
      }

      const drawn = entries[Math.floor(Math.random() * entries.length)];
      return prisma.groupItem
        .update({
          where: { id: drawn.id },
          data: { count: { increment: 1 } },
          include: groupItemWithLinksInclude,
        })
        .then(toGroupItemShape);
    },
  }),
);

builder.mutationField('acceptGroupDraw', (t) =>
  t.boolean({
    args: { groupItemId: t.arg.id({ required: true }) },
    resolve: async (_root, { groupItemId }, ctx) => {
      requireAuth(ctx.userId);
      const giId = String(groupItemId);

      const groupItem = await prisma.groupItem.findUnique({
        where: { id: giId },
        select: { name: true, groupListId: true, groupList: { select: { groupId: true, name: true } } },
      });
      if (!groupItem) throw new GraphQLError('Elemento non trovato.', { extensions: { code: 'NOT_FOUND' } });
      const groupId = groupItem.groupList.groupId;

      const membership = await prisma.group_User.findUnique({
        where: { groupId_userId: { groupId, userId: ctx.userId } },
      });
      if (!membership) throw new GraphQLError('Non sei membro.', { extensions: { code: 'FORBIDDEN' } });

      // freno allo spam: ogni accept notifica tutti gli altri membri, per gruppo non per lista
      await enforceRateLimit(`group-draw-accept:${ctx.userId}:${groupId}`, 5);

      const accepter = await prisma.user.findUniqueOrThrow({
        where: { id: ctx.userId },
        select: { username: true },
      });
      const recipients = await prisma.group_User.findMany({
        where: { groupId, userId: { not: ctx.userId } },
        select: { userId: true },
      });
      const recipientIds = recipients.map((m) => m.userId);
      const title = `${accepter.username} ha accettato "${groupItem.name}" in "${groupItem.groupList.name}"`;

      if (recipientIds.length > 0) {
        await prisma.$transaction([
          prisma.groupItem.update({
            where: { id: giId },
            data: { acceptedCount: { increment: 1 }, lastAcceptedAt: new Date(), lastAcceptedById: ctx.userId },
          }),
          prisma.notification.deleteMany({
            where: { senderId: ctx.userId, receiverId: { in: recipientIds }, groupId, notificationType: 'GROUP_DRAW_ACCEPTED' },
          }),
          prisma.notification.createMany({
            data: recipientIds.map((receiverId) => ({
              title,
              notificationType: 'GROUP_DRAW_ACCEPTED' as const,
              senderId: ctx.userId,
              receiverId,
              groupId,
              groupListId: groupItem.groupListId,
            })),
            skipDuplicates: true, // due accept concorrenti dello stesso utente non devono dare P2002
          }),
        ]);
      } else {
        await prisma.groupItem.update({
          where: { id: giId },
          data: { acceptedCount: { increment: 1 }, lastAcceptedAt: new Date(), lastAcceptedById: ctx.userId },
        });
      }
      return true;
    },
  }),
);

// Toglie dal feed un invito già chiuso: la notifica non serve più, l'eventuale appartenenza al
// gruppo vive in Group_User e resta intatta.
builder.mutationField('dismissGroupInvite', (t) =>
  t.boolean({
    args: { notificationId: t.arg.id({ required: true }) },
    resolve: async (_root, { notificationId }, ctx) => {
      requireAuth(ctx.userId);
      const notification = await prisma.notification.findFirst({
        where: {
          id: String(notificationId),
          receiverId: ctx.userId,
          notificationType: 'GROUP_INVITE',
          markedAsRead: true,
        },
      });
      if (!notification) {
        throw new GraphQLError('Invito non trovato.', { extensions: { code: 'NOT_FOUND' } });
      }
      await prisma.notification.delete({ where: { id: notification.id } });
      return true;
    },
  }),
);
