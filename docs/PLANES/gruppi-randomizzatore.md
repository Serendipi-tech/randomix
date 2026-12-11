# Randomizzatore di gruppo — pesca da `GroupItem`

> Piano a parte da `docs/PLANES/gruppi.md` §3 (vedi lì per il contesto completo di Gruppi).
> Dipendenza: §1-2 di `gruppi.md` (schema `GroupItem`/merge) — **completati**, non ancora committati
> al momento in cui questo piano è scritto.
>
> **v4** — dopo tre giri di revisione indipendente (regola 17 di `docs/metodo-agenti/METODO.md`,
> sei revisori in tutto). v1→v2: chiuse 4 decisioni lasciate aperte. v2→v3: corretti errori
> introdotti dalla correzione (nomi di relazione Prisma, campo esposto sbagliato, filtro che
> escludeva gli item creati a mano, contatore sul modello sbagliato). v3→v4 (questa versione):
> **nessun bloccante trovato nei due revisori del terzo giro** — solo specifiche mancanti
> (query concrete di `acceptGroupDraw`, tipo `PublicUser` inesistente, campo `avatarUrl`, catena
> `groupId`/nome gruppo verso il mobile, parametri della rotta `group-draw.tsx`, dove vive il
> calcolo "ultimo estratto" secondo §4 del `CLAUDE.md`, i18n, blocchi commentati in `gql_crud` da
> riscrivere non solo da "decommentare"). Le fasi e le decisioni D1-D6 restano quelle di v3; qui
> si riempiono i dettagli che un implementatore avrebbe dovuto altrimenti decidere da solo.
>
> **Stato implementazione**: Fasi A-D implementate. `tsc --noEmit` pulito su `web/` e `mobile/`
> (solo residui preesistenti e non collegati). `eslint` pulito su `web/`; su `mobile/` restano solo
> pattern preesistenti non toccati da questo lavoro (`Date.now()` impuro in
> `useNotificationFeed.ts`, già presente su `HEAD`; `setState` nell'effect di avvio in
> `group-draw.tsx`, identico al pattern già tollerato in `draw.tsx`). Non ancora fatta: la
> checklist di verifica manuale qui sotto (richiede sessione multi-utente con dev server attivo).
> Nessun commit ancora creato.

## Contesto

Il draw/accept di gruppo esisteva (`drawFromGroupList`/`acceptGroupDraw`), oggi commentato in
`web/graphql/models/group/group.mutations.ts:739-827`. Pescava da un catalogo `Item` condiviso per
`itemId` — concetto sparito col refactor che ha introdotto `User_Item` personale. Con `GroupItem`
(§1-2 di `gruppi.md`) il ridisegno è diretto: un `GroupItem` = una riga sorteggiabile, niente più
deduplica a runtime.

**Pattern di riferimento per il backend**: `web/graphql/models/randomizer/randomizer.mutations.ts`
(`drawFromList`/`acceptDraw` su `List_UserItem`). **Non riusabile alla lettera**: quel pattern usa
`t.prismaField` perché `List_UserItem` è un `prismaObject`; `GroupItemRef` è invece un
`objectRef<GroupItemShape>` manuale (`web/graphql/models/group/index.ts:160-177`) — i resolver
devono restituire `GroupItemShape` via `toGroupItemShape()` (`group.mutations.ts:19-31`).

**Pattern di riferimento per il mobile**: `mobile/src/utils/useListDraw.ts` + schermata
`mobile/src/app/(app)/(tabs)/(home)/draw.tsx`. **Non riusabile come schermata condivisa** (D4):
vive nello stack `(home)`, tipizzata su `ListItemEntry`.

`GroupItem` ha già i contatori `count`/`skippedCount`/`acceptedCount` (da §1-2), presenti nel
record Prisma ma non esposti in GraphQL — vanno aggiunti a `GroupItemShape`, al mapper
`toGroupItemShape()`, **e** al literal costruito a mano in `createGroupItem`
(`group.mutations.ts:594-603` — è l'unico punto costruito a mano: i tre rami di `relinkUserItem`,
righe ~695-730, passano già tutti da `toGroupItemShape`, verificato).

