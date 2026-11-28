# Códigos de acesso — design

## Por quê

Hoje, para alguém novo falar com o Zacretário, o Juliano precisa rodar um INSERT na tabela `users`. A ideia é ele liberar convites pelo próprio WhatsApp e quem recebe se cadastrar sozinho, mandando o código.

## Como funciona

- O Juliano manda para o Zacretário "Libera X códigos de acesso". O Zacretário responde só para ele com X códigos novos, um por linha.
- Um número desconhecido que manda um código válido e ainda não usado vira usuário e recebe uma mensagem de sucesso.
- Código já usado, código inválido, qualquer outro texto ou mídia de número desconhecido: silêncio, como hoje.
- O nome do novo usuário é o nome do perfil do WhatsApp (`pushName`). *(decisão do Juliano)*
- Google fica de fora: o usuário novo cai no ramo `Sem agenda` do `Google Agenda (por pessoa)`, que já existe.

## Abordagens

- **A. Sub-workflow `Códigos de acesso`, chamado pelo `Entrada Whatsapp`** *(escolhida)*. Dá para testar no n8n-teste executando o sub-workflow direto, mesmo com o webhook do WhatsApp fechado lá.
- B. Tudo dentro do `Entrada Whatsapp`: menos peças, mas o ramo de número desconhecido não dá para testar no n8n-teste.
- C. "Libera" como ferramenta do agente: a segurança dependeria do modelo obedecer. Descartada.

## Decisões (minhas, para o Juliano conferir)

- **Quem pode liberar:** coluna nova `users.is_admin boolean NOT NULL DEFAULT false`; o SQL marca `juliano` como admin. O `Buscar usuário` passa a trazer `is_admin`.
- **Comando:** reconhecido por regra antes do agente, sem diferenciar maiúsculas nem acento: `libera <N> código(s) (de acesso)`. N de 1 a 20; fora disso, responde ao admin "Posso liberar de 1 a 20 códigos por vez." Mensagem do admin que não casa com a regra segue para o agente normalmente.
- **Formato do código:** 6 caracteres de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sem 0/O/1/I), gerados com `crypto`. O resgate compara a mensagem inteira, sem espaços nas pontas e sem diferenciar maiúsculas.
- **Tabela `access_codes`:** `code` (PK), `created_by` (user_key), `created_at`, `used_by` (user_key, nulo), `used_at`. Os códigos não expiram.
- **Resgate atômico:** uma query só marca o código (`WHERE code = $1 AND used_by IS NULL`), cria o `users` e o `preferences`. Se dois números mandarem o mesmo código ao mesmo tempo, só um entra.
- **Chave do novo usuário:** o `pushName` vira um slug + `-` + o código em minúsculas (ex.: `maria-k7mq2p`), o que garante uma chave única. Sem `pushName`: `pessoa-k7mq2p`, com o nome `Pessoa nova`.
- **Mensagem de sucesso:** "Oi, {nome}! Seu acesso ao Zacretário está liberado 🎉 Pode me mandar suas tarefas por aqui. A agenda Google ainda não está conectada."
- **`pushName`:** o `Normalizar mensagem` passa a expor esse campo (vem em `data.pushName` no payload da Evolution).

## Fora do escopo

Conectar o Google, expiração e revogação de códigos, limite de tentativas, listar códigos pendentes, mudar o nome depois.
