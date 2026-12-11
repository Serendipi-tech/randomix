# Indice — report Gruppi

Report prodotti per informare le decisioni del titolare sulla feature Gruppi (non piani di lavoro).

| Report | Data | Oggetto | Sintesi |
|---|---|---|---|
| [`stato-mvp-25-11-2026.md`](stato-mvp-25-11-2026.md) | 25/11/2026 | Decisione T29: Gruppi dentro o fuori dall'MVP | CRUD gruppo/membri/liste condivise funzionante; randomizzatore e merge liste (il cuore della feature) disabilitati dal refactor Item; Sfide e notifiche di gruppo inesistenti |
| [`valutazione-item-condiviso-01-12-2026.md`](valutazione-item-condiviso-01-12-2026.md) | 01/12/2026 | Valutazione proposta: item condiviso per i Gruppi, da `List_UserItem` a un modello dedicato | Modificare `List_UserItem` resta sconsigliato (riapre la regressione di `1525bd7`); il bisogno di fondo (niente duplicati nel sorteggio di gruppo) è reale e scoped ai Gruppi — risposta: nuovo modello `GroupItem`, creabile direttamente e collegabile a più `User_Item` in merge |
