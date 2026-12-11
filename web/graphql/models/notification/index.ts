import type { Notification, User } from '../../../prisma/generated/prisma/client';
import { builder } from '../../builder';
import { NotificationTypeEnum } from '../../enum';
import { PublicUserRef } from '../friendship/index';

export type NotificationShape = Notification & { sender: User | null; group: { name: string } | null };

export const NotificationRef = builder.objectRef<NotificationShape>('Notification');

NotificationRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    title: t.exposeString('title'),
    body: t.exposeString('body', { nullable: true }),
    notificationType: t.field({ type: NotificationTypeEnum, resolve: (n) => n.notificationType }),
    markedAsRead: t.exposeBoolean('markedAsRead'),
    sender: t.field({ type: PublicUserRef, nullable: true, resolve: (n) => n.sender }),
    groupId: t.exposeID('groupId', { nullable: true }),
    groupListId: t.exposeID('groupListId', { nullable: true }),
    // deep-link verso il gruppo dal feed notifiche di gruppo (sorteggio accettato), vedi
    // docs/PLANES/gruppi-randomizzatore.md §D2 — serve il nome perché il feed mobile non lo conosce
    groupName: t.field({ type: 'String', nullable: true, resolve: (n) => n.group?.name ?? null }),
    createdAt: t.field({ type: 'DateTime', resolve: (n) => n.createdAt }),
  }),
});
