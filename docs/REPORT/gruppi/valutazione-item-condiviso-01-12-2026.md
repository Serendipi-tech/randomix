# Gruppi — valutazione proposta "item condiviso" (da `List_UserItem` a `GroupItem`)

Report di valutazione di una proposta di modifica schema, non un piano di lavoro: nessuna azione
eseguita, nessuna stima di effort.

---

## 0. Proposta esaminata

Modificare `List_UserItem` (oggi puro join `List`↔`User_Item` con contatori randomizer — vedi
`web/prisma/schema/list.prisma:25-42`) aggiungendo le colonne identitarie di `User_Item` (nome,
categoria, descrizione) e collegandolo a un **array** di `User_Item`. `List_UserItem` diventerebbe
così un'entità "item" a sé stante, capace di esistere da sola o di avere agganciati uno o più
`User_Item` come overlay personale (stato, note, tag, isHidden, rating).

Obiettivo dichiarato: dare un punto strutturale su cui ancorare il merge/dedup di item richiesto dai
Gruppi (`docs/PLANES/gruppi.md` §2), evitando di ricostruirlo a runtime con confronto fuzzy sul nome.

---

## 1. Cosa risolverebbe

Fornirebbe effettivamente un record unico su cui più utenti potrebbero agganciare il proprio
`User_Item` per "lo stesso elemento" — un punto di aggregazione strutturale invece che calcolato.

---

## 2. Criticità rilevate

### 2.1 Ripropone ciò che `1525bd7` ha smontato deliberatamente

Il commit `1525bd7` (`feat(items): replace shared Item catalog and CATEGORY enum with personal items
and Category model`, 22/09/2026) ha rimosso l'`Item` condiviso con una motivazione esplicita nel suo
messaggio: *"Rating now ties to a personal User_Item instead of the shared Item, dropping cross-user
average rating/reviews (no longer meaningful)"*. Nome/descrizione/rating condivisi tra utenti diversi
non erano semanticamente validi — due utenti con un item chiamato "Pizza" non intendono la stessa
istanza di significato. Spostare l'identità su `List_UserItem` reintroduce la stessa ambiguità sotto
un altro nome: non è un'estensione del modello attuale, è un ritorno al modello precedente, già
scartato con una motivazione specifica e verificata in produzione (migrazione dati documentata nello
stesso commit).

### 2.2 Non risolve il problema che dovrebbe risolvere

Il merge di gruppo serve a unificare item tra **liste personali diverse** (una per membro) dentro una
`GroupList` (`web/prisma/schema/group.prisma:52-75`, relazione `memberLists: List[]`). Ma
`List_UserItem` ha oggi un `listId` singolo (`@@unique([listId, userItemId])`): per farlo "contenitore
condiviso" tra membri andrebbe scollegato da una lista specifica — il che lo trasforma di fatto in un
catalogo globale per nome, cioè l'`Item` di prima con un nome diverso. In ogni caso resta necessaria la
logica di confronto-per-nome e conferma utente per decidere a quale riga agganciare un nuovo
`User_Item`: lo schema proposto non elimina questo passaggio, sposta solo *dove* viene salvato il
risultato del merge.

### 2.3 I contatori randomizer non possono restare dove sono

`count`/`skippedCount`/`acceptedCount` su `List_UserItem` sono oggi per-utente-per-lista (quante volte
*io* ho skippato *questo* item in *questa* lista — vedi i commenti in `list.prisma:33-36`). Se
`List_UserItem` diventa il genitore condiviso di più `User_Item`, questi contatori non possono restare
sulla stessa riga (diventerebbero condivisi tra utenti, comportamento errato): andrebbero spostati in
una nuova tabella di join sottostante — che è esattamente il ruolo che `List_UserItem` svolge oggi.
Risultato netto: si aggiunge un livello di indirection, non se ne elimina uno.

### 2.4 Identità e stato personale tornano a vivere su due tabelle

