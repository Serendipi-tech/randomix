# Gruppi — considerazioni & piano

Piano di lavoro per la feature **Gruppi**, basato sulle richieste originali qui sotto e sullo stato
reale verificato nel codice (`docs/REPORT/gruppi/stato-mvp-25-11-2026.md`, 25/11/2026 — decisione T29
ancora aperta in `docs/TODO.md`). Modello di merge deciso il 01/12/2026, vedi
`docs/REPORT/gruppi/valutazione-item-condiviso-01-12-2026.md`.

## Richiesta originale

L'admin del gruppo deve poter:

- creare una lista di gruppo
- aggiungere item alla lista di gruppo
- importare liste dei membri (selezionabili) in una lista di gruppo, con:
  - merge automatico di item simili (% di corrispondenza nome, soglia da definire)
  - merge manuale di item
  - scorporo di item già accorpati
- randomizzare un elemento della lista → notifica ai membri + evidenza in primo piano nella lista del gruppo

## Contesto tecnico

- Dopo il refactor Item (`1525bd7`), gli item **non sono più condivisi**: `User_Item` è personale per
  utente (`web/prisma/schema/item.prisma`), niente più catalogo `Item` comune. Questo cambia la natura
  del merge: prima bastava deduplicare per `itemId` uguale (stesso catalogo); **ora due item con lo
  stesso nome di due utenti diversi sono record distinti** — serve davvero un confronto per nome/%,
  non solo un dedup per id. La richiesta originale (merge per % nome) era già corretta per questo
  scenario, semplicemente non era ancora stato implementato così.
- `GroupList` (`web/prisma/schema/group.prisma:52-75`) oggi è solo un contenitore di `List[]` dei
  membri (`memberLists`), senza vista unificata né draw: entrambi disabilitati da `1525bd7`, **non da
  un bug dei Gruppi stessi**.

## Stato riassuntivo

| Punto richiesta | Presente | Note |
|---|:---:|---|
| Creare lista di gruppo | ✅ | `createGroupList` — `group.mutations.ts:374` |
| Aggiungere item alla lista di gruppo | 🚫 deciso, da fare | nuovo modello `GroupItem` — vedi §1 |
| Importare liste membri (selezionabili) | ✅ | `addListToGroupList`/`removeListFromGroupList` — `group.mutations.ts:429,464` |
| Merge automatico per % nome | 🚫 | mai esistito in questa forma — vedi §2 |
| Merge manuale / scorporo | 🚫 | mai esistito — vedi §2 |
| Vista unificata (lista fittizia) | 🚫 disabilitata | sostituita dal modello `GroupItem` — vedi §1-2 |
| Randomizzare un elemento | 🚫 disabilitato | `drawFromGroupList`/`acceptGroupDraw` commentati — `group.mutations.ts:503-571+` |
| Notifica elemento sorteggiato | 🚫 | dipende dal draw, non esiste |
| Evidenza elemento in primo piano | 🚫 | dipende dal draw, non esiste |

A latere, dal report, lavoro minimo già pronto ma non collegato:

| Area | Presente | Note |
|---|:---:|---|
| `updateGroup` (nome/descrizione) | ⚠️ backend pronto | nessuna UI — vedi §3 |
| `updateGroupMemberRole` (promuovi/trasferisci owner) | ⚠️ backend pronto | nessuna UI — vedi §3 |
| `deleteGroupList` | ⚠️ backend pronto | nessuna UI — vedi §3 |
| Notifiche rimozione/promozione membro | 🚫 | solo l'invito notifica — vedi §4 |
| Limite membri per piano (15/30/100) | 🚫 | mai implementato — vedi §5 |

---

## 1. Modello `GroupItem` — deciso il 01/12/2026

Deciso dopo valutazione (`docs/REPORT/gruppi/valutazione-item-condiviso-01-12-2026.md`): niente modifica
a `User_Item`/`List_UserItem` (modello personale usato in tutta l'app, fuori scope). Nuovo modello
**scoped a `GroupList`**, che risolve insieme creazione diretta e merge:

- **Identità propria**: `name`, `categoryId`, `description` — un `GroupItem` si crea direttamente
  nella `GroupList`, senza dover derivare da una lista personale. Risponde alla richiesta originale
  "aggiungere item alla lista di gruppo".
- **Relazione many-to-many verso `User_Item`**: i `User_Item` dei membri agganciati a un `GroupItem`
  sono "lo stesso elemento" agli occhi del gruppo — questo è il meccanismo di merge (vedi §2).
- **Ownership — deciso**: solo OWNER/ADMIN del gruppo possono creare/mergiare/scorporare un
  `GroupItem` **tramite mutation esplicita**, stesso pattern di permessi già usato da
  `createGroupList`/`deleteGroupList` (`creatorId` + check `ROLES_GROUP` nel resolver). I MEMBER
  semplici non hanno queste mutation. Precisato in revisione: questo non copre il merge *automatico*
  che scatta quando un MEMBER qualunque condivide una propria lista (`addListToGroupList`, già aperta
  a tutti) — quello è un effetto collaterale della condivisione, non una curation deliberata, e resta
  al livello di permesso di `addListToGroupList` stessa. Dettagli in "Piano di implementazione" → Fase B.
- **Contatori randomizer propri** (`count`/`skippedCount`/`acceptedCount`), paralleli a quelli di
  `List_UserItem` ma a livello di gruppo, senza sovrapporsi a quelli personali.

**Nota per l'implementazione**: aggiunge due model Prisma nuovi (`GroupItem`, `GroupItem_UserItem`,
join esplicito — non una m2m implicita) + le relazioni inverse che Prisma richiede su `User`,
`Category` e `User_Item`. Non richiede migrazioni su `User_Item`/`List_UserItem` in senso di colonne
tolte o cambiate — solo campi aggiunti.

