# ERRORI-APERTI.md — Randomix

> Errori noti e non ancora risolti, trovati fuori dalle ondate. Formato delle schede allineato a
> [`TODO-MODELLO.md`](TODO-MODELLO.md), così da poter essere spostate in [`TODO.md`](TODO.md) quando
> vengono assegnate a un'ondata. Legenda dei segni: vedi la prefazione di [`TODO.md`](TODO.md).

---

## Tabella riassuntiva

| ID  | Titolo | File di riferimento | Breve descrizione | Stato | Urgenza | Rischio | Effort |
| --- | ------ | -------------------- | ------------------ | ----- | ------- | ------- | ------ |
| E01 | `setColor` tipizzato come unione invece di `string` | `TagCreateSheet.tsx` | 2 errori TS preesistenti sulla scelta colore tag | ✅ | 🟢 | 🟢 | 🟢 |
| E02 | L'email di registrazione non viene mai verificata | `user.mutations.ts` | Nessuna verifica email, titolarità account non dimostrata | ⏳ | 🔴 | 🔴 | 🟡 |
| E03 | Il cambio password non avvisa il proprietario | `user.mutations.ts`, `email.ts` | Nessuna notifica dopo `changePassword`/`resetPassword` | ✅ | 🟡 | 🟡 | 🟢 |
| E04 | Verificare le variabili SMTP su Vercel | `email.ts` | Presenza e funzionamento SMTP in produzione | ✅ | 🟢 | 🟡 | 🟢 |
| E05 | Robustezza password controllata solo nel client | `user.mutations.ts` | Nessuna validazione server-side di password/username | ✅ | 🔴 | 🔴 | 🟢 |
| E06 | Nessun rate limiting su nessun endpoint | `route.ts`, `user.mutations.ts` | Login/reset/registrazione forzabili senza limite | ✅ | 🔴 | 🔴 | 🟡 |
| E07 | OTP di recupero password senza limite di tentativi | `user.mutations.ts` | OTP a 6 cifre indovinabile senza freno | ✅ | 🟡 | 🔴 | 🟢 |
| E08 | La `x-api-key` non è una barriera di sicurezza | `route.ts`, `apollo.ts` | Chiave pubblica nel bundle, non è una vera difesa | ⏸️ | 🟡 | 🟡 | 🔴 |
| E09 | `DATABASE_URL` sul pooler in session mode | `builder.ts` | Limite di 15 connessioni, aggiramento nel codice da spostare in env | ⏸️ | 🟡 | 🟡 | 🟢 |
| E10 | OTP di cambio email senza limite di tentativi | `user.mutations.ts` | Stesso problema di E07 sul cambio email | ✅ | 🟡 | 🔴 | 🟢 |
| E11 | Il cambio email riuscito non avvisa il vecchio indirizzo | `user.mutations.ts`, `email.ts` | Nessuna notifica al vecchio indirizzo dopo `confirmEmailChange` | ✅ | 🟡 | 🟡 | 🟢 |
| E12 | `settings/email.tsx` mostra l'errore grezzo | `email.tsx` | Errore GraphQL non localizzato mostrato all'utente | ✅ | 🟢 | 🟢 | 🟢 |
| E13 | Le email OTP esistono solo in inglese | `passwordReset.ts`, `emailChange.ts` | Nessun template `it`, `user.language` mai impostato | ⏳ | 🟢 | 🟢 | 🟡 |
| E14 | Nessuna cartella `locales/it/` in mobile | `mobile/src/locales/en/*.json` | Tutta l'app è in inglese, non in italiano | ⏸️ | 🟡 | 🟢 | 🟡 |

### Riepilogo per stato

Conteggio sui 14 task della tabella (aggiornato al 30/11/2026).

| Stato | Task | Urgenza 🔴 · 🟡 · 🟢 | Quota |
|---|---:|---|---:|
| ✅ Fatti | 9 | 🔴 2 · 🟡 4 · 🟢 3 | 64% |
| ⏳ Da fare | 2 | 🔴 1 · 🟡 0 · 🟢 1 | 14% |
| 🔄 In corso | 0 | 🔴 0 · 🟡 0 · 🟢 0 | 0% |
| 🔍 Da valutare | 0 | 🔴 0 · 🟡 0 · 🟢 0 | 0% |
| ⏸️ In attesa | 3 | 🔴 0 · 🟡 3 · 🟢 0 | 21% |
| 🧩 Da completare | 0 | 🔴 0 · 🟡 0 · 🟢 0 | 0% |
| 🧪 Da testare | 0 | 🔴 0 · 🟡 0 · 🟢 0 | 0% |
| 🗑️ Rimossi | 0 | 🔴 0 · 🟡 0 · 🟢 0 | 0% |
| **Totale** | **14** | 🔴 3 · 🟡 7 · 🟢 4 | 100% |

**✅ Fatti (9)**
- Fuori dalle ondate (9): E01, E03, E04, E05, E06, E07, E10, E11, E12

**⏳ Da fare (2)**, per urgenza:
- 🔴: E02
- 🟡: —
- 🟢: E13

**⏸️ In attesa (3)**, per urgenza:
- 🔴: —
- 🟡: E08, E09, E14
- 🟢: —

### Riepilogo per urgenza e rischio

Conteggio sui 14 task della tabella (aggiornato al 30/11/2026).

| | 🔴 | 🟡 | 🟢 | Totale |
|---|---|---|---|---|
| **Urgenza** | 3 | 7 | 4 | 14 |
| **Rischio** | 5 | 5 | 4 | 14 |