`User_Item` oggi è deliberatamente "tutto in un posto" — nome, categoria, stato, tag, note in un'unica
riga (commento in `web/prisma/schema/item.prisma:1`: *"Sostituito dal nuovo User_Item... item non più
condiviso tra utenti, ma personale"*). Con la proposta, identità (nome/categoria/descrizione) e stato
personale (status/note/tag/isHidden/rating) tornerebbero su tabelle separate — più join per ogni
lettura, più casi limite su chi può modificare nome/categoria di un item con più `User_Item` agganciati
(se li ha due utenti diversi, chi decide una correzione del nome?).

### 2.5 "Item che vive da solo" è un caso ambiguo

Un `List_UserItem` senza nessun `User_Item` agganciato è un'identità senza proprietario: nessuno stato,
nessun rating, nessuna regola chiara su chi può modificarlo/eliminarlo. Andrebbe progettata da zero una
semantica di ownership/permessi che oggi non esiste in nessuna forma nel modello.

---

## 3. Alternativa valutata

Non toccare `User_Item`/`List_UserItem`: sono il modello "personale" voluto esplicitamente dal refactor
di settembre e usato in tutta l'app (home, liste, draw, rating). Trattare il merge di gruppo come
bisogno isolato a un solo punto (`GroupList`), con un modello nuovo e **scoped lì**:

- tabella dedicata (es. `GroupList_MergedItem`) con relazione many-to-many verso `User_Item` per id;
- costruita dal flusso fuzzy-match + conferma manuale + scorporo già previsto in
  `docs/PLANES/gruppi.md` §2.

Questo confina la complessità della condivisione (identità comune tra utenti) esattamente dove serve
— i Gruppi — senza propagarla al modello base usato da tutto il resto dell'app, e senza riaprire i
problemi che `1525bd7` aveva già risolto.

---

## 4. Conclusione (proposta originale)

Proposta sconsigliata nella forma esaminata: risolve solo in apparenza il problema del merge (§2.2),
introduce una regressione architetturale già affrontata e documentata (§2.1), e sposta complessità
(contatori, ownership) senza eliminarla (§2.3, §2.5). L'alternativa in §3 isola il lavoro nuovo ai
Gruppi, coerente con la direzione già presa dal resto della base di codice.

---

## 5. Revisione 01/12/2026 — ambito circoscritto ai Gruppi

Controargomento del titolare: l'item condiviso è stato eliminato **a livello globale**, ma per i
Gruppi specificamente resta utile. Se più membri importano liste con item simili, senza un punto di
unificazione il sorteggio di gruppo pesca dall'unione grezza dei `User_Item` di tutti i membri — lo
stesso elemento concettuale (es. "Pizza" di due membri diversi) viene trattato come due elementi
distinti, duplicando le probabilità di uscita invece di contarlo una volta.

### 5.1 Perché cambia la valutazione

Le criticità §2.1-2.2 nascevano da un'obiezione **semantica globale**: due utenti qualsiasi con un
item chiamato "Pizza" non intendono la stessa istanza di significato, quindi condividerne l'identità è
sbagliato in generale (motivazione originale di `1525bd7`). Dentro un gruppo questa obiezione si
rovescia: i membri hanno già scelto di condividere quel contesto (hanno importato le liste in una
`GroupList` comune), quindi trattare "Pizza" di A e "Pizza" di B come lo stesso elemento sorteggiabile
è l'effetto **voluto**, non un'ambiguità da evitare. Il problema non era l'idea di un'identità
condivisa, ma il suo ambito: globale (sbagliato) vs. Gruppi (corretto).

### 5.2 Modello rivisto: `GroupItem`, non `List_UserItem`

Non modificare `List_UserItem`/`User_Item` (resta valido tutto §2.3-2.4: sono nel percorso di ogni
lista personale dell'app, toccarli espone l'intera app a regressioni per un bisogno isolato ai Gruppi).
Introdurre invece un **modello nuovo, scoped a `GroupList`** — `GroupItem` — che evolve l'alternativa
già proposta in §3 (`GroupList_MergedItem`) aggiungendo la capacità di creazione diretta:

- **identità propria** (nome, categoria, descrizione): un `GroupItem` può essere creato direttamente
  da admin/membri del gruppo, senza dover derivare da nessuna lista personale — risponde al punto §1
  di `docs/PLANES/gruppi.md` ("aggiungere item alla lista di gruppo"), lasciato aperto in quel piano.
- **relazione many-to-many verso `User_Item`**: quando una lista viene importata in una `GroupList`
  (`addListToGroupList`), il flusso di merge (fuzzy-match + conferma, già previsto in
  `docs/PLANES/gruppi.md` §2) aggancia i `User_Item` esistenti dei membri allo stesso `GroupItem`
  invece di lasciarli come righe indipendenti.
- Il randomizzatore di gruppo pesca da `GroupItem` (una riga = un elemento sorteggiabile): i duplicati
  spariscono per costruzione, non per un confronto a runtime a ogni draw.

Perché questo scoping risolve le criticità originali invece di spostarle:

| Criticità originale | Perché non si applica più a `GroupItem` |
|---|---|
| §2.1 (ripropone l'`Item` condiviso globale) | Non tocca `User_Item`/`List_UserItem`: è un modello aggiuntivo, isolato ai resolver/schermate di Gruppi |
| §2.2 (non risolve il merge cross-lista) | `GroupItem` non è pinnato a una `List` (a differenza di `List_UserItem`, `@@unique([listId, userItemId])`): aggrega naturalmente across le liste di membri diversi |
| §2.3 (contatori di randomizer in conflitto) | I contatori del draw di gruppo (`count`/`skipped`/`accepted`) vivono su `GroupItem` stesso, senza sovrapporsi a quelli personali di `List_UserItem` — sono concettualmente due cose diverse, non più sulla stessa riga |
| §2.4 (nome/categoria senza un proprietario chiaro) | Il nome canonico si decide al momento della conferma del merge (stessa UI di conferma già prevista), non è ambiguo in automatico |
| §2.5 ("item che vive da solo" senza ownership) | Ownership = ruolo di gruppo (`creatorId` + `ROLES_GROUP`), stesso pattern già usato da `GroupList.creatorId` — niente di nuovo da inventare |

**Coerenza con l'intento già scritto nello schema**: `Group_User.autoUpdateItems`
(`group.prisma:33`, commento *"non ha harry potter, viene randomizzato, glielo crea come in
progress"*) anticipa esattamente questo comportamento — un `GroupItem` accettato può, per i membri con
`autoUpdateItems=true`, aggiornare il loro `User_Item` collegato o crearne uno nuovo se non lo hanno.
Il campo esiste già e non è mai stato usato: `GroupItem` gli dà finalmente un punto di innesco.

---

## 6. Conclusione finale

La proposta originale (§0, modificare `List_UserItem`) resta sconsigliata per i motivi in §2. Il
bisogno di fondo che l'ha motivata — evitare duplicati nel sorteggio di gruppo quando più membri
importano item simili — è reale e specifico ai Gruppi, non un errore di impostazione. La risposta
corretta è un modello nuovo e isolato (`GroupItem`, evoluzione di `GroupList_MergedItem` di §3) che
copre sia la creazione diretta sia il merge da liste personali, senza toccare `User_Item`/
`List_UserItem` né riaprire la regressione di `1525bd7`.