**Corretto dopo revisione (secondo revisore, 01-10/12/2026)**: la prima versione di questo piano
dichiarava "due soli file toccati" ed era incompleta — `GroupItem.creator`/`category` richiedono una
relazione inversa anche su `User` e su `Category`, altrimenti Prisma rifiuta lo schema con "missing
an opposite relation field" e `db push` fallisce subito. **Sono quattro file**, vedi sotto.

### Model Prisma coinvolti — prima e dopo

`group.prisma` (nuovo model + relazione da `GroupList`), `item.prisma` (relazione di ritorno su
`User_Item`), `user.prisma` e `categories.prisma` (relazioni inverse di `creator`/`category` su
`GroupItem`). `List`, `List_UserItem`, `Group`, `Group_User` **non cambiano**.

**`web/prisma/schema/group.prisma`** — prima:
```prisma
model GroupList {
    id String @id @default(cuid())

    creatorId String?
    creator   User?   @relation(fields: [creatorId], references: [id], onDelete: SetNull)

    name        String
    icon        String
    color       String
    description String?

    groupId String
    group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)

    memberLists         List[] // liste dei membri del gruppo
    listCategories      ListCategory[]
    connectedChallenges GroupChallenge[]

    createdAt DateTime @default(now())
    updatedAt DateTime @updatedAt
}
```

dopo (nuovo campo su `GroupList` + nuovo model):
```prisma
model GroupList {
    id String @id @default(cuid())

    creatorId String?
    creator   User?   @relation(fields: [creatorId], references: [id], onDelete: SetNull)

    name        String
    icon        String
    color       String
    description String?

    groupId String
    group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)

    memberLists         List[] // liste dei membri del gruppo
    groupItems          GroupItem[] // NUOVO — pool unificato di item del gruppo, vedi §1-2
    listCategories      ListCategory[]
    connectedChallenges GroupChallenge[]

    createdAt DateTime @default(now())
    updatedAt DateTime @updatedAt
}

// NUOVO — identità di gruppo per un item: creabile direttamente, o nata dal merge di più
// User_Item dei membri (vedi docs/PLANES/gruppi.md §1-2). Scoped a GroupList, non tocca
// User_Item/List_UserItem (modello personale, usato in tutta l'app).
model GroupItem {
    id String @id @default(cuid())

    groupListId String
    groupList   GroupList @relation(fields: [groupListId], references: [id], onDelete: Cascade)

    creatorId String?
    creator   User?   @relation(fields: [creatorId], references: [id], onDelete: SetNull)

    name        String
    description String?
    categoryId  String
    category    Category @relation(fields: [categoryId], references: [id])

    userItemLinks GroupItem_UserItem[] // merge: User_Item di membri diversi "uguali" per il gruppo

    count         Int @default(0) // contatori randomizer di GRUPPO, separati da List_UserItem
    skippedCount  Int @default(0)
    acceptedCount Int @default(0)

    createdAt DateTime @default(now())
    updatedAt DateTime @updatedAt

    @@index([groupListId])
    @@unique([id, groupListId]) // NUOVO — permette la FK composta sotto: non un vincolo di unicità "vero",
    // serve solo perché Postgres richiede che la FK referenzi una colonna (qui coppia) con un indice unico
}

// NUOVO — join esplicito, non m2m implicita: serve il vincolo DB "un User_Item sta in un solo
// GroupItem per GroupList". Un controllo solo a runtime nel resolver ha una finestra di race fra
// il check e l'insert (due admin o un retry di rete possono passarlo entrambi); un vincolo unique
// no. Postgres però vede solo le colonne di questa tabella — serve groupListId denormalizzato qui,
// non recuperabile "attraverso" la relazione con GroupItem per un vincolo. La FK composta sotto
// verso [GroupItem.id, GroupItem.groupListId] garantisce che quel valore denormalizzato non possa
// mai divergere dal GroupItem puntato.
model GroupItem_UserItem {
    id String @id @default(cuid())

    groupItemId String
    groupListId String // copiato da GroupItem.groupListId alla creazione, non cambia mai dopo
    groupItem   GroupItem @relation(fields: [groupItemId, groupListId], references: [id, groupListId], onDelete: Cascade)

    userItemId String
    userItem   User_Item @relation(fields: [userItemId], references: [id], onDelete: Cascade)

    createdAt DateTime @default(now())

    @@unique([userItemId, groupListId]) // IL vincolo: un User_Item, un solo GroupItem per GroupList
    @@index([groupItemId])
}
```

**`web/prisma/schema/item.prisma`** — prima:
```prisma
model User_Item {
    id String @id @default(cuid())
    userId String
    name        String
    // ...status, note, tags, isHidden, categoryId, category, ratings invariati...
    lists List_UserItem[]
    user User @relation(fields: [userId], references: [id], onDelete: Cascade)
    createdAt DateTime @default(now())
    updatedAt DateTime @updatedAt
    @@unique([userId, name, categoryId])
}
```

dopo (relazione di ritorno verso il join esplicito, non più una m2m implicita):
```prisma
model User_Item {
    id String @id @default(cuid())
    userId String
    name        String
    // ...status, note, tags, isHidden, categoryId, category, ratings invariati...
    lists          List_UserItem[]
    groupItemLinks GroupItem_UserItem[] // NUOVO — join esplicito, vedi GroupItem_UserItem sopra
    user User @relation(fields: [userId], references: [id], onDelete: Cascade)
    createdAt DateTime @default(now())
    updatedAt DateTime @updatedAt
    @@unique([userId, name, categoryId])
}
```

**`web/prisma/schema/user.prisma`** — aggiungere su `User` (relazione inversa di `GroupItem.creator`):
```prisma
model User {
    // ...campi esistenti invariati...
    groupItemsCreated GroupItem[] // NUOVO — GroupItem creati da questo utente (creatorId si imposta solo alla creazione, non al merge)
}
```

