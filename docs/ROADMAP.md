# ROADMAP

Agile, no server dedicato. 2 persone in parallelo — dove possibile, split web/backend vs mobile/UI per non
bloccarsi a vicenda.

> **01/12/2026**: file unito con `SUBROAD.md` (ora un rimando a questo file) e riverificato sul codice
> attuale, punto per punto. Per il dettaglio fine di bug/polish già chiusi vedi [`TODO.md`](TODO.md)
> (49 schede, 40 fatte al 25/11/2026) — qui restano solo le macro-fasi. Per i Gruppi, non duplicato qui:
> vedi [`docs/REPORT/gruppi/`](REPORT/gruppi/) (stato verificato) e [`docs/PLANES/gruppi.md`](PLANES/gruppi.md)
> (piano di completamento).

> **Legenda stato**: ✅ fatto · 🧩 parziale/da completare · ⏳ da fare · ⏸️ in attesa (di una decisione o di
> un altro task) · 🔍 da valutare (il problema è certo, va scelta la soluzione) · 🗑️ non più necessario

## Extra test da fare

- ✅ Login con username — già supportato: `loginWithCredentials(identifier, password)` accetta email
  o username indistintamente (`user.mutations.ts:74-87`, `findFirst({ OR: [{email}, {username}] })`).
  Resta solo da aggiungere un test E2E dedicato, la funzione esiste già.

---

## Fase 0 — Setup (insieme)

Invariata, tutto fatto.

- ✅ 0.1 Init workspace root (npm workspaces: `web`, `mobile`, `packages/graphql-schema`)
- ✅ 0.2 Init `web/` (Next.js, Prisma + Accelerate, Pothos + Apollo Server)
- ✅ 0.3 Init `mobile/` (Expo 57 / React Native 0.86, Apollo Client, NativeWind)
- ✅ 0.4 Init `packages/graphql-schema`
- ✅ 0.5 Scaffolding cartelle interne (`docs/architecture.md`)
- ✅ 0.6 Import schema Prisma + `prisma db push` su DB reale
- ✅ 0.7 GraphQL builder/schema base
- ✅ 0.8 Expo Router skeleton + NativeWind condiviso

### Test

- ✅ T0.1-T0.4 tutti verificati (build, `prisma db push`, `expo-doctor`, import `packages/graphql-schema`)

---

## Fase 1 — Fondamenta (parallelo)

- ✅ 1.1 **Auth web**: login Google OAuth, login credentials, resolver `User` (`me`/`updateProfile`/`logout`),
  Apollo Server route con context JWT, Supabase client, Pothos builder
- ✅ 1.2 **Auth mobile**: schermata login, onboarding (consenso email), ThemeContext/NativeWind, Apollo
  Client con auth header injection
- ✅ 1.3 Contratto GraphQL auth (`me`, `updateProfile`, `loginWithCredentials`, `loginWithGoogle`, `logout`)
- ✅ 1.4 **Recupero password** (da SUBROAD "Login > Recupero Password", allora non fatto, oggi fatto) —
  flusso OTP via email, loggato-fuori: `usePasswordRecoveryForm.ts`, `auth-recover-face.tsx`, mutation
  `requestPasswordReset`/`resetPassword`. Policy semplificata a min-8-caratteri con checklist live,
  submit disabilitato invece di errore (sessione 29-30/11/2026)
- ⏳ 1.5 **Birthday in fase di registrazione, non modificabile** (da SUBROAD "Login", mai iniziato) —
  nessun campo data di nascita su `User` (schema), nessun campo nel form di signup. Non implementato.

### Test

- ⏳ T1.1 Login Google funziona end-to-end (mobile → Next.js → sessione valida)
- ✅ T1.2 Login credentials funziona end-to-end
- ⏳ T1.3 Onboarding blocca l'accesso finché non si dà consenso email
- ⏳ T1.4 Query `me` ritorna l'utente autenticato corretto da mobile

---

## Fase 2 — Core MVP (parallelo)

