// node --test workflows/code/tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { runCodeNode } = require('./run-code-node');

const { randomUUID } = require('node:crypto');

const run = (item) => runCodeNode('codigos-acesso.js', item);
// n8n's Code node has no `crypto`, so the workflow's Postgres node brings 20 random
// UUIDs (gen_random_uuid) as `entropy`; the tests use node's own.
const entropia = () => Array.from({ length: 20 }, () => randomUUID());
const liberar = (text, entropy = entropia()) => run({ action: 'liberar', text, entropy });
const resgatar = (text, pushName = null) => run({ action: 'resgatar', text, pushName });

const ALPHABET = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const LIMITE = 'Posso liberar de 1 a 20 códigos por vez.';

test('liberar 3 códigos: 3 códigos únicos de 6 caracteres do alfabeto', () => {
  const out = liberar('Libera 3 códigos de acesso');
  assert.equal(out.matched, true);
  assert.equal(out.count, 3);
  assert.equal(out.codes.length, 3);
  assert.equal(new Set(out.codes).size, 3);
  for (const code of out.codes) assert.match(code, ALPHABET);
  assert.equal(out.reply, out.codes.join('\n'));
});

test('cada código vem dos 6 primeiros bytes de um UUID (byte % 32 no alfabeto)', () => {
  const zeros = '00000000-0000-4000-8000-000000000000';
  const ff = 'ffffffff-ffff-4fff-bfff-ffffffffffff';
  const mix = '00ff1f20-0000-4000-8000-000000000000'; // bytes 0, 255, 31, 32, 0, 0
  const out = liberar('libera 3 códigos', [zeros, ff, mix, ...entropia()]);
  assert.deepEqual(out.codes, ['AAAAAA', '999999', 'A99AAA']);
});

test('sem entropia suficiente o código não é gerado com Math.random: dá erro', () => {
  assert.throws(() => liberar('libera 3 códigos', []), /entropy/);
  assert.throws(() => liberar('libera 3 códigos', entropia().slice(0, 2)), /entropy/);
  assert.throws(() => run({ action: 'liberar', text: 'libera 3 códigos' }), /entropy/);
});

test('comando sem diferenciar maiúsculas, acento, singular, plural ou "de acesso"', () => {
  for (const [text, n] of [
    ['libera 1 código', 1],
    ['LIBERA 2 CODIGOS', 2],
    ['Libera 1 código de acesso', 1],
    ['  libera 5 codigos de acesso  ', 5],
    ['Libera 20 códigos', 20],
  ]) {
    const out = liberar(text);
    assert.equal(out.matched, true, text);
    assert.equal(out.count, n, text);
    assert.equal(out.codes.length, n, text);
  }
});

test('0 e 25 códigos: mensagem de limite e nada para gravar', () => {
  for (const text of ['Libera 0 códigos', 'Libera 25 códigos', 'libera 21 codigos de acesso']) {
    const out = liberar(text);
    assert.equal(out.matched, true, text);
    assert.equal(out.reply, LIMITE, text);
    assert.deepEqual(out.codes, [], text);
    assert.equal(out.count, 0, text);
  }
});

test('texto que não é o comando não casa', () => {
  for (const text of ['Libera geral', 'oi', 'libera códigos', 'Libera 3 pessoas', 'por favor libera 3 códigos', null]) {
    const out = liberar(text);
    assert.equal(out.matched, false, String(text));
    assert.equal(out.reply, null, String(text));
    assert.deepEqual(out.codes, [], String(text));
  }
});

test('códigos gerados em lotes grandes não repetem e usam só o alfabeto', () => {
  const seen = new Set();
  for (let i = 0; i < 50; i++) {
    for (const code of liberar('libera 20 códigos').codes) {
      assert.match(code, ALPHABET);
      seen.add(code);
    }
  }
  assert.equal(seen.size, 1000);
});

test('resgate: código em minúsculas e com espaços vira código normalizado e key', () => {
  const out = resgatar('  k7mq2p ', 'Maria');
  assert.equal(out.valid, true);
  assert.equal(out.code, 'K7MQ2P');
  assert.equal(out.name, 'Maria');
  assert.equal(out.userKey, 'maria-k7mq2p');
  assert.equal(
    out.reply,
    'Oi, Maria! Seu acesso ao Zacretário está liberado 🎉 Pode me mandar suas tarefas por aqui. A agenda Google ainda não está conectada.',
  );
});

test('resgate sem pushName: key pessoa-<código> e nome Pessoa nova', () => {
  for (const pushName of [null, '', '   ', undefined]) {
    const out = resgatar('K7MQ2P', pushName);
    assert.equal(out.valid, true);
    assert.equal(out.userKey, 'pessoa-k7mq2p');
    assert.equal(out.name, 'Pessoa nova');
    assert.match(out.reply, /^Oi, Pessoa nova! /);
  }
});

test('key vira slug sem acento, minúsculo, só a-z0-9-', () => {
  assert.equal(resgatar('K7MQ2P', 'José da Silva').userKey, 'jose-da-silva-k7mq2p');
  assert.equal(resgatar('K7MQ2P', 'Ana_Lú 🎉 !!').userKey, 'ana-lu-k7mq2p');
  // pushName só de símbolos não deixa slug: cai em "pessoa", mas o nome é mantido
  const out = resgatar('K7MQ2P', '🎉🎉');
  assert.equal(out.userKey, 'pessoa-k7mq2p');
  assert.equal(out.name, '🎉🎉');
});

test('texto que não parece código não é resgate', () => {
  for (const text of ['oi', 'K7MQ2', 'K7MQ2PX', 'K7MQ0P', 'K7MQ1P', 'K7M Q2P', '', null, 'quero meu código K7MQ2P']) {
    const out = resgatar(text, 'Maria');
    assert.equal(out.valid, false, String(text));
    assert.equal(out.reply, null, String(text));
    assert.equal(out.code, null, String(text));
  }
});

test('ação desconhecida não faz nada', () => {
  const out = run({ action: 'outra', text: 'libera 3 códigos' });
  assert.equal(out.matched, false);
  assert.equal(out.valid, false);
  assert.equal(out.reply, null);
});