**`web/prisma/schema/categories.prisma`** — aggiungere su `Category` (relazione inversa di
`GroupItem.category`):
```prisma
model Category {
    // ...campi esistenti invariati...
    groupItems GroupItem[] // NUOVO — GroupItem che usano questa categoria
}
```

Nessun'altra tabella coinvolta: `Group`, `Group_User` (incluso `autoUpdateItems`, già presente),
`List`, `List_UserItem` restano identiche — `GroupItem`/`GroupItem_UserItem` si limitano
ad aggiungersi al grafo esistente senza modificarne il resto.

## 2. Merge/dedup per nome — su `GroupItem`

Questo è il lavoro più sostanzioso e il motivo per cui i Gruppi sono fermi in T29. Con `GroupItem`
deciso in §1, il merge è: agganciare `User_Item` esistenti a un `GroupItem` (nuovo o già presente),
non più "unificare a runtime ogni volta".

**Cosa serve**:
1. Quando una lista entra in `addListToGroupList`, calcolare i candidati simili confrontando i nomi
   dei suoi `User_Item` con i `GroupItem` già presenti nella `GroupList`, **solo fra `GroupItem` della
   stessa `categoryId`** (deciso 01/12/2026: "Avatar" Film e "Avatar" Libri non sono mai candidati
   fra loro, evita falsi positivi tra omonimi di natura diversa) — es. normalizzazione + distanza di
   Levenshtein o trigram, soglia % configurabile — **da definire soglia e libreria**; valutare
   `pg_trgm` in query Postgres vs. calcolo applicativo.
   - **Corretto dopo revisione**: esclusi dai candidati anche i `GroupItem` che hanno già un link da
     un `User_Item` dello **stesso `userId`** di quello in esame. `User_Item` è unico per
     `[userId, name, categoryId]` — se lo stesso utente ha due item diversi nella stessa categoria
     (es. "Harry Potter 1" e "Harry Potter 2", similarità ~0.93 su Levenshtein con soglia 0.6), sono
     due item *suoi* legittimamente distinti: non vanno mai fusi solo perché il nome è simile.
   - **Corretto dopo revisione**: i `User_Item` con `isHidden=true` sono esclusi dall'intero processo
     (non entrano nel pool del gruppo, non vengono proposti come candidati, non sono linkabili) — i
     membri di un gruppo non sono necessariamente amici, `isHidden` è una scelta esplicita dell'utente
     anche più ristretta del cerchio di amicizia.
2. **Corretto dopo la seconda revisione**: non esiste un flusso di "proposta e conferma" — l'hook
   d'importazione collega direttamente sopra soglia (punto 1), senza passaggio intermedio. Serve una
   sola mutation per **correggere** un collegamento fatto dall'hook (merge manuale forzato verso un
   `GroupItem` diverso, o scorporo) — `relinkUserItem`, vedi "Piano di implementazione" → Fase B.3.
3. Se nessun candidato simile: creare un nuovo `GroupItem` che aggancia subito quel `User_Item`.
4. **Vincolo non negoziabile, a livello DB**: un `User_Item` può essere collegato a **un solo
   `GroupItem` per `GroupList`** alla volta. Garantito da `@@unique([userItemId, groupListId])` su
   `GroupItem_UserItem` (§1), rafforzato dalla FK composta verso `[GroupItem.id, GroupItem.groupListId]`
   (evita anche che il link punti a un `GroupItem` di un'altra `GroupList` — vedi nota in §1) — non da
   un check nel resolver, che avrebbe una finestra di race fra il controllo e l'inserimento. Il
   resolver tenta l'insert e intercetta la violazione del vincolo (Prisma `P2002`).
   - **Corretto dopo revisione**: il significato di `P2002` cambia secondo chi scrive. Nella mutation
     esplicita `relinkUserItem` (§"Piano di implementazione", Fase B.3) è un conflitto genuino → errore
     leggibile ("è già agganciato altrove, scorpora prima"). Nell'hook automatico di import (Fase B.5)
     significa solo "un import concorrente ha già collegato questo `User_Item`" → esito voluto, va
     ignorato in silenzio, non deve far fallire l'intero `addListToGroupList`. Ogni scrittura (creazione
     `GroupItem` + link) va fatta nella sua transazione propria, non in un'unica transazione per tutta
     la lista importata — dentro una transazione Postgres, un errore di vincolo aborta anche le query
     successive della stessa transazione, quindi "intercetta e continua" non funziona se è tutto nella
     stessa transazione.

Non serve più un modello di storico separato per i merge: il collegamento (via `GroupItem_UserItem`)
di §1 è già lo stato del merge, non c'è un passaggio intermedio da registrare altrove.

---

## Piano di implementazione attivo — §1+§2

Eseguito in sequenza, non con l'albero di agenti di `docs/metodo-agenti/` (valutato e scartato per
questo lavoro il 01/12/2026: i file toccati sono pochi e condivisi — schema, `group.mutations.ts`,
`group.queries.ts` — e le fasi sono incatenate, non parallelizzabili; `METODO.md` elenca "tutti sullo
stesso file" e "task in catena" come due dei quattro casi in cui l'albero non conviene). Schema →
resolver → client → UI, ogni fase presuppone la precedente già verificata.

### Fase A — Schema (`web/prisma/schema/`) ✅ completata 10/12/2026

1. `group.prisma`: aggiungere `GroupItem`, `GroupItem_UserItem` (con la FK composta e gli indici
   corretti dopo revisione), campo `groupItems GroupItem[]` su `GroupList` — testo esatto già in §1.
