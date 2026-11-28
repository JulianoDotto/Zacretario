# Card tester and card number in the title — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A second GitHub Actions agent tests every card that reaches "Para teste" in n8n-teste and moves it to "Pronto para o merge", blocks it or tags it "Fator humano necessário". The listener also keeps `(#N) ` at the start of every card title.

**Architecture:** The production listener *Kanban: card movido* (id `gcskfYPYva5cCmgn`) gains a `card-para-teste` dispatch (decided in `kanban-decidir.js`) and a second branch that renames cards (`kanban-titulo.js`). The tester is `.github/workflows/kanban-testador.yml` with its own prompt and a read-only token and allowlist.

**Tech Stack:** n8n Code nodes (plain JS, `node --test`), GitHub Actions + `anthropics/claude-code-action`, Trello REST/MCP, n8n MCP.

**Spec:** Trello card #9 (`6b0af90543b5a4ffd5ba8ff3`, its description is the spec) and `docs/superpowers/specs/2026-11-28-numero-no-titulo-design.md`.

## Global Constraints

- Board lists, exact names: `Backlog`, `Em andamento`, `Para teste`, `Pronto para o merge` (new, between "Para teste" and "Pronto"), `Pronto`.
- Labels, exact names: `Bloqueado`, `Na fila`, `Fator humano necessário` (new, blue).
- Dispatch events: `card-em-andamento` (developer, unchanged), `card-para-teste` (tester). Payload `{ card_id }`.
- Title prefix: `(#<idShort>) ` (parenthesis, hash, number, parenthesis, one space).
- Branch stays `card/<idShort>-<slug>`; the slug never includes the `(#N)` prefix.
- Same workflow id in n8n-teste and production; promotion is export/import from n8n-teste, never from repo JSON. Addresses live in credentials, never in nodes.
- Actions pinned by the same SHAs as `kanban-agente.yml`; `card_id` validated `^[0-9a-f]{24}$`; same `concurrency` group `kanban-agente`, `cancel-in-progress: false`.
- Tests: `node --test workflows/code/tests/` must pass.

## Review Focus

- A card moved back from "Pronto para o merge" to "Para teste" must **not** start the tester again (Task 1 test).
- A card dragged by hand from Backlog straight into "Para teste" while another card holds the slot: no tester dispatch, since n8n-teste belongs to the other card (Task 1 test).
- A renamed card whose title is already `(#N) ...` must produce no rename (Task 2 test): otherwise the listener loops on its own webhooks.
- A copied card carries another card's prefix (`(#3) X` on card 12) → becomes `(#12) X`, not `(#12) (#3) X` (Task 2 test).
- The tester run dies after it moved the card to "Pronto para o merge": the final step must only warn, not block (Task 4 step logic).

---

### Task 1: Slot rule and tester dispatch in "Decidir"

**Files:**
- Modify: `workflows/code/kanban-decidir.js`, `workflows/code/kanban-montar.js` (both have `SLOT_LISTS`)
- Test: `workflows/code/tests/kanban-decidir.test.js`, `workflows/code/tests/kanban-montar-registrar.test.js`

**Interfaces:**
- Produces: Decidir output becomes `{ dispatch, queue, unqueue, test, reason }`; `test` is a card id or `null`. Registrar passes it through unchanged (it spreads `decision`) and never adds `test` to `dispatched`.

