# Indice — report Gruppi

Report prodotti per informare le decisioni del titolare sulla feature Gruppi (non piani di lavoro).

| Report | Data | Oggetto | Sintesi |
|---|---|---|---|
| [`stato-mvp-25-11-2026.md`](stato-mvp-25-11-2026.md) | 25/11/2026 | Decisione T29: Gruppi dentro o fuori dall'MVP | CRUD gruppo/membri/liste condivise funzionante; randomizzatore e merge liste (il cuore della feature) disabilitati dal refactor Item; Sfide e notifiche di gruppo inesistenti |
| [`valutazione-item-condiviso-01-12-2026.md`](valutazione-item-condiviso-01-12-2026.md) | 01/12/2026 | Valutazione proposta: `List_UserItem` come item condiviso (array di `User_Item`) | Sconsigliata — reintroduce l'`Item` condiviso già rimosso da `1525bd7`, non risolve il merge cross-lista, sposta complessità (contatori/ownership) senza eliminarla; alternativa proposta: tabella di merge scoped a `GroupList` |