2. `item.prisma`: aggiungere `groupItemLinks GroupItem_UserItem[]` su `User_Item` — testo esatto già
   in §1.
3. **Nuovo passo (emerso in revisione)**: `user.prisma` → `groupItemsCreated GroupItem[]` su `User`;
   `categories.prisma` → `groupItems GroupItem[]` su `Category`. Senza questi due campi Prisma rifiuta
   lo schema ("missing an opposite relation field") e `db push` fallisce prima di arrivare al DB.
4. `cd web && npx prisma db push` — **fermarsi se non conferma** "The database is already in sync" /
   "Your database is now in sync". Poi `npx prisma generate` per rigenerare il client con i due model
   nuovi (`prisma.groupItem`, `prisma.groupItem_UserItem` — stessa convenzione di `prisma.user_Item`,
   `prisma.list_UserItem` già in uso).
5. **Controllo**: `npx tsc --noEmit` in `web/` pulito prima di passare alla Fase B (i resolver della
   Fase B non compilano se il client non è rigenerato).

### Fase B — Resolver backend (`web/graphql/models/group/`, con tocchi puntuali fuori da quel modulo) ✅ completata 10/12/2026 — `tsc --noEmit` pulito, lint da verificare

La maggior parte del lavoro è in `group/`. Tre punti toccano file di altri moduli, per la pulizia dei
link orfani e per il secondo innesco dell'hook — sempre aggiunte minime a mutation già esistenti, non
riscritture: `item.mutations.ts` (`addItemToList` punto 6.b, `removeItemFromList` e `updateUserItem`
punto 5.c/7), `list.mutations.ts` (`deleteList` punto 5.d).

Riusa gli helper già esistenti in `group.mutations.ts` — `requireAuth(ctx.userId)`,
`requireRole(membership.role, ['OWNER','ADMIN'])`, lo stesso pattern di fetch membership di
`createGroupList`/`deleteGroupList` (righe 374-423 circa). Non duplicare questi helper.

**Permessi — precisato dopo revisione**: OWNER/ADMIN per le mutation deliberate (1-3 sotto). L'hook
automatico (5) **non richiede OWNER/ADMIN**: gira come effetto collaterale di `addListToGroupList`,
che resta accessibile a qualunque MEMBER (comportamento già esistente, non cambia) — non è
un'azione di curation deliberata, è contabilità automatica legata alla condivisione della propria
lista. `creatorId` dei `GroupItem` nati dall'hook resta `null` (nessuno li ha creati deliberatamente);
solo quelli nati da `createGroupItem`/scorporo manuale hanno `creatorId: ctx.userId`.

**Mutation** (nuovo blocco `// ---- GroupItem ----` in `group.mutations.ts`):

1. `createGroupItem(groupListId, name, categoryId, description?)` → `GroupItemRef`
   — requireAuth, membership+ruolo OWNER/ADMIN sul `groupId` di `groupListId`, valida `categoryId`
   esistente, crea con `creatorId: ctx.userId`.
