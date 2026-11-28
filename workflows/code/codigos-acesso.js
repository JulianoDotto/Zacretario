// n8n Code node "Códigos de acesso" — mode: Run Once for Each Item.
// Pure logic of the "Códigos de acesso" sub-workflow; the database work stays in
// the workflow's Postgres nodes. Input: { action: 'liberar' | 'resgatar', text, pushName, entropy }.
//
// liberar  -> { matched, count, codes, reply }
//   matched: the text is the "libera N códigos" command (whoever sent it).
//   reply:   the out-of-range notice, or the new codes one per line, or null.
// resgatar -> { valid, code, userKey, name, reply }
//   valid: the whole text is a code (trimmed, any case). reply is the welcome message.

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols, no 0/O/1/I
const CODE_LENGTH = 6;
const MAX_CODES = 20;
const LIMIT_REPLY = `Posso liberar de 1 a ${MAX_CODES} códigos por vez.`;
const NEW_PERSON = 'Pessoa nova';

// Lowercase and without accents, so "CÓDIGOS" and "codigos" are the same.
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// n8n's Code node has neither `crypto` nor `require('crypto')`, so the randomness comes
// from the database: the workflow passes `entropy`, UUIDs from Postgres' gen_random_uuid().
// The first 12 hex digits of a v4 UUID (before the version nibble) are 6 random bytes.
// 32 divides 256, so `byte % 32` is uniform: no modulo bias.
function codeFrom(uuid) {
  const hex = String(uuid).replace(/-/g, '').slice(0, CODE_LENGTH * 2);
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[parseInt(hex.slice(i * 2, i * 2 + 2), 16) % ALPHABET.length];
  return code;
}

function newCodes(count, entropy) {
  if (!Array.isArray(entropy) || entropy.length < count) {
    throw new Error(`entropy: need ${count} random UUIDs from the database`);
  }
  const codes = new Set();
  for (const uuid of entropy) {
    if (codes.size === count) break;
    codes.add(codeFrom(uuid));
  }
  if (codes.size < count) throw new Error('entropy: repeated codes, run again');
  return [...codes];
}

function liberar(text, entropy) {
  const none = { matched: false, count: 0, codes: [], reply: null };
  if (typeof text !== 'string') return none;
  const m = fold(text).trim().match(/^libera\s+(\d+)\s+codigos?(\s+de\s+acesso)?$/);
  if (!m) return none;
  const count = Number(m[1]);
  if (count < 1 || count > MAX_CODES) return { ...none, matched: true, reply: LIMIT_REPLY };
  const codes = newCodes(count, entropy);
  return { matched: true, count, codes, reply: codes.join('\n') };
}

function resgatar(text, pushName) {
  const none = { valid: false, code: null, userKey: null, name: null, reply: null };
  if (typeof text !== 'string') return none;
  const code = text.trim().toUpperCase();
  if (!new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`).test(code)) return none;

  const given = typeof pushName === 'string' ? pushName.trim() : '';
  const name = given !== '' ? given : NEW_PERSON;
  const slug = fold(given).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return {
    valid: true,
    code,
    userKey: `${slug || 'pessoa'}-${code.toLowerCase()}`,
    name,
    reply: `Oi, ${name}! Seu acesso ao Zacretário está liberado 🎉 Pode me mandar suas tarefas por aqui. A agenda Google ainda não está conectada.`,
  };
}

const { action, text, pushName, entropy } = $json;
const none = { matched: false, count: 0, codes: [], valid: false, code: null, userKey: null, name: null, reply: null };

let out = none;
if (action === 'liberar') out = { ...none, ...liberar(text, entropy) };
else if (action === 'resgatar') out = { ...none, ...resgatar(text, pushName) };

return { json: out };
