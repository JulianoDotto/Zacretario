// node --test workflows/code/tests/*.test.js
// "Numerar título": every card title starts with "(#<idShort>) ".
const test = require('node:test');
const assert = require('node:assert/strict');
const { runCodeNode } = require('./run-code-node');

const act = (type, card, old) => ({ action: { id: 'a1', type, data: { card, ...(old ? { old } : {}) } } });
const run = (webhook) => runCodeNode('kanban-titulo.js', webhook);
const noRename = (out) => {
  assert.equal(out.cardId, null);
  assert.equal(out.name, null);
};

test('card novo sem número ganha o prefixo', () => {
  const out = run(act('createCard', { id: 'c1', name: 'Fazer X', idShort: 12 }));
  assert.deepEqual(out, { cardId: 'c1', name: '(#12) Fazer X' });
});

test('título já certo não é renomeado (sem loop)', () => {
  noRename(run(act('updateCard', { id: 'c1', name: '(#12) Fazer X', idShort: 12 }, { name: 'Fazer X' })));
});

test('renomeado sem o prefixo: volta o número', () => {
  const out = run(act('updateCard', { id: 'c1', name: 'Fazer Y', idShort: 12 }, { name: '(#12) Fazer X' }));
  assert.deepEqual(out, { cardId: 'c1', name: '(#12) Fazer Y' });
});

test('card copiado com o número de outro card', () => {
  const out = run(act('createCard', { id: 'c1', name: '(#3) Fazer X', idShort: 12 }));
  assert.equal(out.name, '(#12) Fazer X');
});

test('espaços fora do lugar no prefixo', () => {
  const out = run(act('createCard', { id: 'c1', name: '  (#12)Fazer X', idShort: 12 }));
  assert.equal(out.name, '(#12) Fazer X');
});

test('mudança de lista não mexe no título', () => {
  noRename(run(act('updateCard', { id: 'c1', name: 'Fazer X', idShort: 12 }, { idList: 'x' })));
});

test('título só com o prefixo não vira título vazio', () => {
  noRename(run(act('createCard', { id: 'c1', name: '(#12)', idShort: 12 })));
});

test('sem idShort não renomeia', () => {
  noRename(run(act('createCard', { id: 'c1', name: 'Fazer X' })));
});

test('comentário não mexe no título', () => {
  noRename(run(act('commentCard', { id: 'c1', name: 'Fazer X', idShort: 12 })));
});

test('card copiado pelo Trello (copyCard) recebe o próprio número', () => {
  const out = run(act('copyCard', { id: 'c2', name: '(#3) Fazer X', idShort: 12 }));
  assert.deepEqual(out, { cardId: 'c2', name: '(#12) Fazer X' });
});

test('card vindo de outro quadro, de um item de checklist ou por e-mail ganha número', () => {
  for (const type of ['moveCardToBoard', 'convertToCardFromCheckItem', 'emailCard']) {
    const out = run(act(type, { id: 'c3', name: 'Fazer Z', idShort: 13 }));
    assert.equal(out.name, '(#13) Fazer Z', type);
  }
});
