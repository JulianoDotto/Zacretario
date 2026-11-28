# Card number in the title

Small change made together with card #9 ("Testar automaticamente os cards em Para teste"), in the same pull request.

## Intent

Every card on the "Zacretário" board shows its Trello number in the title, as in `(#9) Testar automaticamente os cards em Para teste`, so Juliano can refer to a card by its number at a glance. Trello hides the number in its interface; the number is the one the agent already uses in the branch (`card/9-<slug>`).

## Goals

- Every open card's title starts with `(#N) `, where `N` is the card's Trello number (`idShort`).
- It holds for cards made by the `novo-card` skill and for cards made by hand in Trello.
- A wrong or missing prefix is put right by itself (renamed by mistake, a copied card carrying another card's number).

## Non-goals

- A counter of our own or a `ZAC-` code: the Trello number is the code.
- Putting the number in PR titles or commit messages.

## Anti-goals

- A loop of renames: renaming a card fires a new webhook, which must do nothing.
- A branch name with the prefix in it (`card/9-9-testar-...`).

## Approaches

- **A. The listener sets it (chosen).** *Kanban: card movido* already receives every board event. A second branch reacts to `createCard` and to a rename (`updateCard` with `data.old.name`) and, if the title does not start with the right `(#N) `, renames the card. Covers every card; costs one more change to the production listener, which card #9 promotes anyway.
- **B. `novo-card` sets it.** No n8n change, but cards made by hand stay without the number.

## Design

- **`workflows/code/kanban-titulo.js`** (Code node "Numerar título", one item at a time): takes the webhook action and returns `{ cardId, name }` when the card needs a new title, or nothing. It strips any leading `(#<digits>)` and spaces and puts `(#<idShort>) ` in front. A title that is already right gives no rename, which ends the loop. Tests in `workflows/code/tests/kanban-titulo.test.js`: new card without prefix, already right, wrong number, rename that dropped the prefix, a list move (ignored), an empty remainder.
- **`workflows/kanban-card-movido.json`**: from the trigger, a second branch: "Numerar título" → filter → Trello "update card" (name). The Code node itself picks the events: every way a card arrives (`createCard`, `copyCard`, `moveCardToBoard`, `convertToCardFromCheckItem`, `emailCard`) and a rename (`updateCard` with `old.name`). The slot branch is unchanged.
- **Agent prompt** (`.github/kanban-agente/prompt.md`) and the tester prompt from card #9: the slug leaves out the `(#N) ` prefix, so the branch stays `card/<idShort>-<slug>`.
- **Existing cards:** renamed once, by hand through the Trello MCP, after the listener is in production (or before; the listener leaves right titles alone).
- **Docs:** `docs/kanban.md` ("A card": the title starts with `(#N)`, set by the listener) and `novo-card` (it writes the title without the number; the listener adds it).

## Left to the builder

- Which n8n Trello node operation to use for the rename (node `update` with `name`, or an HTTP request on `PUT /cards/{id}`), keeping the credential as the only place with the address.
