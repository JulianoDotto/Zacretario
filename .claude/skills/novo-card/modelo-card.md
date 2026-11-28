# Modelo do card

O card tem três partes: o **título**, a **descrição** (Markdown, com as cinco seções abaixo, nesta ordem e com estes nomes) e a **checklist** `Critérios de aceite`. Quando o brainstorming escreveu uma spec, ela vai junto num **comentário** e o card ganha a **checklist** `Entrega`.

## Título

Curto e no infinitivo, dizendo o que muda para quem usa. Exemplos: `Lembrar compromisso 1 h antes`, `Aceitar áudio no lugar de texto`.

Escreva o título **sem o número**: a escuta do quadro põe `(#N) ` no começo, com o número que o Trello dá ao card, logo depois de criado (fica `(#12) Lembrar compromisso 1 h antes`).

## Descrição

```markdown
## História de usuário
Como <pessoa>, quero <coisa>, para <motivo>.

## Contexto
<Como funciona hoje e o que muda. Duas a cinco linhas.>

## Critérios de aceite
1. <Um comportamento que dá para verificar, com entrada e resultado esperado.>
2. <…>

## Guia de desenvolvimento
**Workflows e arquivos:**
- <workflow `Nome exato` (`workflows/arquivo.json`) ou arquivo `workflows/code/x.js`: o que muda nele>

**Passos:**
1. <em ordem; código de Code node começa pelo teste em `workflows/code/tests/`>
2. <…>

**Armadilhas:**
- <o que já deu errado neste projeto e vale para esta mudança>

**Como testar no n8n-teste:**
- <o que rodar (por exemplo, o workflow `Testes do agente` com a pessoa `teste`) e o que deve aparecer>

## Fora do escopo
- <o que este card não faz, para o agente não ir além>
```

## Checklist `Critérios de aceite`

Um item por critério, no mesmo texto e na mesma ordem da seção **Critérios de aceite**. O agente marca o que conseguiu validar, e o Juliano marca o resto no teste.

## Comentário `Spec:` e checklist `Entrega`

A spec do brainstorming não entra no repositório por um PR só dela: ela vai no card, e o agente a commita no PR da implementação. Assim o design e o código chegam à `main` juntos.

O comentário tem exatamente esta forma (a primeira linha é o que o agente procura):

```markdown
Spec: docs/superpowers/specs/AAAA-MM-DD-<tema>-design.md

<o conteúdo do arquivo, sem mudar nada>
```

O caminho segue o padrão `docs/superpowers/specs/AAAA-MM-DD-<tema>-design.md`, com o tema só em minúsculas, números e `-`: o agente recusa outro caminho.

A checklist `Entrega` tem um item: `Spec salva em docs/superpowers/specs/<arquivo>.md`. Quem marca é o agente, quando o arquivo está no PR (ou já estava igual na `main`). Ela fica separada dos critérios de aceite porque não é um comportamento para testar.

## Regras do texto

- **Critério verificável:** "ao mandar `amanhã 9h dentista`, o bot cria o evento às 9h" serve; "funcionar bem" não serve.
- **Só nomes reais:** todo workflow, arquivo, nó ou tabela citado no guia existe no repositório hoje.
- **Nada de dados pessoais nem segredos:** o repositório é público, e o texto do card (a spec do comentário também) vai parar no PR e nos logs do Actions. Use a pessoa `teste`, nunca nomes, telefones ou eventos reais, e cite credenciais pelo nome, nunca pelo valor.