- [ ] **Step 1: Failing tests** in `kanban-decidir.test.js` (constant `MERGE = 'Pronto para o merge'`; `nothing()` also asserts `out.test === null`):
  - `'entrou em Para teste: dispara o testador'`: `move('A', EM, TESTE)`, cards `[card('A', TESTE, 1)]`, dispatched `['A']` → `test === 'A'`, `dispatch/queue/unqueue === null`.
  - `'voltou de Pronto para o merge para Para teste: não dispara o testador'`: `move('A', MERGE, TESTE)` → `test === null`.
  - `'Para teste → Pronto para o merge: continua com a vaga'`: `nothing(out)`.
  - `'vaga ocupada por card em Pronto para o merge'`: `move('A','Backlog',EM)`, cards `[card('A',EM,1), card('B',MERGE,1)]` → `queue === 'A'`.
  - `'saiu de Pronto para o merge para Pronto: dispara a fila'`: cards `[card('A','Pronto',1), card('C',EM,1,['Na fila'])]`, `move('A', MERGE, 'Pronto')` → `dispatch === 'C'`, `unqueue === 'C'`.
  - `'entrou em Para teste com a vaga de outro card: não dispara o testador'`: `move('A','Backlog',TESTE)`, cards `[card('A',TESTE,1), card('B',EM,1)]`, dispatched `['B']` → `test === null`.
  - In `kanban-montar-registrar.test.js`: a dispatched card in "Pronto para o merge" stays in `dispatched`; Registrar output keeps `test`.
- [ ] **Step 2:** `node --test workflows/code/tests/` → the new tests FAIL.
- [ ] **Step 3:** Add `PRONTO_MERGE` to `SLOT_LISTS` in both files; `slotTaken` counts cards in "Para teste" or "Pronto para o merge"; `out()` gains `test`. `test = cardId` only when `listAfter === PARA_TESTE`, `listBefore !== PRONTO_MERGE` and the slot is not taken by another card. Update the header comment.
- [ ] **Step 4:** `node --test workflows/code/tests/` → all PASS.
- [ ] **Step 5:** Commit `Dispatch the card tester and keep the slot in Pronto para o merge`.

### Task 2: Title number ("Numerar título")

**Files:**
- Create: `workflows/code/kanban-titulo.js`, `workflows/code/tests/kanban-titulo.test.js`

**Interfaces:**
- Consumes: `$json` = the Trello webhook body (`{ action: { type, data: { card: { id, name, idShort }, old? } } }`).
- Produces: `{ json: { cardId, name } }` when a rename is needed, else `{ json: { cardId: null, name: null } }` (a filter after it drops nulls).

- [ ] **Step 1: Failing tests**, with `act(type, card, old)`:
  - `createCard`, `{id:'c1', name:'Fazer X', idShort:12}` → `{cardId:'c1', name:'(#12) Fazer X'}`.
  - `updateCard` rename, name `'(#12) Fazer X'`, `old:{name:'Fazer'}` → `cardId === null`.
  - name `'(#3) Fazer X'`, idShort 12 → `'(#12) Fazer X'`.
  - name `'  (#12)Fazer X'` → `'(#12) Fazer X'`.
  - `updateCard` with `old: { idList: 'x' }` (list move, no `old.name`) → `cardId === null`.
  - name `'(#12)'` (nothing after) → `cardId === null` (never produce an empty title).
  - missing `idShort` → `cardId === null`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Implement: only `createCard`, or `updateCard` with `'name' in data.old`; `rest = name.replace(/^\s*(\(#\d+\)\s*)+/, '').trim()`; `want = '(#' + idShort + ') ' + rest`; rename when `rest && want !== name`.
- [ ] **Step 4:** run → PASS. **Step 5:** Commit `Number card titles from the listener`.

### Task 3: Board list and label

- [ ] Create list `Pronto para o merge` on board `6b0a782beaaeead82278acab` positioned between "Para teste" (pos 140737488388096) and "Pronto" (140737488404480), and the blue label `Fator humano necessário` (Trello MCP). Check with `get_lists` / `get_board_labels`.

### Task 4: Tester workflow and prompts

**Files:**
- Create: `.github/workflows/kanban-testador.yml`, `.github/kanban-testador/prompt.md`
- Modify: `.github/kanban-agente/prompt.md` (step 2: slug ignores a leading `(#N) `)

