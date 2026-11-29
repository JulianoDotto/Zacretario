// n8n Code node "Numerar título" (Kanban: card movido) — mode: Run Once for Each Item.
// Every card title starts with "(#<idShort>) ", the number Trello gives the card.
// Input $json: the Trello webhook body ({ action: { type, data: { card, old } } }).
// Output: { cardId, name } when the card needs a new title, or both null.
// A title that is already right gives no rename: that ends the loop of the
// webhook fired by our own rename.

const { type, data = {} } = $json.action || {};
const card = data.card || {};
const none = { json: { cardId: null, name: null } };

// Every way a card arrives on the board: created, copied (it carries the
// original's title, number included), moved in from another board, converted
// from a checklist item, or sent by e-mail.
const NEW_CARD = ['createCard', 'copyCard', 'moveCardToBoard', 'convertToCardFromCheckItem', 'emailCard'];
const created = NEW_CARD.includes(type);
const renamed = type === 'updateCard' && data.old && 'name' in data.old;
if (!created && !renamed) return none;
if (!card.id || card.idShort == null || typeof card.name !== 'string') return none;

const rest = card.name.replace(/^\s*(\(#\d+\)\s*)+/, '').trim();
const want = `(#${card.idShort}) ${rest}`;
if (!rest || want === card.name) return none;

return { json: { cardId: card.id, name: want } };
