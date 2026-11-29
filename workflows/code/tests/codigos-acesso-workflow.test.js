// node --test workflows/code/tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Git on Windows may check files out with CRLF; the code inside the JSON uses LF.
const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8').replace(/\r\n/g, '\n');
const workflow = (name) => JSON.parse(read(`${name}.json`));
const code = (name) => read('code', name);
const node = (wf, name) => wf.nodes.find((n) => n.name === name);

test('os JSONs exportados são válidos; os webhooks novos não levam webhookId', () => {
  for (const name of ['codigos-acesso', 'entrada-whatsapp', 'testes-do-agente']) assert.ok(workflow(name).id, name);
  const testes = workflow('testes-do-agente');
  for (const n of ['Liberar de teste', 'Resgatar de teste']) assert.equal(node(testes, n).webhookId, undefined);
});

test('o código dentro do workflow é o mesmo dos arquivos', () => {
  const cod = workflow('codigos-acesso');
  assert.equal(node(cod, 'Calcular liberar').parameters.jsCode, code('codigos-acesso.js'));
  assert.equal(node(cod, 'Calcular resgate').parameters.jsCode, code('codigos-acesso.js'));
  const entrada = workflow('entrada-whatsapp');
  assert.equal(node(entrada, 'Normalizar mensagem').parameters.jsCode, code('normalizar-mensagem.js'));
});

test('toda conexão aponta para nós que existem', () => {
  for (const name of ['codigos-acesso', 'entrada-whatsapp', 'testes-do-agente']) {
    const wf = workflow(name);
    const names = new Set(wf.nodes.map((n) => n.name));
    for (const [from, outs] of Object.entries(wf.connections)) {
      assert.ok(names.has(from), `${name}: origem ${from}`);
      for (const branch of outs.main) for (const c of branch) assert.ok(names.has(c.node), `${name}: destino ${c.node}`);
    }
  }
});

test('Entrada Whatsapp: admin com "libera" vai para o sub-workflow e número desconhecido tenta resgatar', () => {
  const wf = workflow('entrada-whatsapp');
  const next = (from, i = 0) => wf.connections[from].main[i].map((c) => c.node);
  assert.deepEqual(next('Contexto'), ['Comando de liberar?']);
  assert.deepEqual(next('Comando de liberar?', 0), ['Liberar códigos']);
  assert.deepEqual(next('Comando de liberar?', 1), ['É texto?']); // não admin / outro texto: segue para o agente
  assert.deepEqual(next('Liberou?', 1), ['Voltar ao contexto']);
  assert.deepEqual(next('Número desconhecido'), ['É texto? (desconhecido)']);
  assert.deepEqual(next('É texto? (desconhecido)', 0), ['Resgatar código']);
  assert.equal(wf.connections['É texto? (desconhecido)'].main[1], undefined); // mídia: sem resposta
  assert.deepEqual(next('Resgatou?', 0), ['Boas-vindas']);
  assert.equal(wf.connections['Resgatou?'].main[1], undefined); // sem reply: sem resposta
  assert.match(node(wf, 'Buscar usuário').parameters.query, /is_admin/);
});