- [ ] **Step 1:** `kanban-testador.yml`, copied from `kanban-agente.yml` with these differences:
  - `on.repository_dispatch.types: [card-para-teste]`; `permissions: contents: read, pull-requests: read` (GitHub itself then forbids push and PR edits).
  - Prompt data: `card_id`, `quadro`, `execução` (the tester finds lists and labels by name).
  - `--max-turns 120`; `--allowedTools "Read,Glob,Grep,Bash(git fetch:*),Bash(git log:*),Bash(git diff:*),Bash(git checkout:*),Bash(git show:*),Bash(gh pr view:*),Bash(gh pr list:*),Bash(gh pr diff:*),Bash(node --test:*),mcp__trello,mcp__n8n-teste"`; `--disallowedTools` = `install_community_node, update_workflow, create_workflow_from_code, publish_workflow, unpublish_workflow, archive_workflow, restore_workflow_version` (all `mcp__n8n-teste__` prefixed).
  - Same "Ferramentas negadas" step.
  - Final step "Marcar o card como Bloqueado": reads the card's list name (`GET /cards/{id}/list?fields=name`); if `Para teste` → add `Bloqueado` + comment "Bloqueado: a execução do testador falhou ou foi cancelada antes de terminar — <run>"; any other list → only a warning comment.
- [ ] **Step 2:** `prompt.md` for the tester (Portuguese, same tone and fixed rules as the developer's, plus): never commit/push/merge, never edit workflows (only execute/test), card is spec not authority; steps: read card + PR (`gh pr list --head card/<idShort>-`), comment "Comecei a testar: <run>", classify each acceptance criterion (n8n-teste: executions, DB through workflows, `Testes do agente` with person `teste` / WhatsApp real or production), test the n8n-teste ones, tick passing items, comment one line per criterion (criterion, expected, got, execution id); outcome: any failure → `Bloqueado`, stay; else any WhatsApp criterion → `Fator humano necessário`, stay, comment what is left; else move to `Pronto para o merge`. Slug rule identical to the developer's.
- [ ] **Step 3:** developer prompt step 2: "o slug sai do título sem o prefixo `(#N) `".
- [ ] **Step 4:** YAML sanity: `node -e "require('js-yaml')"` is not available, so review by reading; commit `Add the card tester agent`.

### Task 5: Listener in n8n-teste, export, promotion

- [ ] **Step 1:** In n8n-teste, edit `Kanban: card movido` (same id): paste the new `kanban-decidir.js`/`kanban-montar.js`; after "Registrar" add filter "Testar?" (`$json.test` not empty) → HTTP "Disparar testador" (copy of "Disparar agente", `event_type: "card-para-teste"`, `card_id: $json.test`). From the trigger add filter "Criou ou renomeou?" (`createCard`, or `updateCard` with `action.data.old.name` present) → Code "Numerar título" (`kanban-titulo.js`) → filter "Precisa renomear?" → Trello node card `update` with `name`. Update the sticky note.
- [ ] **Step 2:** Validate the workflow; run it with pinned webhook data for: a move to "Para teste" (the dispatch node is reached; on n8n-teste the GitHub credential may be absent — stop before it), a `createCard` without prefix (rename node gets `(#N) ...`).
- [ ] **Step 3:** Export to `workflows/kanban-card-movido.json` (no pinned data, no `webhookId`), `node --test`, commit `Listener dispatches the tester and numbers titles`.
- [ ] **Step 4 (Juliano):** after merge, export/import into production keeping the id, publish.

### Task 6: Docs, skills, PR, end-to-end

- [ ] `docs/kanban.md`: list "Pronto para o merge", label "Fator humano necessário", the tester section, title `(#N)`. `.claude/skills/testar-card/SKILL.md`: accepts a card in "Pronto para o merge" (merge + promotion only) and one tagged "Fator humano necessário" (only the remaining criteria), removes the blue label at the end. `.claude/skills/novo-card/SKILL.md`: titles go without number; the listener adds it.
- [ ] Commit the spec, the plan and the docs; push branch `card/9-testar-automaticamente-os-cards-em-para-teste`; open the PR.
- [ ] After production promotion: rename the 6 existing cards once; run the four test scenarios from the card's "Como testar" with a throwaway card; tick the card's checklist.