- ✅ 2.1 **Resolver base**
  - ✅ 2.1.1 `List`, `ListCategory` (CRUD + query `list`/`myLists`)
  - ✅ 2.1.2 `User_Item` personale, `List_UserItem` (join con contatori randomizer) — refactor completo
    rispetto al vecchio catalogo `Item` condiviso (commit `1525bd7`, 22/09/2026): item ora personali,
    niente più `item copy.prisma.draft` né file `.draft` orfani nello schema (verificato, nessuno presente)
  - ✅ 2.1.3 **Categorie come Model** (da SUBROAD "Le categorie devono diventare dei Model", allora a metà)
    — oggi completo: `Category` (item) e `ListCategory` sono entrambi model Prisma veri, enum `CATEGORY`
    commentato/dismesso (`enum.prisma:22`), CRUD admin reale (`CategoryFormModal.tsx`/`ListCategoryFormModal.tsx`).
    Localizzazione nome via campo `translations Json?` con fallback (T09)
  - ✅ 2.1.4 `Tag` (personali + sistema, CRUD, assegnazione)
  - ✅ 2.1.5 `Rating` (upsert 1-5 + nota, ora legato a `User_Item` personale non più a un `Item` condiviso —
    la media cross-utente è stata rimossa di conseguenza, "non più significativa" dopo il refactor item)
  - ✅ 2.1.6 Randomizzatore backend: numeri, lettere, colori, dadi; tracking `count`/`skippedCount`/`acceptedCount`
- ✅ 2.2 **UI corrispondente**
  - ✅ 2.2.1 Creazione/gestione liste (nome, icona, colore, categoria, isHidden)
  - 🧩 2.2.2 Creazione/gestione elementi
    - ⏸️ 2.2.2.1 Ricerca in API esterna (OpenLibrary, TMDb, ecc.) — **rimandata, da valutare in futuro**
      (indicazione dell'utente, 01/12/2026): nessun riferimento a OpenLibrary/TMDb in tutto il codice
      (verificato). Oggi ogni item è sempre creato manualmente.
    - ✅ 2.2.2.2 Fallback/unica via: creazione manuale (categoria CUSTOM)
    - ✅ 2.2.2.3 Note/descrizione personale, tag custom su elemento
    - ✅ 2.2.2.4 Modifica nome/categoria di un item esistente (T16, non previsto all'origine — creazione era
      sola andata)
  - ✅ 2.2.3 **Randomizzatore singolo** (da SUBROAD "Randomizzatore singolo", allora non fatto) — schermata
    generatori (numeri/lettere/colori/dadi) riscritta per rispecchiare fedelmente il mockup approvato
    (`docs/PLANES/randomizer-mockup.html`): animazioni 3D dadi, odometro numeri, tessera che gira lettere,
    riempimento colori. Committato e pushato (`a0eb354` + successivi)
  - ⏸️ 2.2.4 **Randomizzatore liste** (da SUBROAD "Randomizzatore liste", allora non fatto) — **ancora da
    rifare**: tracciato come T08 in `TODO.md`, in attesa di un brief estetico dall'utente (rimandato
    19/11/2026). L'interazione (rigenera/accetta) resta quella attuale, è solo la UI di `draw.tsx` a
    dover cambiare
  - ✅ 2.2.5 UI rating a stelline (1-5 + nota), recensioni degli amici visibili nel dettaglio item (T02)
  - ✅ 2.2.6 Profilo utente (hero avatar, statistiche, Impostazioni con cambio email/password — vedi
    `docs/PLANES/PROFILO.md`)
- ✅ 2.3 Sync point `gql_crud/` — mantenuto manualmente (nessun `npm run codegen` in questo repo, i file
  `gql_crud/` sono scritti a mano, scoperto durante ondata 2 di `TODO.md`)

### Pagina Home — micro task da SUBROAD

- 🗑️ 2.4.1 **Statistiche nell'header** — **superato**: il sottotitolo con conteggio liste/item nell'header
  è stato esplicitamente rimosso (T17, 19/11/2026), decisione opposta a questo punto originale. Nessuna
  statistica nell'header oggi, per scelta deliberata.
- ⏸️ 2.4.2 **"Verificare se le API sono collegate, se sì staccarle"** — punto non attuale: nessuna API
  esterna di ricerca item è collegata (vedi 2.2.2.1), quindi non c'è nulla da staccare oggi. Resta in
  attesa insieme a 2.2.2.1, rimandato a valutazione futura.

### Test