## Decisioni già prese in `gruppi.md` §3 (riportate, non da riaprire)

- Il sorteggio/accettazione di un `GroupItem` resta **solo a livello di gruppo**: non tocca mai i
  `User_Item` personali dei membri. Nessun `refetchQueries: ['ProfileStats']`.
- `autoUpdateItems` resta presente nello schema ma non usato da questo flusso.
- La notifica va a tutti i membri (già deciso in `gruppi.md` §3 punto 2).

## Decisioni chiuse

### D1 — `randomizingRoles`: resta inattivo

Confermato da tre revisori su quattro: nessun resolver usa ruoli diversi da `OWNER`/`ADMIN` per i
permessi di gestione, `createGroup` non inizializza il campo. **Decisione: non toccarlo.** Il draw
è permesso a ogni membro, verificato solo con `Group_User.findUnique` — niente controllo su
`randomizingRoles`.

### D2 — Notifica di accettazione

**Problema originale (v1)**: il vincolo `@@unique([senderId, receiverId, groupId])` su
`Notification` non include `notificationType`. Il pattern "cancella poi crea" di `inviteToGroup`
(`group.mutations.ts:205-219`, nome corretto — non `sendGroupInvite`) cancellerebbe per errore un
`GROUP_INVITE` già accettato (resta in tabella con `markedAsRead=true` per lo storico
`answeredGroupInvites`, `group.queries.ts:119-155`) ogni volta che lo stesso mittente/destinatario/
gruppo genera una notifica di draw, e viceversa.

**Decisione**:

1. Migrare il vincolo a `@@unique([senderId, receiverId, groupId, notificationType])` (via
   `prisma db push`).
2. **Conseguenza da applicare, non solo da schema**: questo cambia il nome della chiave composita
   generata da Prisma da `senderId_receiverId_groupId` a
   `senderId_receiverId_groupId_notificationType`. L'unico punto del codice (fuori da
   `prisma/generated/`) che la usa è `inviteToGroup`
   (`group.mutations.ts:206-207`, `findUnique({ where: { senderId_receiverId_groupId: {...} } })`).
   Va aggiornato a:
   ```
   prisma.notification.findUnique({
     where: {
       senderId_receiverId_groupId_notificationType: {
         senderId: ctx.userId, receiverId: targetId, groupId: gId, notificationType: 'GROUP_INVITE',
       },
     },
   })
   ```
   **Non lasciarlo rompere e poi "correggere" con un `findFirst` senza filtro su `notificationType`**:
   sarebbe lo stesso bug di prima, al contrario (un draw cancellerebbe un invito pendente).
3. Fra due notifiche di draw accettate dallo stesso utente verso lo stesso destinatario nello
   stesso gruppo (ma su `GroupList` diverse), la seconda sovrascrive la prima — scelta consapevole,
   coerente col compromesso già in uso per gli inviti doppi.
4. Nuovo valore enum `GROUP_DRAW_ACCEPTED` in **due** posti:
   - `web/prisma/schema/enum.prisma` (`NOTIFICATION_TYPE`);
   - `web/graphql/enum.ts:21-24` — `NotificationTypeEnum.values` è scritto a mano, non derivato dal
     Prisma enum. Se manca qui, `myNotifications` fallisce la serializzazione per il destinatario.
5. `Notification.groupListId` opzionale + relazione a `GroupList` **con campo inverso**
   (`GroupList.notifications Notification[]`), `onDelete: Cascade` (come `groupId`).
6. **Destinatari**: tutti i `Group_User` del gruppo tranne `ctx.userId`.
7. **Risoluzione di `groupId`/`groupListId`/destinatari/testo, query concrete** (prima della
   transazione, per sapere su cosa agire e cosa scrivere nel titolo):
   ```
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

   await enforceRateLimit(`group-draw-accept:${ctx.userId}:${groupId}`, 5);

   const accepter = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userId }, select: { username: true } });
   const recipients = await prisma.group_User.findMany({
     where: { groupId, userId: { not: ctx.userId } },
     select: { userId: true },
   });
   const recipientIds = recipients.map((m) => m.userId);
   const title = `${accepter.username} ha accettato "${groupItem.name}" in "${groupItem.groupList.name}"`;
   ```
