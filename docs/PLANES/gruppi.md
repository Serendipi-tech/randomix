# Gruppi — considerazioni & piano

Piano di lavoro per la feature **Gruppi**, basato sulle richieste originali qui sotto e sullo stato
reale verificato nel codice (`docs/REPORT/gruppi/stato-mvp-25-11-2026.md`, 25/11/2026 — decisione T29
ancora aperta in `docs/TODO.md`).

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
| Aggiungere item alla lista di gruppo | ❓ | non esiste come azione distinta — vedi §1 |
| Importare liste membri (selezionabili) | ✅ | `addListToGroupList`/`removeListFromGroupList` — `group.mutations.ts:429,464` |
| Merge automatico per % nome | 🚫 | mai esistito in questa forma — vedi §2 |
| Merge manuale / scorporo | 🚫 | mai esistito — vedi §2 |
| Vista unificata (lista fittizia) | 🚫 disabilitata | `groupListMergedItems` commentato — `group.queries.ts:186-222` |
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

## 1. Aggiungere item alla lista di gruppo — DA CHIARIRE

Non esiste oggi un'azione "aggiungi item direttamente a una `GroupList`": il modello non ha più una
relazione item↔GroupList (vedi `item.prisma:17`, commentata). Due letture possibili della richiesta
originale:

- **(a)** l'admin aggiunge un item a una delle **proprie liste personali**, poi la condivide nel gruppo
  → già coperto da "creare item" (flusso normale, non specifico ai Gruppi) + `addListToGroupList`.
  Non richiede lavoro aggiuntivo.
- **(b)** l'admin deve poter aggiungere un item **direttamente nella vista unificata di gruppo**, senza
  passare da una lista personale → richiede item di gruppo come entità a parte, non prevista
  dal modello attuale (`User_Item` è sempre legato a un `userId`).

**Da decidere col titolare prima di procedere con §2**: se serve (b), la vista unificata non può essere
una semplice aggregazione read-only delle liste membri, ma un contenitore scrivibile proprio.

## 2. Merge/dedup per nome — cuore della feature, da ridisegnare

Questo è il lavoro più sostanzioso e il motivo per cui i Gruppi sono fermi in T29.

**Cosa serve**:
1. Query `groupListMergedItems`-like che raccoglie tutti gli `User_Item` delle liste condivise in una
   `GroupList` (join su `List_UserItem` → `User_Item`, non più su `item.id` condiviso).
2. Algoritmo di similarità nome (es. normalizzazione + distanza di Levenshtein o trigram, soglia %
   configurabile) che raggruppa candidati simili — **da definire la soglia e la libreria** (valutare se
   farlo in query Postgres con `pg_trgm` o in applicativo).
3. Mutation per confermare un merge automatico proposto, forzare un merge manuale tra due item scelti
   dall'admin, e scorporare un merge già fatto.
4. Un modello che registri i merge decisi (quali `User_Item` sono "lo stesso elemento" agli occhi del
   gruppo) — oggi non esiste un equivalente di `GroupList_AcceptedItemHistory` per questo; va
   progettato da zero sul modello item personale (la versione disabilitata in `group.prisma:77-93`
   presupponeva `itemId` condiviso, non riutilizzabile così com'è).

**Dipendenza**: risolvere prima il punto §1, perché la UI di merge cambia se il gruppo può avere item
propri oltre a quelli importati dai membri.

## 3. Randomizzatore di gruppo — da ridisegnare sul modello attuale

Il draw e l'accept esistevano (`drawFromGroupList`/`acceptGroupDraw`, oggi commentati in
`group.mutations.ts:503-571+`) ma pescavano da un catalogo `Item` condiviso per `itemId` — concetto
sparito. Vanno riscritti per pescare dalla vista unificata del punto §2 (quindi **dipendono da §2**,
non sono indipendenti):

1. Riattivare/riscrivere `drawFromGroupList` sul risultato del merge (un elemento "unificato", non un
   `User_Item` di un singolo membro).
2. Riattivare `acceptGroupDraw` con la logica di notifica (vedi §4) verso tutti i membri.
3. UI: bottone di sorteggio in `group-list/[groupListId].tsx` (rimosso insieme al disable), evidenza
   dell'elemento sorteggiato in primo piano nella schermata della lista di gruppo.
4. Rispettare `Group_User.autoUpdateItems` (`group.prisma:33`): se l'utente ha scelto di non far
   cambiare stato ai propri item per via del gruppo, il draw non deve toccare il suo `User_Item`.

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

1. **Decisione preliminare**: chiarire §1 (item diretti nella GroupList sì/no) — blocca la progettazione di §2.
2. §4 e §5 in parallelo (nessuna dipendenza, backend quasi pronto) — sblocca rapidamente CRUD
   completo + notifiche minime, il "non è un'esperienza rotta" richiesto come minimo essenziale.
3. §2 (merge/dedup) — il lavoro di design/schema più pesante.
4. §3 (randomizzatore) — dipende da §2, chiude il cerchio della feature originale.
5. §6 (limite membri) — ultimo, enforcement commerciale non bloccante.