- ✅ T2.1 Creazione lista con categoria + icona + colore va a buon fine
- ⏸️ T2.2 Creazione elemento da ricerca API — non testabile, la ricerca API non esiste (vedi 2.2.2.1)
- ✅ T2.3 Creazione elemento CUSTOM senza API funziona
- ⏳ T2.4 Randomizzatore numeri/lettere/colori/dadi restituisce risultati coerenti con i parametri richiesti
- ⏳ T2.5 `skippedCount` aumenta solo su rigenerazione del randomizzatore, mai su chiusura app o cambio lista
- ✅ T2.6 Rating 1-5 con nota si salva e resta anche eliminando la join elemento↔lista

---

## Fase 3 — Sociale

### 3.1 — Amici

- ✅ 3.1.1 Resolver `Friendship` (invio/accetta/rifiuta/rimuovi) + `searchUsers`, `friendRequests`, `friendProfile`
- ✅ 3.1.2 UI lista amici, ricerca (ora dietro bottone `+` e `BottomSheet`, T34), profilo amico con
  statistiche in accordion (T27), rimozione anche dal profilo singolo (T28), liste dell'amico cliccabili (T39)

#### Test

- ✅ T3.1.1 Invio, accettazione e rifiuto richiesta amicizia funzionano (verificato via T24/T34)
- ✅ T3.1.2 Ricerca per username/email trova l'utente corretto (verificato via T34)
- ✅ T3.1.3 Rimozione amico funziona e sparisce da entrambe le liste (verificato via T28)
- 🔍 T3.1.4 Sezione "Compare" profilo amico: da rivedere (T38, da valutare) — mostra oggi le stesse
  statistiche duplicate in entrambe le colonne, non un vero confronto

### 3.2 — Gruppi base

Stato completo, non duplicato qui: vedi [`docs/REPORT/gruppi/stato-mvp-25-11-2026.md`](REPORT/gruppi/stato-mvp-25-11-2026.md)
per la verifica sul codice e [`docs/PLANES/gruppi.md`](PLANES/gruppi.md) per il piano di completamento.

Riassunto: CRUD gruppo/membri/liste condivise **fatto e funzionante**; randomizzatore di gruppo e
merge/dedup delle liste condivise (il cuore della feature originale) **disabilitati** dal refactor Item
di settembre, da ridisegnare sul modello item personale — non un semplice riattivare. Decisione
sull'inclusione nell'MVP ancora aperta (T29 in `TODO.md`).

- ✅ 3.2.1 Resolver `Group`, `Group_User`, `GroupList` (creazione/inviti/gestione membri/liste condivise)
- ⏸️ 3.2.2 Randomizzatore di gruppo — disabilitato, da ridisegnare, in attesa della decisione T29 (vedi report)
- ⏸️ 3.2.3 Merge/dedup item simili tra liste condivise — mai esistito in questa forma, da progettare, in
  attesa della decisione T29 (vedi report)
- ⏸️ 3.2.4 Import lista di gruppo nel proprio elenco — mai esistito, in attesa della decisione T29

### 3.3 — Obiettivi/sfide di gruppo

- ⏳ 3.3.1 Resolver `GroupChallenge`, `GroupUser_Challenge` — **zero backend**, nessuna query/mutation esiste
- ⏳ 3.3.2 UI creazione obiettivo, avanzamento, conferma — solo `ChallengeCard.tsx`, componente di UI
  generico senza schermata/dato reale collegato

### 3.4 — Notifiche & matching

- ✅ 3.4.1 Resolver `Notification` (sistema, amicizia) + `markNotificationAsRead`
- ✅ 3.4.2 UI notifiche: lista reale (T23), richieste amicizia inline (T24), badge non letti in navbar (T32)
- ⏳ 3.4.3 Apertura estesa con azioni contestuali (T33) — oggi il tap apre solo "segna come letta";
  manca navigazione diretta per notifiche legate a lista/gruppo (bloccato in parte da T33: `Notification`
  non collega ancora lista/gruppo nel modello dati)
- 🔍 3.4.4 Notifiche push (Expo) — non verificato in questa revisione, da controllare separatamente
- 🧩 3.4.5 Pagina matching statistiche amici — esiste come tab "Compare" nel profilo amico, ma mostra le
  stesse statistiche duplicate invece di un confronto reale (vedi T3.1.4/T38)

---

## Fase 4 — Monetizzazione