8. **Fan-out, atomico, niente transazione interattiva** (vincolo pooler, `builder.ts:19-20`): un
   singolo `$transaction([...])` in forma array (già usata in `group.mutations.ts:400,683,726`) che
   contiene l'update del contatore **e** `deleteMany`/`createMany` delle notifiche. Se
   `recipientIds` è vuoto (gruppo con un solo membro), `createMany` con `data: []` è un no-op
   valido in Prisma — nessun ramo speciale necessario.
   ```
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
           title, notificationType: 'GROUP_DRAW_ACCEPTED', senderId: ctx.userId, receiverId, groupId, groupListId: groupItem.groupListId,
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
   ```
9. **Mobile, il feed è quello generico, non quello di `GROUP_INVITE`** (che ha query/UI dedicate ed
   è escluso dal feed generico, `notification.queries.ts:19`). Catena completa da aggiornare
   (verificata: `AppNotification`/`RawNotification` copiano i campi uno per uno, non passano
   `groupId` oggi):
   - `NotificationRef` (Fase B sopra) espone anche **`groupName`** (non solo `groupId`):
     `t.field({ type: 'String', nullable: true, resolve: (n) => n.group?.name ?? null })` — richiede
     che la query Prisma dietro `myNotifications` includa `group: { select: { name: true } }`
     (verificare dove vive quella query, probabilmente `notification.queries.ts`, e aggiungere
     l'`include`/`select`: oggi non lo fa per nessun tipo).
   - `mobile/src/utils/useNotifications.ts`: aggiungere `GROUP_DRAW_ACCEPTED` alla union
     `NotificationType` (righe ~7-13) **e** `groupId`/`groupName` sia a `RawNotification` (righe
     ~21-30) sia a `AppNotification` (righe ~32-40), **e** nel punto che costruisce `AppNotification`
     da `RawNotification` (righe ~61-70) — tre punti, non uno solo.
   - `mobile/src/utils/useNotificationFeed.ts`: il filtro "system" (riga ~269, oggi
     `kind === 'notification'` senza altra condizione) deve **escludere**
     `notificationType === 'GROUP_DRAW_ACCEPTED'`; il filtro "groups" (riga ~270, oggi
     `kind.startsWith('groupInvite')`) deve **includerlo**; `fromNotifications` (riga ~173+) deve
     compilare `FeedItem.group = { id: groupId, name: groupName }` per questo tipo (oggi lo fa solo
     per gli inviti, usando dati che per gli inviti arrivano da un'altra query — qui vengono da
     `groupName` appena aggiunto).
   - `mobile/src/app/(app)/(tabs)/notifications.tsx:195-212`: un ramo nel tap-handler che, per
     `notificationType === 'GROUP_DRAW_ACCEPTED'`, segna la notifica come letta (stesso
     comportamento già esistente per gli altri tipi non-SYSTEM al tap) **e poi** naviga a
     `group/[id].tsx` con `groupId`.
   - **`deleteNotification` non va estesa**: nessuna UI mobile la chiama per un tipo diverso da
     `SYSTEM` (si cancella solo da `notification/[id].tsx`, raggiungibile solo per `SYSTEM`) — è
     un cambio lato server senza alcun consumatore, fuori scope per "no unsolicited changes" del
     `CLAUDE.md`. Resta `notificationType: 'SYSTEM'` com'è oggi.
10. **Deep-link**: alla schermata Gruppo (`group/[id].tsx`, via `groupId`), non direttamente alla
   `GroupList` (richiederebbe parametri — `listName`/`canManage` — che una notifica non può
   fornire). `groupListId` resta salvato sulla notifica per un lavoro futuro, non usato oltre al
   testo del titolo (punto 7). Nota: `notifications.tsx` è una tab a sé; il push verso
   `group/[id]` cambia stack — comportamento accettato, lo stesso di qualunque altro deep-link di
   notifica verso un'altra tab in questo progetto.

### D3 — Pool sorteggiabile: tutti i `GroupItem` della `GroupList`, nessun filtro sui link

**Correzione rispetto alla v2**: la v2 proponeva di escludere i `GroupItem` a 0 `userItemLinks`
(orfani dopo una pulizia). Verificato nel codice: `createGroupItem` (`group.mutations.ts:594-603`)
crea il `GroupItem` **sempre** con `userItemLinks: []` — un item creato a mano da OWNER/ADMIN non
acquisisce un link a meno che `relinkUserItem` non ce lo aggiunga poi. Con il filtro della v2,
ogni `GroupItem` creato direttamente sarebbe stato per sempre impossibile da sorteggiare: un
difetto, non un edge case. **Decisione: nessun filtro sui link.** Il pool è semplicemente
`prisma.groupItem.findMany({ where: { groupListId } })` — coerente con "una riga = un elemento
sorteggiabile" già scritto nel Contesto.

**Privacy (`isHidden`), verificato — nessuna azione necessaria**: un revisore ha segnalato il
rischio che il draw esponga nome/proprietario di `User_Item` nascosti. Verificato nel codice
esistente (§1-2, già implementato): l'hook di merge chiama sempre con `isHidden: false` filtrato a
monte (`group.mutations.ts:514`, `item.mutations.ts:107`), e nascondere un item già collegato
cancella sincronamente tutti i suoi `GroupItem_UserItem` (`item.mutations.ts:204-207`, dentro lo
stesso `$transaction` array dell'update). Per invariante, **nessun `User_Item` con
`isHidden=true` può avere un `GroupItem_UserItem` residuo** — `group.queries.ts:213` filtra
comunque per difesa in profondità, non perché ce ne sia bisogno. Nessuna modifica richiesta qui.

### D4 — UI mobile: schermata dedicata, non riuso di `draw.tsx`

Confermato da tutte le revisioni: `draw.tsx` vive nello stack `(home)`, `group-list` in
`(groups)` (navigazione fra tab diversi, `router.back()` incoerente), ed è tipizzata su
`ListItemEntry`. **Decisione**: nuova rotta
`mobile/src/app/(app)/(tabs)/(groups)/group-draw.tsx`, nuovo hook `useGroupDraw.ts` (struttura
analoga a `useListDraw.ts`, nessun import condiviso). Markup copiato e adattato da `draw.tsx`
(stessa identità visiva: card gradiente, categoria, nome), con un badge "N membri" da
`userItemLinks.length` al posto di rating/tag.

### D5 — Evidenza dell'elemento accettato in primo piano (§3 punto 4 di `gruppi.md`)

**Correzione rispetto alla v2**: la v2 esponeva solo `lastAcceptedAt`, ma la card deve mostrare
*chi* ha accettato — serve `lastAcceptedBy` (l'utente), non solo la data.

**Schema** (`group.prisma`): `GroupItem` ha già una relazione senza nome verso `User`
(`creator`, riga ~87-88, inverso `User.groupItemsCreated` in `user.prisma:37`). Aggiungendo una
seconda relazione `GroupItem` → `User`, Prisma richiede che **entrambe** siano nominate:

```prisma
// in GroupItem
creator       User? @relation("GroupItemCreator", fields: [creatorId], references: [id], onDelete: SetNull)
lastAcceptedAt    DateTime?
lastAcceptedById  String?
lastAcceptedBy    User?     @relation("GroupItemLastAcceptedBy", fields: [lastAcceptedById], references: [id], onDelete: SetNull)
```

```prisma
// in User
groupItemsCreated      GroupItem[] @relation("GroupItemCreator")
groupItemsLastAccepted GroupItem[] @relation("GroupItemLastAcceptedBy")
```

**Esposizione, in tutta la catena** (non solo `lastAcceptedAt` come in v2):

- `GroupItemShape`: `lastAcceptedAt: Date | null`, `lastAcceptedBy: User | null` — **non
  `PublicUser`, che non esiste come tipo**: `GroupItemLinkShape.owner` (`group/index.ts:146-148`)
  è già tipizzato `User`, stessa identica forma da riusare qui.
- `GroupItemRef`: espone `lastAcceptedAt` (`DateTime`, nullable) e `lastAcceptedBy`
  (`PublicUserRef`, nullable) — `PublicUserRef` è l'`objectRef<User>` già usato per `owner`
  (`friendship/index.ts:7`), la conversione type→GraphQL-ref è automatica in Pothos.
- `groupItemWithLinksInclude` (`group.mutations.ts:12-15`) **e** l'`include` separato di
  `groupListItems` (`group.queries.ts:210-216` — non condivide la costante, va aggiornato anche
  lì): aggiungere `lastAcceptedBy: true`. Nello stesso passaggio, allineare
  `groupItemWithLinksInclude.userItemLinks` allo stesso filtro
  `where: { userItem: { isHidden: false } }` già presente in `groupListItems:213` — oggi non c'è,
  è innocuo per l'invariante isHidden (vedi D3) ma incoerente avere il filtro in un punto e non
  nell'altro per lo stesso tipo di dato.
- `toGroupItemShape()`: copiare `lastAcceptedAt`/`lastAcceptedBy` dal record.
- `createGroupItem`: il literal manuale aggiunge `count: 0, skippedCount: 0, acceptedCount: 0,
  lastAcceptedAt: null, lastAcceptedBy: null` (un `GroupItem` appena creato non ha mai contatori
  diversi da zero né un'accettazione).
- `gql_crud` (Fase C) e tipo mobile `GroupItem` (Fase D): aggiungere i campi.

La card "ultimo estratto" in `group-list/[groupListId].tsx` mostra nome/avatar di
`lastAcceptedBy` quando `lastAcceptedAt` è il più recente fra i `GroupItem` della lista. Nessuno
storico completo (`GroupList_AcceptedItemHistory` resta disabilitato) — solo l'ultimo. **Il
calcolo "qual è il `GroupItem` con `lastAcceptedAt` più recente" è logica di trasformazione dati,
non va scritto nel componente schermata** (§4 del `CLAUDE.md`: "tutta la logica vive negli
utils/hook"): va esposto da `useGroupItems.ts` come valore derivato (es. un campo
`lastAccepted: GroupItem | null` calcolato dalla lista già caricata), la schermata lo consuma e
basta.

### D6 — `acceptGroupDraw`: freno allo spam

Ogni chiamata genera notifiche verso **tutti gli altri membri** — a differenza del draw personale,
dove `acceptDraw` tocca solo dati dell'utente stesso. **Decisione**: `enforceRateLimit`
(`web/src/lib/rateLimit.ts`, finestra fissa a 15 minuti, non configurabile per chiamata) con chiave
`` `group-draw-accept:${ctx.userId}:${groupId}` `` — **per gruppo, non per `GroupList`** (un gruppo
con N liste non deve permettere N× il limite; lo spam reale è lato destinatari, che sono condivisi
fra tutte le liste dello stesso gruppo). `groupId` è quello **risolto lato server** dalla catena
`groupItem → groupList → group` (l'unico argomento della mutation è `groupItemId`: non c'è un
`groupId`/`groupListId` passato dal client da cui derivare la chiave, quindi non è manipolabile).
Limite: 5 ogni 15 minuti. Accettato che a cavallo di due finestre passino fino a 10 chiamate — non
è un problema di sicurezza, solo un freno al rumore.

## Fasi

### Fase A — Schema (`web/prisma/schema/`)

- `enum.prisma`: nuovo valore `NOTIFICATION_TYPE.GROUP_DRAW_ACCEPTED`.
- `notification.prisma`:
  - `groupListId String?` + relazione a `GroupList` (`onDelete: Cascade`).
  - Vincolo: `@@unique([senderId, receiverId, groupId, notificationType])` (sostituisce l'attuale).
- `group.prisma`:
  - `GroupList.notifications Notification[]` (campo inverso per la relazione sopra).
  - `GroupItem.creator` → nominare `@relation("GroupItemCreator", ...)` (modifica a una relazione
    esistente, necessaria per D5 — vedi sopra per lo snippet esatto).
  - `GroupItem.lastAcceptedAt DateTime?`, `GroupItem.lastAcceptedById String?`,
    `GroupItem.lastAcceptedBy User? @relation("GroupItemLastAcceptedBy", ...)`.
- `user.prisma`:
  - `User.groupItemsCreated` → aggiungere `@relation("GroupItemCreator")`.
  - Nuovo `User.groupItemsLastAccepted GroupItem[] @relation("GroupItemLastAcceptedBy")`.
- Nessuna modifica a `count`/`skippedCount`/`acceptedCount`: già presenti da §1-2.
- Verifica: `npx prisma db push`, poi `npx prisma generate`.

### Fase B — Resolver

- `web/graphql/enum.ts`: aggiungere `'GROUP_DRAW_ACCEPTED'` a `NotificationTypeEnum.values`.
- `web/graphql/models/group/index.ts`:
  - `GroupItemShape`: + `count: number`, `skippedCount: number`, `acceptedCount: number`,
    `lastAcceptedAt: Date | null`, `lastAcceptedBy: User | null`.
  - `GroupItemRef.implement`: esporre i 5 campi.
- `web/graphql/models/group/group.mutations.ts`:
  - `toGroupItemShape()`: copiare i nuovi campi.
  - `groupItemWithLinksInclude`: + `lastAcceptedBy: true`.
  - `createGroupItem`: literal esteso (vedi D5).
  - `inviteToGroup` (righe 206-207): chiave composita rinominata (vedi D2.2) — **obbligatorio per
    `tsc` dopo la Fase A**, non opzionale.
  - `drawFromGroupList(t.field({ type: GroupItemRef, args: { groupListId: ID!, previousEntryId: ID } }))`:
    verifica membership; pool = D3 (nessun filtro sui link), con `id: { not: previousEntryId }`
    quando fornito (mirror esatto di `randomizer.mutations.ts:27-34`, non un'approssimazione); se
    `previousEntryId`: `groupItem.updateMany({ where: { id: previousEntryId, groupListId: glId },
    data: { skippedCount: { increment: 1 } } })` — **su `groupItem`, non su
    `groupItem_UserItem`** (il contatore vive sul primo, `group.prisma:98`); poi
    `groupItem.update({ where: { id: drawn.id }, data: { count: { increment: 1 } },
    include: groupItemWithLinksInclude }).then(toGroupItemShape)` (un `update` con `include`
    restituisce già tutto il necessario — non serve un `findUnique` separato dopo).
  - `acceptGroupDraw(t.boolean({ args: { groupItemId: ID! } }))`: query di risoluzione +
    rate-limit + fan-out atomico, tutto secondo D2.7/D2.8 (snippet completi già scritti lì — non
    ripetuti qui).
- `web/graphql/models/notification/index.ts` (`NotificationRef`): esporre `groupId`,
  `groupListId` **e `groupName`** (D2.9) — quest'ultimo richiede che la query Prisma dietro
  `myNotifications` (in `notification.queries.ts`) includa `group: { select: { name: true } }`,
  non solo gli scalari di `Notification`.
- `deleteNotification` **non va toccata** (D2.9, ultimo punto): resta `notificationType: 'SYSTEM'`.

### Fase C — Client (`packages/graphql-schema/gql_crud/`)

- `group/group.mutations.ts`: righe 178-195 contengono già `DRAW_FROM_GROUP_LIST`/
  `ACCEPT_GROUP_DRAW` **commentati con la vecchia firma** (`previousItemId`, `groupListId`+
  `itemId` — dal draw basato sul catalogo `Item` condiviso, ora sparito). Non "decommentare": 
  **sostituire** quei due blocchi con le nuove definizioni, argomenti coerenti con Fase B
  (`drawFromGroupList(groupListId, previousEntryId)`, `acceptGroupDraw(groupItemId)`).
- Query che restituisce `GroupItem` (`GROUP_LIST_ITEMS` o dove vive): aggiungere
  `count`/`skippedCount`/`acceptedCount`/`lastAcceptedAt`/
  `lastAcceptedBy { id, username, avatarUrl }` — il campo è **`avatarUrl`**, non `avatar` (verificato
  in `gql_crud/group/group.queries.ts:104-108`).
- `notification/notification.queries.ts`: aggiungere `groupId`/`groupListId`/`groupName`.
- `npm run codegen` in `packages/graphql-schema` dopo ogni modifica qui — **richiede il dev server
  di `web/` attivo** (`npm run dev`), la codegen introspeziona lo schema dall'endpoint Next.js in
  esecuzione, non legge i file del resolver direttamente.

### Fase D — Mobile

- `mobile/src/utils/useGroupItems.ts`: estendere il tipo `GroupItem` con i 5 nuovi campi; esporre
  anche `lastAccepted: GroupItem | null` come valore derivato (D5 — il `GroupItem` con
  `lastAcceptedAt` più recente fra quelli caricati, o `null` se nessuno ne ha uno), calcolato qui e
  non nel componente schermata.
- `mobile/src/utils/useGroupDraw.ts` (nuovo, D4): mirror strutturale di `useListDraw.ts`;
  `refetchQueries: ['GroupListItems']` dopo l'accept (non `ProfileStats`).
- `mobile/src/app/(app)/(tabs)/(groups)/group-draw.tsx` (nuovo, D4): riceve `groupListId`,
  `groupListName`, `groupListColor` come parametri di navigazione (mirror di `listId`/`listColor`
  di `draw.tsx`, adattati ai nomi dei campi di `GroupList` invece di `List`); usa
  `useGroupDraw(groupListId)` per pescare/accettare; stesso impianto visivo di `draw.tsx` (card
  gradiente con `groupListColor`, categoria, nome, badge "N membri" da `userItemLinks.length`,
  errore se il pool è vuoto o si esaurisce con lo skip — stesso comportamento ereditato da
  `drawFromList` su una lista con un solo elemento, mostrato con lo stesso pattern di
  `drawError` già in `draw.tsx`); stesso `paddingBottom` per la navbar (§7 del `CLAUDE.md`,
  `useSafeAreaInsets()`) di ogni altra schermata — da applicare qui fin da subito, non come
  correzione successiva.
- `mobile/src/app/(app)/(tabs)/(groups)/group-list/[groupListId].tsx`:
  - rimuovere il commento "Draw di gruppo disabilitato" (righe ~29-31) e il gemello in
    `useGroupList.ts:7`;
  - bottone sorteggio nell'header della sezione "Item del gruppo" (stesso punto dove vive già il
    bottone "+" per `canManage` — qui visibile a ogni membro, non solo a chi gestisce), verso
    `group-draw.tsx` passando `groupListId`/`groupListName`/`groupListColor`, disabilitato se
    `groupItems.length === 0`;
  - card "ultimo estratto" (D5, da `useGroupItems().lastAccepted`) in testa alla sezione, stesso
    componente `CardShell` già usato per le righe `GroupItem` ma con uno stile d'accento che la
    distingua dalla lista sotto (es. bordo/sfondo colorato) — mostra nome dell'elemento e
    nome/avatar di `lastAcceptedBy`, nessun elemento se `lastAccepted` è `null`.
- Chiavi i18n: in `mobile/src/locales/en/groups.json` (è l'unico locale presente nel repo
  nonostante il `CLAUDE.md` descriva `it/` — stessa scelta già fatta nella Fase D di `gruppi.md`
  §1-2) — bottone sorteggio, badge "N membri", card "ultimo estratto", testi della schermata
  `group-draw.tsx` (estrazione/skip/accetta, stesse chiavi semantiche di `draw.tsx` ma namespace
  `groups` invece di `randomizer`).
- `mobile/src/utils/useNotifications.ts`: + `GROUP_DRAW_ACCEPTED` alla union `NotificationType`
  (righe ~7-13) **e** `groupId`/`groupName` sia su `RawNotification` (righe ~21-30) sia su
  `AppNotification` (righe ~32-40) **e** nel punto che da uno costruisce l'altro (righe ~61-70) —
  tre punti distinti, non uno (D2.9).
- `mobile/src/utils/useNotificationFeed.ts`: filtro "system" (riga ~269) esclude il nuovo tipo,
  filtro "groups" (riga ~270) lo include, `fromNotifications` (riga ~173+) compila
  `FeedItem.group = { id: groupId, name: groupName }` per questo tipo (D2.9).
- `mobile/src/app/(app)/(tabs)/notifications.tsx:195-212`: ramo che segna come letta (stesso
  comportamento già esistente per gli altri tipi non-SYSTEM al tap) e naviga a `group/[id].tsx`
  con `groupId`.

## Verifica

- `npx tsc --noEmit` + `npx eslint` su `web/` e `mobile/`.
- `npx prisma db push` + `npx prisma generate` dopo Fase A.
- `npm run codegen` in `packages/graphql-schema` dopo Fase C, con `web/` in `npm run dev` nel
  frattempo (la codegen introspeziona lo schema live, non legge i resolver).
- Manuale, con almeno 3 membri in una `GroupList` con `GroupItem` sia creati manualmente (0 link)
  sia nati da merge (≥1 link — verifica D3: entrambi sorteggiabili):
  - sorteggio, skip (rigenerazione — verifica `skippedCount` incrementato sul `GroupItem`
    precedente, non riestratto subito dopo), accept;
  - su una `GroupList` con un solo `GroupItem`: skip restituisce `EMPTY_LIST` (comportamento
    ereditato da `drawFromList`, non un difetto — verificare solo che la UI lo mostri come errore
    leggibile, non che si rompa);
  - verifica che la notifica arrivi a tutti i membri tranne l'accettante, nel tab "groups" (non
    "system"), con deep-link funzionante verso la schermata Gruppo, e che il nome del gruppo sia
    visibile nel feed (non solo l'id);
  - **scenario reale per D2**: A invita B nel gruppo G, B accetta l'invito; A accetta poi un draw
    nello stesso gruppo G (qualunque destinatario, incluso B); verificare che l'invito accettato
    resti visibile nello storico `answeredGroupInvites` di B (non cancellato dal
    delete-poi-create della notifica di draw) e che `myNotifications` non fallisca per nessun
    destinatario (regressione sull'enum);
  - verifica che accettare più di 5 volte in 15 minuti venga rifiutato (`RATE_LIMITED`), e che il
    limite sia per gruppo (non aggirabile sorteggiando/accettando su `GroupList` diverse dello
    stesso gruppo);
  - verifica che accettare un `groupItemId` inesistente dia `NOT_FOUND`, non un errore generico;
  - verifica che nessun `User_Item` personale venga toccato dall'accept;
  - verifica che un membro uscito dal gruppo fra draw e accept riceva `FORBIDDEN`;
  - verifica che la card "ultimo estratto" (D5, con nome di chi ha accettato) si aggiorni dopo
    l'accept e sopravviva a un refresh della schermata.

## Non in scope qui (resta come in `gruppi.md`)

- Randomizzazione programmata/realtime per i Gruppi.
- UI di configurazione di `randomizingRoles` (D1: resta inattivo).
- Storico completo delle accettazioni (`GroupList_AcceptedItemHistory` resta disabilitato — D5
  copre solo l'ultimo elemento).
- Deep-link diretto alla `GroupList` specifica dal tap sulla notifica (D2.10: si ferma al Gruppo).
- Progresso individuale per-utente sull'item condiviso ("scenario Harry Potter", §7 del report MVP).
- Copia dello schema in `docs/prismaSTRUCTURE/schema/` (se esiste come mirror manuale, resta non
  allineata come già oggi — non è referenziata da build/codegen).