2. `deleteGroupItem(groupItemId)` → `Boolean`
   — stesso check permessi; **rifiuta se `userItemLinks` ha almeno una riga** ("scorpora prima i
   membri collegati"). Dopo il fix al punto 5 sotto (helper `cleanupOrphanedGroupItemLinks`, chiamato
   da tutti i punti in cui un `User_Item` può smettere di essere raggiungibile — rimozione lista,
   uscita/rimozione membro, rimozione singolo item, cancellazione lista), questo caso si presenta solo
   per item ancora davvero condivisi, non più per item "orfani" che restavano bloccati per sempre
   (bug trovato in revisione e corretto su tutti i punti d'ingresso, non solo quello originale).
3. `relinkUserItem(userItemId, groupListId, targetGroupItemId?)` → `GroupItemRef`
   — stesso check permessi; verifica che `userItemId` appartenga davvero a un `User_Item` **non
   `isHidden`**, presente in una `List` condivisa in questa `groupListId` (via `List_UserItem` → `List`
   → `GroupList.memberLists`), altrimenti `FORBIDDEN`. **Una sola mutation per merge manuale e
   scorporo**:
   - `targetGroupItemId` presente → merge manuale: **fetcha il target con
     `findFirst({ where: { id: targetGroupItemId, groupListId } })`, non un `findUnique` per solo
     `id`** (corretto dopo la seconda revisione: così chi passa l'id di un `GroupItem` di un ALTRO
     gruppo riceve `NOT_FOUND` — non scopre nemmeno che quell'id esiste altrove, invece di un
     fallimento di FK a basso livello) **e** verifica la stessa `categoryId`, poi in transazione
     elimina il link esistente (se c'è) e crea quello verso `targetGroupItemId`; il catch di `P2002`
     va fuori da questa transazione, stesso motivo del punto 6 sotto.
   - `targetGroupItemId` assente → scorporo:
     - se il `GroupItem` attuale dello `userItemId` ha un solo link (il suo) → nessuna operazione,
       ritorna quello stesso `GroupItem` (bug trovato in revisione: senza questo controllo si crea un
       secondo `GroupItem` identico e vuoto, un doppione che finirebbe nel futuro draw di §3);
     - se lo `userItemId` **non ha nessun link** in questa `groupListId` (caso trovato nella seconda
       revisione: un item aggiunto alla lista dopo la condivisione, o un `isHidden` tolto dopo — vedi
       punto 6 sotto) → comportamento identico al "nessun candidato" dell'hook: crea un `GroupItem`
       nuovo e il link, non è un errore;
     - altrimenti (ha un link, e non è l'unico del suo `GroupItem`): in transazione elimina il link
       esistente, crea un `GroupItem` nuovo (nome/categoria dal `User_Item`, `creatorId: ctx.userId`)
       e il link verso quello.
   - L'insert del link intercetta `P2002` e lo traduce in un errore leggibile ("è già agganciato
     altrove, scorpora prima") — qui è un vero conflitto, non va ignorato (a differenza del punto 6).

**Query** (nuovo blocco in `group.queries.ts`):

4. `groupListItems(groupListId)` → `[GroupItemRef]`
   — solo `requireAuth` + membership (qualunque ruolo, è lettura):
   ```typescript
   prisma.groupItem.findMany({
     where: { groupListId },
     include: {
       userItemLinks: {
         where: { userItem: { isHidden: false } }, // difesa in profondità, vedi punto 7 sotto
         include: { userItem: { select: { id: true, name: true, user: { select: { username: true, avatarUrl: true } } } } },
       },
     },
   })
   ```
   Sostituisce `groupListMergedItems`, oggi commentato.
   - **Due ref nuovi, definiti in `web/graphql/models/group/index.ts`, non `UserItemRef` riusato**
     (bug trovato in revisione: un `include` senza `select` esporrebbe a tutti i membri
     `note`/`tags`/`rating`/`status`/`isHidden` dei `User_Item` personali altrui): `GroupItemRef`
     (`id`, `name`, `description`, `category`, `userItemLinks: [GroupItemLinkRef]`) e
     `GroupItemLinkRef` (`userItemId`, `name`, `owner: PublicUserRef`) — `PublicUserRef` è già
     definito e importato in `group/index.ts` (riusato da `friendship/index`), non va duplicato.
     Il `select` sopra esplicito evita che i campi privati arrivino anche solo in memoria, non solo
     che siano esposti nel ref.

5. **Pulizia quando un `User_Item` non è più raggiungibile in una `GroupList` — tutti i casi, non più
   solo la rimozione di una lista** (deciso 10/12/2026: risolti anche i "casi aperti" lasciati dalla
   seconda revisione, non più rimandati). Un solo helper condiviso, non quattro copie della stessa
   logica.

   **Corretto in esecuzione (10/12/2026)**: niente `tx: PrismaTx` — `builder.ts` righe 19-20
   documenta che il pooler Supabase usato da tutti i resolver è in transaction-mode e **non
   supporta le transazioni interattive** (`$transaction` con callback), solo la forma ad array;
   nessun resolver del progetto ne usa una oggi. L'helper quindi non prende una `tx` e non è
   annidabile nella transazione del chiamante — gira come passo **sequenziale successivo**, dopo che
   il disconnect/la rimozione del chiamante è già stata eseguita con una `await` separata (ogni
   chiamata Prisma fuori da una transazione esplicita è auto-committata: una query successiva la vede
   già applicata, non serve escludere nulla a mano):

   ```typescript
   // web/graphql/models/group/groupItemCleanup.ts (nuovo file)
   // Per ogni userItemId: se non è più raggiungibile da nessuna lista ancora in groupList.memberLists,
   // cancella il suo GroupItem_UserItem per quella groupListId. Il GroupItem non viene mai toccato qui
   // (anche se resta a 0 link) — lo cancella solo l'admin con deleteGroupItem, a parte. Idempotente:
   // richiamabile più volte sullo stesso stato senza effetti diversi, quindi un fallimento qui dopo che
   // l'operazione principale è già committata (niente transazione condivisa) si auto-ripara al
   // prossimo trigger sulla stessa GroupList.
   async function cleanupOrphanedGroupItemLinks(groupListId: string, userItemIds: string[]): Promise<void> { /* ... */ }
   ```

   Chiamato da:
   - **a. `removeListFromGroupList`** (mutation già esistente) — **dopo** il `disconnect` (chiamata
     Prisma separata, non nella stessa transazione, per il vincolo sopra), per gli `userItemId` della
     lista appena scollegata.
   - **b. `leaveGroup` e `removeGroupMember`** (mutation già esistenti) — **deciso 10/12/2026**: chi
     esce o viene rimosso dal gruppo smette di contribuire al pool/draw. Per ogni `List` di quell'utente
     (`list.userId`) che è in `memberLists` di una `GroupList` di **questo** `groupId` (non delle altre
     liste di gruppo di eventuali altri gruppi dell'utente): disconnetterla da quella `GroupList`, poi
     pulire i suoi `userItemId` con l'helper. **Il `GroupItem` non si cancella mai qui**, solo il
     collegamento del `User_Item` personale — conferma esplicita dell'utente: si stacca solo l'item
     personale, l'item di gruppo (coi collegamenti di altri membri) resta.
   - **c. `removeItemFromList`** (`item.mutations.ts`, mutation già esistente) — prima di cancellare
     il `List_UserItem`, leggere `listId` e `userItemId` dal join; per **ogni** `GroupList` in cui
     quella `List` è condivisa (`list.groupLists` — una lista può essere condivisa in più `GroupList`
     di gruppi diversi, non una sola), pulire quel singolo `userItemId` con l'helper.
   - **d. `deleteList`** (`list.mutations.ts`, mutation già esistente) — stesso principio di c, ma per
     *tutti* gli `userItemId` della lista (via `list_UserItem`) e *tutte* le `GroupList` in cui è
     condivisa, prima del `prisma.list.delete` (la cascade su `List_UserItem` e sulla riga m2m di
     `memberLists` toglie solo quelle due tabelle, non `GroupItem_UserItem` — nessuna relazione diretta
     fra `List` e quel model).

   Senza questa pulizia i link restano "fantasma": lo `User_Item` non è più raggiungibile ma resta
   agganciato a un `GroupItem` che nessuno può più scorporare (il check del punto 3 lo rifiuta, non è
   più in una lista condivisa) né cancellare (il punto 2 rifiuta se ha link) — lo stato bloccato
   trovato nella prima revisione, ora chiuso su tutti i varchi, non solo su quello originale.

6. **Hook interno, non una mutation esposta** — innescato da due punti, stessa logica di matching:
   - **a.** da `addListToGroupList` (`group.mutations.ts`, mutation già presente) subito dopo il
     `connect`, per ogni `User_Item` **non `isHidden`** già nella lista appena connessa (via
     `List_UserItem`);
   - **b.** da `addItemToList` (`web/graphql/models/item/item.mutations.ts`, mutation già presente),
     per ogni `GroupList` in cui questa `List` è attualmente condivisa (`list.groupLists`), solo per
     il singolo `User_Item`/`List_UserItem` appena creato — **caso trovato nella seconda revisione**:
     senza questo secondo innesco, un item aggiunto dopo che la lista è già condivisa non entra mai
     nel pool del gruppo, l'hook di (a) gira solo all'importazione iniziale.

   In entrambi i casi, se lo `User_Item` **non è già linkato** a un `GroupItem` di questa `groupListId`
   (idempotenza: un'importazione o un innesco ripetuto non deve creare doppioni):
   - candidati = `GroupItem` esistenti in questa `groupListId` con la stessa `categoryId`, **escludendo
     quelli già linkati a un `User_Item` dello stesso `userId`** (vedi §2.1, due item diversi della
     stessa persona non vanno mai fusi tra loro);
   - se un candidato ha `nameSimilarity(userItem.name, candidato.name) ≥ GROUP_ITEM_MERGE_THRESHOLD`
     (il più alto, se più di uno supera la soglia) → crea il link verso quel `GroupItem`;
   - altrimenti → crea un `GroupItem` nuovo (stesso nome/categoria) e il link verso quello.
   - **Ogni `User_Item` è un'operazione atomica propria**, non tutta la lista in un'unico blocco (bug
     trovato in revisione: dentro una transazione Postgres un errore di vincolo aborta anche le query
     successive della stessa transazione — "intercetta e vai avanti" non funziona lì dentro). Niente
     `$transaction` con callback (vedi nota al punto 5): il link verso un candidato esistente è una
     singola `create` su `GroupItem_UserItem`; un `GroupItem` nuovo + il suo primo link è una singola
     `prisma.groupItem.create({ data: { ..., userItemLinks: { create: { userItemId } } } })` con
     create annidata — un'unica query, atomica di per sé, non richiede `$transaction`. Il catch del
     `P2002` è attorno a quella singola chiamata e, qui, **ignora in silenzio** (è un import concorrente
     che ha già fatto lo stesso lavoro, non un errore da segnalare — diversamente dal punto 3). Se
     l'hook (a) fallisce a metà lista per un errore diverso da `P2002`, `addListToGroupList` ritorna
     comunque `true` (il `connect` è già avvenuto): gli item mancanti si recuperano rimuovendo e
     ri-aggiungendo la lista, possibile senza creare doppioni grazie alla pulizia del punto 5 e
     all'idempotenza di questo hook.

7. **Nuovo stallo trovato nella seconda revisione — `isHidden` attivato dopo il merge**: se un utente
   nasconde (`isHidden: true`) un `User_Item` già linkato a un `GroupItem`, senza questo fix resta
   agganciato ma `relinkUserItem` lo rifiuta (richiede `isHidden: false`, punto 3) e `deleteGroupItem`
   rifiuta se ha link (punto 2) — lo stesso stallo del punto 5, causato stavolta da un cambio di stato
   dell'item invece che da una lista rimossa. In `updateUserItem` (`item.mutations.ts`), quando
   `isHidden` passa a `true`, cancellare con `deleteMany` tutti i `GroupItem_UserItem` di quello
   `User_Item` (può averne uno per ogni `GroupList` in cui è condiviso, non solo uno) **prima**
   dell'`update` principale di `User_Item` — due operazioni indipendenti, nessuna legge il risultato
   dell'altra, quindi va bene anche la forma ad array `$transaction([deleteManyOp, updateOp])` (vedi
   nota al punto 5, niente callback). Il filtro in lettura del punto 4 resta comunque, come difesa in
   profondità — non deve essere l'unica barriera.

**Nuovo file** `web/src/lib/itemSimilarity.ts`:
```typescript
// Levenshtein normalizzato: 1 = nomi identici (dopo lowercase/trim/rimozione punteggiatura), 0 = nessuna somiglianza
export function nameSimilarity(a: string, b: string): number { /* ... */ }
export const GROUP_ITEM_MERGE_THRESHOLD = 0.6; // valore di partenza, da ritarare dopo l'uso reale
```
Scelta deliberata: calcolo in JavaScript, non `pg_trgm` — i candidati sono già filtrati per
`groupListId`+`categoryId` (poche decine di righe anche in un gruppo grande), non serve
un'estensione Postgres per questo volume. Da rivalutare solo se emergono `GroupList` enormi.

**Limite noto e accettato della soglia 0.6, non un bug**: l'esclusione per stesso `userId` (§2.1)
impedisce solo che un singolo utente fonda due suoi item simili. Tra due utenti diversi, "Harry
Potter 1" e "Harry Potter 2" (similarità ~0.93) o "Avatar"/"Avatar 2" (~0.75) verrebbero comunque
auto-fusi: la soglia confonde ancora varianti/sequel con lo stesso titolo. Accettato come limite di
partenza — il correttivo immediato, se capita, è `relinkUserItem` per scorporarli manualmente; la
soglia va ritarata solo dopo l'uso reale, non prima.

### Fase C — Client layer (`packages/graphql-schema/gql_crud/group/`) ✅ completata 10/12/2026 — vedi nota

**Corretto dopo revisione**: in questo repo non esiste una pipeline di codegen (`packages/graphql-schema`
non ha script di generazione; i file in `gql_crud/` sono `DocumentNode` scritti a mano con `parse()`
su stringhe GraphQL, i tipi lato mobile sono generici scritti a mano — stesso pattern già visto in
`useGroupList.ts`). `CLAUDE.md` descrive un `npm run codegen` che non corrisponde allo stato reale del
repo — non seguirlo per questa fase.

- `group.queries.ts`: aggiungere `GROUP_LIST_ITEMS` come `DocumentNode` scritto a mano — l'operazione
  deve chiamarsi esattamente `query GroupListItems` (non un nome diverso): il `refetchQueries` per
  nome di Fase D dipende da questa stringa esatta.
- `group.mutations.ts`: aggiungere `CREATE_GROUP_ITEM`, `DELETE_GROUP_ITEM`, `RELINK_USER_ITEM`, stesso
  modo.
- Nessun passo di generazione: il passo operativo reale è riavviare il dev server Next dopo
  `prisma generate` (Fase A) e verificare che lo schema GraphQL esponga i nuovi campi (es. via
  introspection/Playground), poi scrivere i tipi delle risposte a mano negli hook della Fase D.

  **Nota su questo passo (10/12/2026)**: un tentativo di avviare un `next dev` effimero solo per
  l'introspezione non è andato a buon fine nell'ambiente di esecuzione (il processo in background
  terminava insieme al comando che lo avviava, nessuna porta rimasta in ascolto — nessuno stato
  residuo lasciato, verificato con `netstat`). Non ripetuto per evitare di interferire con un
  eventuale dev server reale dell'utente già attivo (vedi nota di cautela sulla cache Next.js).
  Confidenza nella correttezza dello schema basata invece su `tsc --noEmit` pulito: Pothos valida a
  livello di tipi la registrazione di ogni `builder.mutationField`/`queryField` (argomenti, tipo di
  ritorno, resolver) contro lo schema builder — un campo non esposto correttamente sarebbe un errore
  di compilazione, non solo un problema a runtime. La verifica live via introspection resta un passo
  manuale per chi ha il dev server già in esecuzione.

### Fase D — Mobile (`mobile/src/`) ✅ completata 10/12/2026 — `tsc --noEmit` e lint puliti

- `utils/useGroupItems.ts` (nuovo hook, non ampliare `useGroupList.ts` oltre la sua dimensione attuale
  — vedi limiti di `CLAUDE.md` §6): `useGroupItems(groupListId)` (query) + `createGroupItem`,
  `deleteGroupItem`, `relinkUserItem` (mutation wrapper, un `useMutation` ciascuna).
- `app/(app)/(tabs)/(groups)/group-list/[groupListId].tsx`: nuova sezione "Item del gruppo" sotto le
  liste condivise esistenti — elenco `GroupItem` con badge "da N membri" quando `userItemLinks.length
  > 1`; per OWNER/ADMIN: bottone "+" per `createGroupItem`, azione scorpora/rilinka per membro
  collegato (bottom sheet, pattern già usato altrove in app).
- **Nuovo passo (emerso in revisione)**: `useGroupListManage` (`useGroupList.ts`) oggi rifà il fetch di
  `GroupListMergedItems` (la query morta, mai attiva) dopo `addListToGroupList`/`removeListFromGroupList`
  — va aggiornato a `GroupListItems` (Fase C), altrimenti la nuova sezione "Item del gruppo" non si
  aggiorna dopo aggiunta/rimozione di una lista.

### Verifica

- [x] `npx prisma db push` conferma sync, nessuna perdita di righe esistenti (tabelle nuove, zero
  colonne tolte da model esistenti) — eseguito 10/12/2026, "Your database is now in sync".
- [x] `npx tsc --noEmit` pulito su `web/` — eseguito 10/12/2026 dopo Fase A e dopo Fase B, exit 0
  entrambe le volte. Non ancora verificato su `mobile/` (Fase D, non iniziata).
- [ ] Manuale: due liste con un item omonimo nella stessa categoria, condivise nella stessa
  `GroupList` → un solo `GroupItem` con due `userItemLinks` (auto-merge).
  Stesso nome, categoria diversa → due `GroupItem` separati (filtro categoria rispettato).
  Stessa lista importata due volte (rimossa e ri-aggiunta) → nessun `GroupItem` duplicato — dopo la
  rimozione (punto 5) i link vengono cancellati e il `GroupItem` resta a 0 link, alla ri-aggiunta
  l'hook lo ritrova come candidato con similarità 1 e lo rilinka, non lo ricrea (idempotenza "a
  freddo", diversa dal riuso diretto dei vecchi link ipotizzato nella prima revisione).
  Item aggiunto a una lista già condivisa (non alla condivisione iniziale) → entra comunque nel pool
  tramite l'innesco da `addItemToList` (punto 6.b), non solo da `addListToGroupList`.
  `isHidden` attivato su un `User_Item` già linkato → il link viene tolto subito (punto 7), non resta
  in uno stato bloccato né visibile in `groupListItems`.
  Un membro esce (`leaveGroup`) o viene rimosso (`removeGroupMember`) → le sue liste condivise in
  quel gruppo vengono scollegate, i suoi `GroupItem_UserItem` non più raggiungibili spariscono, il
  `GroupItem` condiviso con altri membri resta con i loro link intatti (non si cancella).
  Rimozione di un singolo item da una lista condivisa (`removeItemFromList`, lista non toccata) →
  pulizia solo per quel `userItemId`, su tutte le `GroupList` in cui la lista è condivisa.
  Cancellazione di una lista condivisa in più gruppi (`deleteList`) → pulizia su tutte le `GroupList`
  coinvolte, non solo la prima.
  Scorporo di un membro da un `GroupItem` condiviso → nuovo `GroupItem` a sé, draw/contatori del
  gruppo non toccano `User_Item` personali di nessuno.
  Scorporo dell'unico membro rimasto in un `GroupItem` → nessuna operazione, nessun doppione creato.
  Merge manuale forzato verso una categoria diversa → rifiutato.
  Merge manuale forzato verso un `GroupItem` di un'altra `GroupList` → rifiutato con errore leggibile,
  non un errore di vincolo DB grezzo.
  Doppio tentativo di link sullo stesso `User_Item` (es. due tab aperte) su `relinkUserItem` → il
  secondo riceve l'errore leggibile da `P2002`; lo stesso scenario dentro l'hook automatico non produce
  errore visibile, solo lo stato finale corretto (un link, non due).
  Due item diversi dello stesso utente, nomi simili, stessa categoria (es. "Harry Potter 1"/"2") →
  non vengono mai auto-mergiati tra loro.
  `User_Item` con `isHidden=true` → non entra mai nel pool del gruppo né come candidato né come link.
  Rimozione di una lista condivisa dalla `GroupList` → i `GroupItem_UserItem` dei suoi `User_Item` non
  più raggiungibili vengono eliminati; il `GroupItem` eventualmente rimasto a 0 link è cancellabile da
  `deleteGroupItem`.
  Un MEMBER semplice (non OWNER/ADMIN) che condivide una propria lista → l'hook automatico di merge
  funziona comunque; le mutation `createGroupItem`/`deleteGroupItem`/`relinkUserItem` restano
  `FORBIDDEN` per lui.

## 3. Randomizzatore di gruppo — pesca da `GroupItem` (piano separato da §1-2)

Il draw e l'accept esistevano (`drawFromGroupList`/`acceptGroupDraw`, oggi commentati in
`group.mutations.ts:503-571+`) ma pescavano da un catalogo `Item` condiviso per `itemId` — concetto
sparito. Con `GroupItem` (§1-2) il ridisegno è diretto, **dipende da §1-2** essendo completati prima.
**Non in questo giro di pianificazione** (deciso 01/12/2026: il piano attivo copre solo §1-2) — punto
lasciato qui come riferimento per quando verrà ripreso:

1. Riscrivere `drawFromGroupList` per pescare da `GroupItem` della `GroupList` (una riga = un elemento
   sorteggiabile, niente più duplicati per costruzione — non serve più dedupare a runtime).
2. Riattivare `acceptGroupDraw` con la logica di notifica (vedi §4) verso tutti i membri.
3. **Aggiornamento dei `User_Item` collegati — deciso**: il sorteggio/accettazione di un `GroupItem`
   resta **solo a livello di gruppo**, non tocca mai i `User_Item` personali dei membri, nemmeno con
   `Group_User.autoUpdateItems=true`. `autoUpdateItems` resta un campo presente ma non usato da questo
   flusso (resta disponibile per un uso futuro diverso, non per questo).
4. UI: bottone di sorteggio in `group-list/[groupListId].tsx` (rimosso insieme al disable), evidenza
   dell'elemento sorteggiato in primo piano nella schermata della lista di gruppo.

## 4. UI per mutation già pronte — lavoro minimo, indipendente dal resto

Nessuna dipendenza da §1-3, può partire subito:

- Bottone "modifica gruppo" (nome/descrizione) → `updateGroup`, hook già in `useGroupDetail.ts:82-84`.
- Azione "promuovi membro"/"trasferisci proprietà" nella lista membri → `updateGroupMemberRole`, hook
  in `useGroupDetail.ts:99-100`.
- Bottone "elimina lista di gruppo" → `deleteGroupList`, hook in `useGroupDetail.ts:109-110`.

## 5. Notifiche di gestione membri — lavoro minimo, indipendente

Oggi solo `GROUP_INVITE` notifica. Mancano notifiche per rimozione membro, promozione di ruolo,
trasferimento proprietà:

1. Esporre `groupId`/`challengeId` su `NotificationRef` (`web/graphql/models/notification/index.ts:10-20`)
   — oggi un client non distingue a quale gruppo si riferisce una notifica generica.
2. Creare la `Notification` nei resolver di `removeMember`/`updateGroupMemberRole` già esistenti
   (`group.mutations.ts:249-349`).
3. UI mobile: riuso del pattern già esistente per `GROUP_INVITE` (riga notifica + marchiatura letta).

## 6. Limite membri per piano — rimandabile, enforcement commerciale

`maxGroupsCreatable`/`maxGroupsJoinable` esistono (`web/graphql/models/membership/limitations.ts`), ma
nessun campo per membri massimi per gruppo (15 Free / 30 Plus / 100 Unlimited da `docs/RANDOMIX.md`).
Da fare solo quando il resto della feature è stabile — non blocca nessun altro punto.

---

## Non in scope per questo piano (da `docs/REPORT/gruppi/stato-mvp-25-11-2026.md` §7)

Confermati come rimandabili, non trattati qui:

- Sfide/Challenge di gruppo (zero backend, feature autonoma)
- Statistiche condivise di gruppo (dipende da statistiche Amici "rifinite")
- Progresso individuale per-utente sull'item condiviso (scenario "Harry Potter")
- Import della lista di gruppo nel proprio elenco personale
- Randomizzazione programmata/realtime per i Gruppi

## Ordine di lavoro proposto

1. §4 e §5 in parallelo (nessuna dipendenza, backend quasi pronto) — sblocca rapidamente CRUD
   completo + notifiche minime, il "non è un'esperienza rotta" richiesto come minimo essenziale.
2. §1 (schema `GroupItem`) — base per tutto il resto, nessuna decisione residua da prendere.
3. §2 (merge/dedup su `GroupItem`) — il lavoro di design più pesante, dipende da §1.
4. §3 (randomizzatore) — dipende da §1-2, chiude il cerchio della feature originale.
5. §6 (limite membri) — ultimo, enforcement commerciale non bloccante.