- ✅ 4.1 Resolver `Membership`/`Subscription` + enforcement limiti piano
  - ✅ 4.1.1 CRUD admin pacchetti (prezzo, billing, maxLists, maxItemsPerList, item nascosti, gruppi
    creabili/partecipabili, ads, supporto) — T04/T05
  - ✅ 4.1.2 Enforcement lato resolver: `maxLists` (createList), `maxItemsPerList` (addItemToList),
    `maxGroupsCreatable`/`maxGroupsJoinable` — T06. **Limite membri per gruppo** (15/30/100) non incluso,
    mai implementato (vedi report Gruppi)
  - ⏳ 4.1.3 Logica "congelamento" liste oltre il limite (downgrade/mancato rinnovo) — non verificato,
    probabile non ancora implementato
- 🧩 4.2 UI upgrade/paywall, pagamenti in-app, ads
  - ✅ 4.2.1 Pagina utente che elenca i piani disponibili con il proprio evidenziato (T07, query pubbliche
    `membershipPlans`/`myMembership`)
  - ⏳ 4.2.2 Integrazione pagamento reale — **non iniziata**: nessun SDK di in-app purchase installato
    (`mobile/package.json`), model `Payment` presente a schema ma `stripeInvoiceId` commentato "per ora
    non funziona"
  - ⏳ 4.2.3 Ads (piano Free) — **non iniziata**: nessun SDK ads installato

### Test

- ⏳ T4.1 Superato il limite Free, creazione nuova lista richiede congelamento di una esistente
- ⏳ T4.2 Downgrade da Plus a Free congela le liste in eccesso senza eliminarle
- ⏳ T4.3 Acquisto in-app aggiorna correttamente `Subscription`/`Membership` dell'utente
- ⏳ T4.4 Ads visibili solo su piano Free

---

## Fase 5 — Rifinitura & Lancio

- 🧩 5.1 `Report` + `UserFeedback` — due model separati (vedi `docs/features/user_feedback/`)
  - ✅ `UserFeedback` (bug/suggerimento/commento): completo end-to-end — mobile reale
    (`mobile/src/app/(app)/feedback.tsx`/`useFeedbacks.ts`: crea/lista/elimina) + triage admin
    (`web/src/app/(admin)/dashboard/feedback/`)
  - 🧩 `Report` (moderazione utenti/contenuti): **solo lato admin fatto** — `adminReport.queries.ts`/
    `adminReport.mutations.ts` + pagina `dashboard/reports/`. **Manca la creazione lato utente**: nessuna
    mutation `createReport`/`reportUser` esposta al client, nessun hook o schermata mobile per segnalare
- ⏳ 5.2 Sorteggio live/realtime (canale dedicato, non GraphQL subscription) — **non implementato**, nessuna
  subscription o canale realtime trovato nel backend
- 🧩 5.3 Admin dashboard (web) per gestione contenuti/utenti/report — **già in gran parte fatto**, non più
  assente come nella versione precedente di questo file: pagine reali per categories, list-categories,
  memberships, notifications, payments, reports, tags, users, feedback (`web/src/app/(admin)/dashboard/`).
  Completezza di dettaglio non riverificata pagina per pagina in questo giro
- ⏳ 5.4 Testing end-to-end, bug fix — nessuna test suite automatica nel progetto (`mobile/package.json`
  non ha script `test`); verifiche fatte finora sono manuali (vedi `TODO.md`, `ONDATA-*.md`)
- ⏳ 5.5 Submission store (Play Store / App Store review) — non iniziato

### Test

- 🧩 T5.1 Invio report (bug/feedback/segnalazione utente) arriva in admin dashboard — vero solo per
  `UserFeedback`, non per `Report` (manca la creazione lato utente, vedi 5.1)
- ⏳ T5.2 Sorteggio live visibile in tempo reale a tutti i membri collegati del gruppo
- ⏳ T5.3 Admin può gestire utenti/contenuti/report da dashboard
- ⏳ T5.4 Build store (Android/iOS) passa la review

---

## Grafica esterna

- ✅ Confermata fatta dall'utente (01/12/2026). Compariva due volte in `SUBROAD.md` (macro categoria +
  micro task "Home") senza una definizione scritta di cosa comprendesse esattamente — non riverificabile
  sul codice perché non era un difetto puntuale, ma segnata come completa su indicazione diretta.

## Extra (post-lancio)

- ⏳ E.1 Extra App #1 (film/serie TV) collegata
- ⏳ E.2 Estrazione programmata/countdown

### Test

- ⏳ TE.1 Collegamento tra le due app scambia dati correttamente
- ⏳ TE.2 Countdown/estrazione programmata parte e notifica all'orario previsto