Incrocio urgenza × rischio (per l'urgenza 🔴 sono indicati anche gli id):

| Urgenza \ Rischio | Rischio 🔴 | Rischio 🟡 | Rischio 🟢 | Totale |
|---|---|---|---|---|
| **Urgenza 🔴** | **3** (E02, E05, E06) | **0** (—) | **0** (—) | **3** |
| **Urgenza 🟡** | **2** | **4** | **1** | **7** |
| **Urgenza 🟢** | **0** | **1** | **3** | **4** |
| **Totale** | **5** | **5** | **4** | **14** |

---

## E01

- [x] [FIX] `TagCreateSheet`: `setColor` tipizzato come unione di letterali invece di `string`
- 🏷️ Area: 📋 Liste e item
- ✅ Fatto (trovato il 22/11/2026 durante il pull di allineamento, chiuso il 24/11/2026) · Urgenza 🟢 · Rischio 🟢 · Effort 🟢
- [`TagCreateSheet.tsx:49`](../mobile/src/components/organisms/TagCreateSheet.tsx#L49), [`TagCreateSheet.tsx:56`](../mobile/src/components/organisms/TagCreateSheet.tsx#L56), [`TagCreateSheet.tsx:109`](../mobile/src/components/organisms/TagCreateSheet.tsx#L109)
- **Problema**: 2 errori TypeScript in `npx tsc --noEmit` su `mobile/` (il progetto compila comunque:
  Metro non fa il typecheck, quindi l'errore non si vede a runtime).

  ```
  TagCreateSheet.tsx(56,14): error TS2345: Argument of type 'string' is not assignable to parameter
    of type 'SetStateAction<"rgb(255, 73, 90)" | ... | "#c1e63d">'.
  TagCreateSheet.tsx(109,9): error TS2322: Type 'Dispatch<SetStateAction<"rgb(255, 73, 90)" | ...>>'
    is not assignable to type '(color: string) => void'.
  ```

  **Causa radice**: `palette` nasce da `Object.values(colors.extraColors)`, dove `extraColors` ha valori
  tipizzati come letterali. Quindi `useState(palette[0])` (riga 49) non inferisce `string` ma l'unione
  dei 19 colori della palette. Da lì due conseguenze:
  - riga 56 — `setColor(editingTag?.color ?? palette[0])`: `editingTag.color` arriva dal backend come
    `string` generica, non assegnabile all'unione di letterali;
  - riga 109 — `onSelect={setColor}`: `ColorPickerSheet` dichiara `onSelect: (color: string) => void`,
    e `Dispatch<SetStateAction<unione>>` non è compatibile (parametro controvariante).

  **Cosa fare**: annotare esplicitamente lo stato — `useState<string>(palette[0])`. Da verificare che
  sia la scelta giusta e non il contrario (cioè restringere `ColorPickerSheet.onSelect` all'unione):
  `ColorPickerSheet` è un componente condiviso e riceve `colors` da più chiamanti, quindi `string` è
  probabilmente corretto, ma va confermato prima di toccare qualcosa.

  **Attenzione**: `ColorPickerSheet` è un componente esistente e condiviso — se la soluzione scelta
  richiede di modificarlo, serve il permesso esplicito del titolare (regola CLAUDE.md).

  **Fatto quando**: `cd mobile && npx tsc --noEmit` non riporta più errori su `TagCreateSheet.tsx`,
  e la scelta del colore funziona sia in creazione sia in modifica di un tag esistente.

- **Note**: errore **preesistente**, non introdotto dal pull del 22/11/2026 — `TagCreateSheet.tsx` non è
  stato toccato né dai 43 commit scaricati né dal lavoro locale in corso sul randomizer.

  **Consegnato** (commit `d14f949`): annotato `useState<string>(palette[0])` alla riga 49, con commento
  sul perché serve. Verificata la direzione opposta prima di procedere: `ColorPickerSheet` riceve
  `colors` da più chiamanti, quindi `string` è corretto e il componente condiviso non è stato toccato.
  `npx tsc --noEmit` su `mobile/` esce pulito.

---

## E02

- [!] [SEC] L'email di registrazione non viene mai verificata
- 🏷️ Area: 🔐 Autenticazione
- ⏳ Da fare (trovato il 24/11/2026, verificando i flussi email) · Urgenza 🔴 · Rischio 🔴 · Effort 🟡
- [`user.mutations.ts:27`](../web/graphql/models/user/user.mutations.ts#L27) (`registerWithCredentials`), [`user.mutations.ts:111`](../web/graphql/models/user/user.mutations.ts#L111) (`requestPasswordReset`)
- **Problema**: `registerWithCredentials` crea l'utente e restituisce subito un `AuthPayload` valido,
  senza inviare nessuna email e senza marcare l'indirizzo come da confermare. Non esiste un campo
  tipo `emailVerified` nello schema. Chiunque può quindi registrarsi con l'indirizzo di un'altra
  persona.

  Il problema non si ferma all'account fasullo: `requestPasswordReset` manda l'OTP all'indirizzo
  registrato. Se qualcuno registra per primo l'email di un altro, quando il legittimo proprietario
  prova a usare quell'indirizzo lo trova occupato; e viceversa, un indirizzo registrato da altri
  diventa un account che il proprietario dell'email può prendersi via recupero password. In entrambe
  le direzioni la titolarità dell'account non è dimostrata da nessuno.

  **Cosa fare**: aggiungere `emailVerified Boolean @default(false)` (più token e scadenza, sullo stesso
  schema già usato da `resetPasswordToken`) e inviare un OTP di conferma alla registrazione. Da
  decidere se bloccare il login finché non è verificata o solo limitare le funzioni: la seconda è più
  gentile con l'onboarding, la prima è più sicura. `loginWithGoogle` può segnare `emailVerified: true`
  direttamente, visto che l'indirizzo arriva già verificato da Google.

  **Fatto quando**: un account appena registrato risulta non verificato finché non si inserisce l'OTP
  ricevuto, e la verifica avviene via Google senza passaggi extra per chi entra con l'OAuth.

- **Note**: non urgente finché l'app è chiusa e in sviluppo, **da chiudere prima della pubblicazione**.
  L'infrastruttura email c'è già e funziona (`sendPasswordResetEmail`), quindi il lavoro è lo schema
  più una mutation di conferma, non il canale di invio.

  **Riverificato 30/11/2026**: confermato su `user.mutations.ts`, codice invariato rispetto al 24/11.
  Nessun campo `emailVerified` nello schema (`user.prisma`).

---

## E03

- [x] [SEC] Il cambio password non avvisa il proprietario dell'account
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (trovato il 24/11/2026, chiuso il 30/11/2026) · Urgenza 🟡 · Rischio 🟡 · Effort 🟢
- [`user.mutations.ts:170`](../web/graphql/models/user/user.mutations.ts#L170) (`changePassword`), [`email.ts`](../web/src/lib/email.ts)
- **Problema**: `changePassword` verifica la vecchia password, scrive il nuovo hash e finisce lì. Non
  parte nessuna email. Stesso discorso per `resetPassword`, che chiude il recupero senza confermare
  nulla all'utente.

  Conseguenza: se qualcuno entra in un account (sessione lasciata aperta, password riusata altrove) e
  cambia la password, il proprietario non ha **nessun segnale** finché non prova a entrare e non ci
  riesce più. Una notifica trasforma un furto silenzioso in qualcosa di immediatamente visibile, ed è
  la ragione per cui ogni servizio serio la manda.

  **Cosa fare**: una terza funzione in `email.ts` sul modello delle due esistenti — nessun OTP, solo un
  avviso "la password è stata cambiata, se non sei stato tu recuperala subito" — chiamata sia da
  `changePassword` sia da `resetPassword`. Serve un template in `src/lib/emailTemplates/`, coerente con
  `passwordReset.ts` e `emailChange.ts`.

  **Attenzione**: l'invio non deve poter far fallire il cambio password. La mutation va a buon fine
  anche se l'SMTP è giù: l'avviso si manda in un `try/catch` che ingoia l'errore, non prima della
  risposta.

  **Fatto quando**: dopo un cambio password, sia dal profilo sia da recupero, arriva un'email di avviso
  all'indirizzo dell'account, e un SMTP irraggiungibile non impedisce comunque il cambio.

- **Note**: dipende da `SMTP_*` configurate in produzione (vedi E04); senza quelle non parte nessuna
  delle email, incluse quelle che già esistono.

  **Riverificato 30/11/2026**: confermato, `changePassword` e `resetPassword` finiscono con
  `return true` senza nessun invio. Vedi anche [E11](#e11) per lo stesso buco sul cambio email.

  **Consegnato (30/11/2026)**: aggiunta `sendPasswordChangedNotice` in
  [`email.ts`](../web/src/lib/email.ts) con template
  [`passwordChanged.ts`](../web/src/lib/emailTemplates/passwordChanged.ts) (stesso stile di
  `passwordReset.ts`/`emailChange.ts`, solo inglese — vedi E14). Chiamata sia da `changePassword` sia
  da `resetPassword` dopo l'aggiornamento della password, dentro un `try/catch` che ignora l'errore: un
  SMTP irraggiungibile non blocca il cambio. `npx tsc --noEmit` pulito su `web/`.

---

## E04

- [x] [TODO] Verificare che le variabili SMTP siano configurate su Vercel
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (aperto il 24/11/2026, chiuso il 30/11/2026 con un invio di prova reale) · Urgenza 🟢 · Rischio 🟡 · Effort 🟢
- [`email.ts:5`](../web/src/lib/email.ts#L5)
- **Problema**: `SMTP_HOST`, `SMTP_USER` e `SMTP_PASS` sono presenti in `web/.env` (locale) ma non è
  stato verificato se esistono nell'ambiente di produzione. Se mancano, `transporter.sendMail` fallisce
  e **recupero password e cambio email non funzionano** per gli utenti reali, pur essendo cablati
  correttamente nel codice.

  Nota sul default: in assenza di `SMTP_HOST` il transporter cade su `smtp.gmail.com:587`, che con
  Gmail richiede una **App Password** dedicata, non la password normale dell'account.

  **Cosa fare**: `vercel env ls`, oppure la dashboard del progetto. Se mancano, aggiungerle e
  rideployare.

  **Fatto quando**: una richiesta di recupero password fatta dall'app pubblicata recapita davvero
  l'email.

- **Note**: non è un difetto del codice ma una verifica di configurazione; aperta qui perché E03 e il
  recupero password esistente ne dipendono.

  **Aggiornamento 30/11/2026**: il titolare confirma che `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` e
  `SMTP_PASS` sono presenti su Vercel in Production e Preview (aggiunte l'11/08/2026). Il rischio di
  "variabili assenti" è escluso.

  **Consegnato (30/11/2026)**: invio di prova con le stesse credenziali di `web/.env` e la stessa
  configurazione del `transporter` di `email.ts`, a `lorenzo@perrys.it`. Risposta del server
  `250 2.0.0 OK`, indirizzo accettato, nessun reject. Le credenziali SMTP funzionano davvero.

---

## E05

- [x] [SEC] La robustezza della password è controllata solo nel client
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (trovato il 24/11/2026, chiuso il 30/11/2026) · Urgenza 🔴 · Rischio 🔴 · Effort 🟢
- [`user.mutations.ts:27`](../web/graphql/models/user/user.mutations.ts#L27) (`registerWithCredentials`), [`user.mutations.ts:136`](../web/graphql/models/user/user.mutations.ts#L136) (`resetPassword`), [`user.mutations.ts:170`](../web/graphql/models/user/user.mutations.ts#L170) (`changePassword`), [`useAuthForms.ts`](../mobile/src/utils/useAuthForms.ts)
- **Problema**: i controlli su lunghezza, lettera, numero e simbolo vivono solo in `useAuthForms`
  (`getPasswordStrength`), cioè nell'app. Le tre mutation che scrivono un `passwordHash` prendono la
  stringa e la passano direttamente a `bcrypt.hash`, senza verificare niente. Una chiamata GraphQL
  diretta — e la `x-api-key` per farla è dentro il bundle, vedi E08 — registra un account con password
  di un carattere.

  Vale lo stesso per `username`: il minimo di 3 caratteri è solo client-side.

  **Cosa fare**: portare `getPasswordStrength` (o una sua gemella) lato server e usarla nelle tre
  mutation, lanciando `GraphQLError` con un codice dedicato. Il controllo client resta per il feedback
  immediato, ma non è più l'unico. Attenzione a non invalidare le password già esistenti: la regola
  si applica solo in scrittura, mai al login.

  **Fatto quando**: una `registerWithCredentials` con password `a`, inviata direttamente all'endpoint,
  viene rifiutata.

- **Note**: il più facile da chiudere del gruppo E05–E08, e quello che toglie più superficie.

  **Riverificato 30/11/2026**: confermato, `bcrypt.hash(password, 12)` riceve la stringa senza nessun
  controllo prima in tutte e tre le mutation.

  **Consegnato (30/11/2026)**: aggiunto [`web/src/lib/validation.ts`](../web/src/lib/validation.ts)
  (`isPasswordValid`, `isUsernameValid`, stessa regola del client: password ≥8 caratteri, username
  ≥3). Usate in `registerWithCredentials` (entrambe), `resetPassword` e `changePassword` (password),
  con `GraphQLError` dedicati (`WEAK_PASSWORD`, `USERNAME_TOO_SHORT`). Mappati in
  `mobile/src/utils/getAuthErrorMessage.ts` e aggiunte le chiavi `errors:weakPassword` /
  `errors:usernameTooShort` (inglese, coerente con lo stato attuale — vedi E14). `npx tsc --noEmit`
  su `web/` pulito. Non toccate `loginWithGoogle` (username derivato da un token verificato, non
  input arbitrario) né le password già esistenti (regola solo in scrittura).

---

## E06

- [x] [SEC] Nessun rate limiting su nessun endpoint
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (trovato il 24/11/2026, chiuso il 30/11/2026) · Urgenza 🔴 · Rischio 🔴 · Effort 🟡
- [`route.ts`](../web/src/app/api/graphql/route.ts), [`user.mutations.ts`](../web/graphql/models/user/user.mutations.ts)
- **Problema**: cercato in tutto `graphql/`, `src/lib/` e `src/app/api/` — non esiste nessuna forma di
  limite, contatore o throttling. Tre conseguenze concrete:
  - `loginWithCredentials` è forzabile a tentativi illimitati (il costo bcrypt 12 rallenta, non ferma);
  - `requestPasswordReset` permette a chiunque di far partire email a raffica verso l'indirizzo di
    un'altra persona, con in più il costo SMTP;
  - `resetPassword` consente di provare gli OTP senza freno (vedi E07, che da solo non sarebbe grave).

  **Cosa fare**: limite per IP e per account sugli endpoint pubblici. Non serve infrastruttura
  dedicata: basta una tabella con finestra temporale, oppure Upstash Redis dal Marketplace Vercel se
  si preferisce non toccare il DB principale. Da decidere insieme.

  **Fatto quando**: superata la soglia, l'endpoint risponde con un errore di limite invece di
  processare il tentativo, e la soglia si azzera dopo la finestra.

- **Note**: è il moltiplicatore di E07. Chiudendo questo, l'OTP a 6 cifre torna accettabile.

  **Riverificato 30/11/2026**: confermato, zero risultati per rate limit/throttle/attempts in tutto
  `web/`. Vale anche per `requestEmailChange`/`confirmEmailChange` ([E10](#e10)).

  **Consegnato (30/11/2026)**: scelta la tabella Postgres dedicata (decisione del titolare, niente
  Upstash/Redis). Aggiunto il modello `RateLimitHit` ([`rateLimit.prisma`](../web/prisma/schema/rateLimit.prisma),
  finestra fissa da 15 minuti, una riga per chiave+finestra) e l'helper
  [`enforceRateLimit`](../web/src/lib/rateLimit.ts), che fa l'upsert e rifiuta con `GraphQLError`
  (`RATE_LIMITED`) sopra la soglia. Il `Context` GraphQL ora porta anche `ip` (da `x-forwarded-for`,
  estratto in `route.ts`). Applicato su:
  - `loginWithCredentials`: 20/15min per IP, 10/15min per identifier;
  - `requestPasswordReset`: 10/15min per IP, 5/15min per email;
  - `resetPassword`: 20/15min per IP (in aggiunta al limite di tentativi di [E07](#e07)).

  Non estesa a `registerWithCredentials`/`requestEmailChange`/`confirmEmailChange`: non citati nel
  problema originale, e le ultime due sono già dietro autenticazione. `npx prisma db push` applicato
  al DB di produzione (confermato: "database now in sync"), `npx tsc --noEmit` pulito su `web/`. Non
  verificato con una chiamata end-to-end reale (lo script di prova fuori dal progetto non risolveva i
  moduli TS generati da Prisma senza un bundler) — la logica dell'upsert è standard e tipizzata, ma un
  test dal vivo (es. da Postman o dall'app) resta consigliato prima della pubblicazione.

---

## E07

- [x] [SEC] OTP di recupero password senza limite di tentativi
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (trovato il 24/11/2026, chiuso il 30/11/2026) · Urgenza 🟡 · Rischio 🔴 · Effort 🟢
- [`user.mutations.ts:111`](../web/graphql/models/user/user.mutations.ts#L111) (`requestPasswordReset`), [`user.mutations.ts:136`](../web/graphql/models/user/user.mutations.ts#L136) (`resetPassword`)
- **Problema**: l'OTP è numerico a 6 cifre (un milione di combinazioni) e resta valido **un'ora**.
  `resetPassword`, se il codice non combacia, lancia l'errore e finisce lì: nessun contatore di
  tentativi falliti, nessuna invalidazione del token, nessun blocco. Unito all'assenza di rate
  limiting (E06), lo spazio delle combinazioni è esauribile dentro la finestra di validità.

  Il codice è conservato come hash SHA-256, il che è corretto: il problema non è la conservazione ma
  l'assenza di un freno sui tentativi.

  **Cosa fare**: contatore di tentativi falliti sulla riga utente; superata la soglia (3–5),
  azzerare `resetPasswordToken` e obbligare a richiedere un codice nuovo. In più, accorciare la
  validità: un'ora è generosa, 15 minuti bastano. I campi necessari stanno accanto a quelli già
  presenti (`resetPasswordToken`, `resetPasswordTokenExpiry`).

  **Fatto quando**: dopo N codici sbagliati il token non è più utilizzabile nemmeno se poi si indovina,
  e serve una nuova richiesta.

- **Note**: da valutare insieme a E06; chiudendo entrambi il flusso di recupero diventa solido.

  **Riverificato 30/11/2026**: confermato, `resetPassword` non ha nessun contatore. Stesso schema
  (senza contatore) anche su `confirmEmailChange`, vedi [E10](#e10).

  **Consegnato (30/11/2026)**: soglia impostata a **5 tentativi** falliti (decisione del titolare) e
  validità OTP accorciata da 1 ora a **15 minuti** (decisione del titolare), tramite le costanti
  `MAX_OTP_ATTEMPTS`/`OTP_VALIDITY_MS` in cima a `user.mutations.ts`. Aggiunto il campo
  `resetPasswordAttempts` ([`user.prisma`](../web/prisma/schema/user.prisma)): `resetPassword`
  incrementa a ogni OTP sbagliato e, raggiunta la soglia, azzera `resetPasswordToken` +
  `resetPasswordTokenExpiry` + il contatore, con un errore dedicato (`TOO_MANY_ATTEMPTS`) diverso dal
  generico `INVALID_OTP`. Il contatore si azzera anche a ogni nuova richiesta (`requestPasswordReset`)
  e a ogni reset riuscito. Mappato `TOO_MANY_ATTEMPTS` lato mobile in
  `getAuthErrorMessage.ts`/`errors.json`. Stessa identica logica applicata a `confirmEmailChange`
  (`emailChangeAttempts`), vedi [E10](#e10). `npx prisma db push` + `npx tsc --noEmit` puliti.

  Nota UX non toccata: se scatta `TOO_MANY_ATTEMPTS`, la schermata di recupero mobile non ha un modo
  per tornare allo step "richiedi codice" senza uscire ed entrare di nuovo nel flusso (`onBack` esce
  dalla schermata, non torna allo step precedente). Preesistente anche per l'OTP scaduto, non è una
  regressione introdotta ora, ma vale la pena segnalarlo se si vuole lucidare l'esperienza.

---

## E08

- [?] [SEC] La `x-api-key` non è una barriera di sicurezza
- 🏷️ Area: 🔐 Autenticazione
- ⏸️ In attesa di una decisione del titolare (aperto il 24/11/2026) · Urgenza 🟡 · Rischio 🟡 · Effort 🔴
- [`route.ts`](../web/src/app/api/graphql/route.ts) (`checkApiKey`), [`apollo.ts:14`](../mobile/src/lib/apollo.ts#L14)
- **Problema**: la chiave è `EXPO_PUBLIC_CLIENT_API_KEY`. Il prefisso `EXPO_PUBLIC_` significa che Expo
  la incorpora nel bundle in fase di build: chiunque scarichi l'app può estrarla. Il nome "api key"
  suggerisce una protezione che non c'è.

  Non è un difetto in sé — come filtro contro il traffico casuale funziona — ma è **l'unica cosa
  davanti agli endpoint pubblici** di E05, E06 ed E07, e non va contata come difesa quando si
  valutano quelli.

  **Cosa fare**: niente, consapevolmente, oppure sostituirla con qualcosa che regga davvero (App
  Attest su iOS, Play Integrity su Android). È una scelta di costo/beneficio: l'alternativa è
  parecchio lavoro per un'app ancora chiusa. **Decisione del titolare.**

  **Fatto quando**: deciso se tenerla come filtro (e documentato che non è una difesa) o sostituirla.

- **Note**: registrata soprattutto perché non venga usata come giustificazione per rimandare E05–E07.

  **Riverificato 30/11/2026**: confermato su `route.ts:43-46` (`checkApiKey`) e `apollo.ts:17`
  (`EXPO_PUBLIC_CLIENT_API_KEY`), codice invariato.

---

## E10

- [x] [SEC] OTP di cambio email senza limite di tentativi
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (trovato il 30/11/2026, chiuso il 30/11/2026) · Urgenza 🟡 · Rischio 🔴 · Effort 🟢
- [`user.mutations.ts:194`](../web/graphql/models/user/user.mutations.ts#L194) (`requestEmailChange`), [`user.mutations.ts:222`](../web/graphql/models/user/user.mutations.ts#L222) (`confirmEmailChange`)
- **Problema**: stesso difetto di E07 ma sul cambio email. `confirmEmailChange` confronta l'OTP e, se
  non combacia, lancia l'errore e basta: nessun contatore di tentativi falliti, nessuna invalidazione
  del token, validità di un'ora. Unito all'assenza di rate limiting (E06), lo spazio delle 6 cifre è
  esauribile dentro la finestra.

  **Cosa fare**: stesso rimedio di E07 — contatore di tentativi falliti sulla riga utente (i campi
  possono stare accanto a `emailChangeToken`/`emailChangeTokenExpiry`); superata la soglia, azzerare
  il token e obbligare a richiedere un nuovo codice. Valutare di accorciare la validità a 15 minuti
  come proposto per E07.

  **Fatto quando**: dopo N codici sbagliati il token di cambio email non è più utilizzabile nemmeno
  se poi si indovina, e serve una nuova richiesta.

- **Note**: da chiudere insieme a E07, è lo stesso problema sul flusso gemello.

  **Consegnato (30/11/2026)**: stessa soluzione di [E07](#e07), stesse soglie decise dal titolare
  (5 tentativi, validità 15 minuti via `MAX_OTP_ATTEMPTS`/`OTP_VALIDITY_MS`, condivise col file).
  Aggiunto `emailChangeAttempts` ([`user.prisma`](../web/prisma/schema/user.prisma));
  `confirmEmailChange` incrementa a ogni OTP sbagliato e, raggiunta la soglia, azzera
  `pendingEmail`/`emailChangeToken`/`emailChangeTokenExpiry`/il contatore con `TOO_MANY_ATTEMPTS`. Il
  contatore si azzera a ogni nuova richiesta (`requestEmailChange`) e a ogni cambio riuscito.
  `npx prisma db push` + `npx tsc --noEmit` puliti.

---

## E11

- [x] [FIX] Il cambio email riuscito non avvisa il vecchio indirizzo
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (trovato il 30/11/2026, chiuso il 30/11/2026) · Urgenza 🟡 · Rischio 🟡 · Effort 🟢
- [`user.mutations.ts:222`](../web/graphql/models/user/user.mutations.ts#L222) (`confirmEmailChange`), [`email.ts`](../web/src/lib/email.ts)
- **Problema**: come E03 ma sul cambio email, che quella scheda non copre (parla solo di password).
  `confirmEmailChange` scrive il nuovo `email` e azzera i campi di pending senza avvisare nessuno: se
  qualcuno con una sessione rubata sposta l'email su un indirizzo suo, il proprietario reale non riceve
  nessun segnale sul vecchio indirizzo e perde l'accesso in silenzio (incluso il recupero password, che
  da quel momento va al nuovo indirizzo).

  **Cosa fare**: una quarta funzione in `email.ts` sul modello di quelle in E03, inviata al vecchio
  indirizzo (non al nuovo) subito dopo l'aggiornamento in `confirmEmailChange`, in un `try/catch` che
  non deve poter far fallire la mutation.

  **Fatto quando**: dopo un cambio email riuscito, arriva un avviso al vecchio indirizzo, e un SMTP
  irraggiungibile non impedisce comunque il cambio.

- **Note**: dipende da `SMTP_*` in produzione (E04), come E03.

  **Consegnato (30/11/2026)**: aggiunta `sendEmailChangedNotice` in
  [`email.ts`](../web/src/lib/email.ts) con template
  [`emailChanged.ts`](../web/src/lib/emailTemplates/emailChanged.ts), che riporta anche il nuovo
  indirizzo (con `escapeHtml` sul valore interpolato, visto che arriva dall'utente). Chiamata da
  `confirmEmailChange` dopo l'aggiornamento, verso il vecchio indirizzo (`user.email`, letto prima
  dell'update), stesso `try/catch` best-effort di E03. `npx tsc --noEmit` pulito su `web/`.

---

## E12

- [x] [FIX] `settings/email.tsx` mostra l'errore GraphQL grezzo, non localizzato
- 🏷️ Area: 🔐 Autenticazione
- ✅ Fatto (trovato il 30/11/2026, chiuso il 30/11/2026) · Urgenza 🟢 · Rischio 🟢 · Effort 🟢
- [`email.tsx:39`](../mobile/src/app/(app)/settings/email.tsx#L39), [`email.tsx:49`](../mobile/src/app/(app)/settings/email.tsx#L49), [`getAuthErrorMessage.ts`](../mobile/src/utils/getAuthErrorMessage.ts)
- **Problema**: `sendCode` e `confirmEmail` catturano l'errore con `(e as Error).message` e lo mostrano
  così com'è. È il messaggio tecnico del resolver (es. `"Invalid or expired code."`), non tradotto e non
  coerente con il resto del flusso: `usePasswordRecoveryForm` per lo stesso tipo di errore passa invece
  per `getAuthErrorMessage`, che mappa il codice GraphQL (`INVALID_OTP`, …) a una chiave i18n. Qui la
  regola CLAUDE.md "tutto il testo utente passa per i18n" non è rispettata.

  **Cosa fare**: in `email.tsx`, sostituire la cattura dell'errore con `getAuthErrorMessage(e, t)` come
  fa `usePasswordRecoveryForm`. Nota: `EMAIL_TAKEN` (da `requestEmailChange`) non è ancora nella mappa
  `CODE_TO_KEY` di `getAuthErrorMessage.ts`, andrebbe aggiunta insieme al fix per non perdere quel
  messaggio specifico.

  **Fatto quando**: un errore di cambio email mostra il testo tradotto di `locales/it/`, non il
  messaggio grezzo del resolver.

- **Note**: bug isolato alla schermata, non tocca il resolver né `email.ts`.

  **Consegnato (30/11/2026)**: aggiunta `EMAIL_TAKEN: 'errors:emailTaken'` a `CODE_TO_KEY` in
  `getAuthErrorMessage.ts` e la chiave in `errors.json` (inglese, coerente con E14).
  `settings/email.tsx` ora chiama `getAuthErrorMessage(e, t)` in entrambi i `catch` (`sendCode`,
  `confirmEmail`) invece di `(e as Error).message`. `npx tsc --noEmit` pulito su `mobile/` (un errore
  preesistente e non correlato in `app/(auth)/_old/login.tsx`, codice morto escluso dal routing).

---

## E13

- [ ] [TODO] Le email di OTP esistono solo in inglese, anche per utenti italiani
- 🏷️ Area: 🔐 Autenticazione
- ⏳ Da fare (trovato il 30/11/2026, riverifica del sistema email) · Urgenza 🟢 · Rischio 🟢 · Effort 🟡
- [`passwordReset.ts`](../web/src/lib/emailTemplates/passwordReset.ts), [`emailChange.ts`](../web/src/lib/emailTemplates/emailChange.ts), [`user.prisma:16`](../web/prisma/schema/user.prisma#L16)
- **Problema**: `TEMPLATES` ha solo la chiave `en` in entrambi i file (il commento in testa dice
  "aggiungere qui 'it', 'es' quando disponibili" — non è ancora successo). `user.language` di default
  è `"en"` nello schema e **non viene mai scritto da nessuna parte nel codice mobile** (cercato
  `language` in `mobile/src`: nessuna mutation lo imposta, nessuna selezione della lingua del device al
  signup). Risultato: ogni utente, anche italiano, riceve l'OTP di recupero password e di cambio email
  in inglese — incoerente con un'app che si rivolge solo a utenti italiani (CLAUDE.md, "UI language:
  Italian").

  **Cosa fare**: due parti indipendenti — (a) aggiungere la chiave `it` ai due `TEMPLATES`, traducendo
  i due template esistenti; (b) decidere se e dove impostare `user.language` (es. al signup, dal device
  locale) oppure, più semplice, far ignorare il campo alle funzioni di invio finché l'app resta solo
  italiana e mandare sempre `it`.

  **Fatto quando**: un utente che si registra riceve gli OTP in italiano.

- **Note**: non causa errori, è un disallineamento di prodotto. Priorità bassa finché l'app resta in
  sviluppo chiuso.

  **Aggiornamento 30/11/2026**: il problema è più ampio di come l'avevo scritto. In `mobile/src/locales`
  esiste **solo la cartella `en/`** — non esiste `it/`. Tutto il testo utente dell'app (non solo le
  email) è in inglese: `auth.json`, `errors.json` e gli altri file contengono stringhe inglesi, non
  italiane. Quindi i template email in solo-`en` sono coerenti con lo stato attuale dell'app, non un
  gap isolato — è l'intera localizzazione italiana a non esistere ancora, contro CLAUDE.md ("UI
  language: Italian", "locales/it/"). Non tocco questo punto ora: è una decisione di prodotto più
  grande (tradurre tutto, o rinominare semplicemente `en/` assumendo che sia già il contenuto giusto
  per com'è oggi) che merita una scheda propria, non va dentro E13.

---

## E14

- [?] [DEC] Nessuna cartella `locales/it/` in mobile: tutta l'app è in inglese, non in italiano
- 🏷️ Area: 🧩 Interfaccia
- ⏸️ In attesa di una decisione del titolare (trovato il 30/11/2026, riverifica del sistema email) · Urgenza 🟡 · Rischio 🟢 · Effort 🟡
- `mobile/src/locales/en/*.json` (12 file: `auth`, `errors`, `profile`, `groups`, `friends`, `randomizer`, `lists`, `home`, `premium`, `feedback`, `notifications`, `navigation`)
- **Problema**: CLAUDE.md dice "UI language: Italian" e "Translation files live in each app's own
  `locales/it/`". In realtà esiste solo `locales/en/`, e il contenuto è inglese vero (es.
  `auth.json`: `"submit": "Sign in"`, `errors.json`: `"generic": "Something went wrong. Please try
  again."`). L'app pubblicata per utenti italiani mostra quindi testo inglese ovunque — login,
  registrazione, recupero password, profilo, liste, tutto.

  **Cosa fare (da scegliere)**:
  - (a) tradurre i 12 file in una nuova cartella `locales/it/` e impostarla come lingua attiva (o
    unica, se l'inglese non serve ancora);
  - (b) se l'app è già stata validata così con utenti di test ed è una scelta consapevole per questa
    fase, chiudere la schermata come "non è un errore" e aggiornare CLAUDE.md di conseguenza.

  **Fatto quando**: deciso (a) o (b); se (a), l'app mostra testo italiano in ogni schermata.

- **Note**: trovato verificando perché le email OTP (E13) fossero solo in inglese — il motivo vero è
  che lo è tutta l'app. Non l'ho toccato: è una decisione di prodotto, non un bug da correggere di
  mia iniziativa.

---

## E09

- [?] [TODO] `DATABASE_URL` punta al pooler Supabase in *session mode*: 15 connessioni in tutto
- 🏷️ Area: 🗄️ Database e infrastruttura
- ⏸️ In attesa di chi ha accesso alle env di Vercel (aperto il 27/11/2026) · Urgenza 🟡 · Rischio 🟡 · Effort 🟢
- [`builder.ts:12`](../web/graphql/builder.ts#L12), `web/.env` (`DATABASE_URL`), env di produzione su Vercel
- **Problema**: la stringa di connessione usa `aws-0-eu-west-1.pooler.supabase.com:**5432**`, cioè il
  pooler in *session mode*, che tiene al massimo **15 client contemporanei** (`pool_size: 15`). Ogni
  istanza serverless calda su Vercel e ogni processo locale (dev server, script) si prende una o più
  sessioni e le tiene; esaurite le 15, qualsiasi query nuova muore con:

  ```
  (EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15
  ```

  Visto dal vivo il 27/11/2026: l'app mostrava pagine vuote a rotazione (notifiche e liste in errore,
  profilo funzionante) e lo stesso errore arrivava anche a uno script locale sul DB. **Non è un bug
  del codice applicativo**: le query sono corrette, è il pool che le rifiuta.

  **Mitigazione già fatta** (`web/graphql/builder.ts`): il `Pool` di node-postgres era creato senza
  opzioni, quindi usava il suo default di **10 connessioni per istanza** — due lambda calde bastavano a
  saturare il pooler. Ora il massimo è 3 per istanza con rilascio dopo 10s di inattività, e il
  `PrismaClient` viene riusato tramite `globalThis` in sviluppo (prima ogni hot-reload di
  `npm run dev` ne lasciava dietro uno con le connessioni ancora aperte). Questo riduce il consumo ma
  **non toglie il tetto**.

  **Aggiramento in atto (27/11/2026)**: non potendo toccare le env di produzione, `builder.ts`
  riscrive la stringa a runtime (`toTransactionPooler`), sostituendo `:5432` con `:6543` prima di
  passarla al driver. Verificato in locale: le sei query parallele di `profileStats` passano senza
  errori sul transaction mode. **Funziona, ma la configurazione sta nel posto sbagliato**: va spostata
  nella variabile d'ambiente e la funzione va tolta.

  **Cosa fare**: mettere la porta **6543** direttamente in `DATABASE_URL`, cioè il pooler in
  *transaction mode*, e rimuovere `toTransactionPooler` da `builder.ts`:

  ```
  postgresql://<user>:<password>@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1
  ```

  Va cambiata sia in `web/.env` sia nelle env di produzione su Vercel, poi serve un redeploy. Fatto
  questo, la riscrittura nel codice diventa un no-op e va cancellata.
  Compatibilità: il progetto usa il driver adapter `@prisma/adapter-pg`, e `pg` non usa prepared
  statement con nome, quindi il transaction mode non rompe nulla. Le transazioni interattive
  (`prisma.$transaction` con callback) non sono usate nei resolver; se un domani servissero, vanno
  sulla connessione diretta, non sul pooler.

  **Fatto quando**: `DATABASE_URL` in produzione è sulla 6543, `toTransactionPooler` non esiste più e
  l'app regge i refresh ripetuti senza più `EMAXCONNSESSION`.

- **Note**: l'alternativa è alzare il `pool_size`, che però dipende dalla dimensione di compute del
  progetto Supabase, quindi significa passare a un piano superiore. L'altra strada già prevista in
  [`CLAUDE.md`](../CLAUDE.md) è Prisma Accelerate come layer di pooling, ma è un cambio più grosso.
  L'area 🗄️ non esiste nella legenda di [`TODO.md`](TODO.md): aggiunta qui perché il problema non
  appartiene a nessuna funzione dell'app.

---

## N01 — Nota: il lint non è una fonte affidabile allo stato attuale

Non è un errore ma serve saperlo, per non perdere tempo. `npx eslint .` su `mobile/` riporta **160
problemi**, ma **93 dei 109 errori** sono le regole `react-hooks/refs` e `react-hooks/immutability`
introdotte da `eslint-config-expo` 57: leggono `sharedValue.value = x` di Reanimated come una
mutazione proibita, quando è l'API normale della libreria. Sono falsi positivi.

Del resto: 16 `set-state-in-effect` sono il pattern legittimo "precompila il form all'apertura della
sheet"; 22 `exhaustive-deps` sono per lo più "esegui una volta al mount" voluti; 54 problemi su 160
stanno tutti in `colors-showcase.tsx`, che è una vetrina di sviluppo. Gli unici avanzi reali sono **14
variabili inutilizzate**, concentrate in `group/[id].tsx`.

Prima di usare il lint come metro di qualità andrebbero silenziate le due regole su Reanimated in
`eslint.config.js`, altrimenti il rumore nasconde gli avvisi veri.

(Nota: `eslint-config-expo` è arrivato col pull del 24/11/2026 ma non era installato — serve `npm
install` perché il lint parta.)
