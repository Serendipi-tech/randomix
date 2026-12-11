import { parse } from 'graphql';
import type { DocumentNode } from 'graphql';

export const CREATE_GROUP: DocumentNode = parse(`
  mutation CreateGroup($name: String!, $description: String) {
    createGroup(name: $name, description: $description) {
      id
      name
      description
      ownerId
      members {
        id
        userId
        role
        user {
          id
          username
          avatarUrl
        }
      }
      groupLists {
        id
        name
        icon
        color
        description
        memberListCount
      }
    }
  }
`);

export const UPDATE_GROUP: DocumentNode = parse(`
  mutation UpdateGroup($groupId: ID!, $name: String, $description: String) {
    updateGroup(groupId: $groupId, name: $name, description: $description) {
      id
      name
      description
    }
  }
`);

export const DELETE_GROUP: DocumentNode = parse(`
  mutation DeleteGroup($groupId: ID!) {
    deleteGroup(groupId: $groupId)
  }
`);

export const INVITE_TO_GROUP: DocumentNode = parse(`
  mutation InviteToGroup($groupId: ID!, $userId: ID!) {
    inviteToGroup(groupId: $groupId, userId: $userId)
  }
`);

export const ACCEPT_GROUP_INVITE: DocumentNode = parse(`
  mutation AcceptGroupInvite($notificationId: ID!) {
    acceptGroupInvite(notificationId: $notificationId)
  }
`);

export const REJECT_GROUP_INVITE: DocumentNode = parse(`
  mutation RejectGroupInvite($notificationId: ID!) {
    rejectGroupInvite(notificationId: $notificationId)
  }
`);

export const REVOKE_GROUP_INVITE: DocumentNode = parse(`
  mutation RevokeGroupInvite($groupId: ID!, $userId: ID!) {
    revokeGroupInvite(groupId: $groupId, userId: $userId)
  }
`);

export const LEAVE_GROUP: DocumentNode = parse(`
  mutation LeaveGroup($groupId: ID!) {
    leaveGroup(groupId: $groupId)
  }
`);

export const REMOVE_GROUP_MEMBER: DocumentNode = parse(`
  mutation RemoveGroupMember($groupId: ID!, $userId: ID!) {
    removeGroupMember(groupId: $groupId, userId: $userId)
  }
`);

export const UPDATE_GROUP_MEMBER_ROLE: DocumentNode = parse(`
  mutation UpdateGroupMemberRole($groupId: ID!, $userId: ID!, $role: ROLES_GROUP!) {
    updateGroupMemberRole(groupId: $groupId, userId: $userId, role: $role)
  }
`);

export const CREATE_GROUP_LIST: DocumentNode = parse(`
  mutation CreateGroupList($groupId: ID!, $name: String!, $icon: String!, $color: String!, $description: String) {
    createGroupList(groupId: $groupId, name: $name, icon: $icon, color: $color, description: $description) {
      id
      name
      icon
      color
      description
      memberListCount
    }
  }
`);

export const DELETE_GROUP_LIST: DocumentNode = parse(`
  mutation DeleteGroupList($groupListId: ID!) {
    deleteGroupList(groupListId: $groupListId)
  }
`);

export const ADD_LIST_TO_GROUP_LIST: DocumentNode = parse(`
  mutation AddListToGroupList($groupListId: ID!, $listId: ID!) {
    addListToGroupList(groupListId: $groupListId, listId: $listId)
  }
`);

export const REMOVE_LIST_FROM_GROUP_LIST: DocumentNode = parse(`
  mutation RemoveListFromGroupList($groupListId: ID!, $listId: ID!) {
    removeListFromGroupList(groupListId: $groupListId, listId: $listId)
  }
`);

export const CREATE_GROUP_ITEM: DocumentNode = parse(`
  mutation CreateGroupItem($groupListId: ID!, $name: String!, $categoryId: ID!, $description: String) {
    createGroupItem(groupListId: $groupListId, name: $name, categoryId: $categoryId, description: $description) {
      id
      name
      description
      category {
        id
        name
        nameEn
        icon
      }
      userItemLinks {
        userItemId
        name
        owner {
          id
          username
          avatarUrl
        }
      }
    }
  }
`);

export const DELETE_GROUP_ITEM: DocumentNode = parse(`
  mutation DeleteGroupItem($groupItemId: ID!) {
    deleteGroupItem(groupItemId: $groupItemId)
  }
`);

export const RELINK_USER_ITEM: DocumentNode = parse(`
  mutation RelinkUserItem($userItemId: ID!, $groupListId: ID!, $targetGroupItemId: ID) {
    relinkUserItem(userItemId: $userItemId, groupListId: $groupListId, targetGroupItemId: $targetGroupItemId) {
      id
      name
      description
      category {
        id
        name
        nameEn
        icon
      }
      userItemLinks {
        userItemId
        name
        owner {
          id
          username
          avatarUrl
        }
      }
    }
  }
`);

export const DRAW_FROM_GROUP_LIST: DocumentNode = parse(`
  mutation DrawFromGroupList($groupListId: ID!, $previousEntryId: ID) {
    drawFromGroupList(groupListId: $groupListId, previousEntryId: $previousEntryId) {
      id
      name
      description
      category {
        id
        name
        nameEn
        icon
      }
      userItemLinks {
        userItemId
        name
        owner {
          id
          username
          avatarUrl
        }
      }
      count
      skippedCount
      acceptedCount
      lastAcceptedAt
      lastAcceptedBy {
        id
        username
        avatarUrl
      }
    }
  }
`);

export const ACCEPT_GROUP_DRAW: DocumentNode = parse(`
  mutation AcceptGroupDraw($groupItemId: ID!) {
    acceptGroupDraw(groupItemId: $groupItemId)
  }
`);

export const DISMISS_GROUP_INVITE: DocumentNode = parse(`
  mutation DismissGroupInvite($notificationId: ID!) {
    dismissGroupInvite(notificationId: $notificationId)
  }
`);
