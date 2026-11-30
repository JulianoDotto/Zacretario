# Desligar o resumo diário: design

**Data:** 30/11/2026 · **Tamanho:** mudança pequena, um card

## Por quê

Uma pessoa pediu pelo WhatsApp "não quero mais receber meu resumo diário" e o agente não conseguiu atender. Ele só sabe trocar o horário e ainda inventou uma saída que não existe: disse que o resumo se desliga "nas configurações do seu app de calendário". O resumo é do Zacretário. Quem não quer recebê-lo precisa poder desligá-lo pela conversa, e o agente nunca pode mandar a pessoa para outro lugar por causa dele.

## O que é

- **Desligar:** "não quero mais o resumo" desliga na hora, sem pedir confirmação. O agente confirma em uma linha e diz como religar ("Pronto, desliguei o resumo diário. Se quiser de volta, é só pedir.").
- **Religar:** "volta a me mandar o resumo" religa no **mesmo horário de antes**. Se a pessoa disser um horário ("me manda às 8h"), vale o horário novo.
- **Consultar:** quando a pessoa perguntar sobre o resumo ou as preferências dela, o agente diz se o resumo está ligado ou desligado, e em que horário.
- **Prompt:** o agente nunca manda a pessoa ao app de calendário (nem a outro lugar) para mexer no resumo.
- **Desligar depois do envio do dia:** se o resumo de hoje já chegou, nada muda. No dia seguinte, ele não chega mais.

## Abordagens

1. **Escolhida: uma coluna `preferences.daily_summary_enabled` e um campo a mais na `update_preferences`.** Segue o caminho do card 2 do resumo (o horário entrou em `get_preferences` e `update_preferences`), não cria ferramenta nova e guarda o horário, então religar volta ao horário de antes sem esforço extra.
2. **A mesma coluna, com uma ferramenta própria para ligar e desligar.** Deixaria o pedido mais óbvio para o modelo, mas abriria um segundo lugar de configuração do resumo e daria ao agente mais uma ferramenta para escolher. Não há sinal de que o agente se confunda com a `update_preferences`. Descartada.
3. **Aproveitar o "horário vazio = desligado" que o `Resumo diário` já entende.** Não precisa de migração, mas desligar apagaria o horário, e religar voltaria às 07:00. Descartada.

## Partes

- `infra/sql/005_desligar_resumo.sql` (criar): `ALTER TABLE preferences ADD COLUMN IF NOT EXISTS daily_summary_enabled boolean NOT NULL DEFAULT true`. Quem já recebe o resumo continua recebendo.
- `Resumo diário` (`workflows/resumo-diario.json`): o `UPDATE … RETURNING` que escolhe quem recebe passa a exigir `p.daily_summary_enabled`.
- `get_preferences` e `update_preferences` (no `Agente Zacretário` e em `workflows/tools.md`): devolvem `daily_summary_enabled`. A `update_preferences` ganha o parâmetro `daily_summary_enabled` (`true`/`false`, e vazio para não mudar, como os outros campos).
- `workflows/prompt.md`: na frase sobre o resumo do dia, explicar como desligar, religar e consultar, e proibir mandar a pessoa ao app de calendário por causa do resumo.

## Decisões minhas (podem ser revistas)

- Desligar não pede confirmação, porque desfazer custa uma frase.
- Religar sem dizer horário mantém o horário guardado.
- A coluna é `NOT NULL DEFAULT true`, para nenhum caso ficar "nem ligado nem desligado".
- O "horário vazio = desligado" do `Resumo diário` continua valendo, mas a conversa não usa mais esse caminho.

## Fora do escopo

- Desligar só em alguns dias da semana ou só por um período ("não me manda essa semana").
- Outros lembretes proativos, que ainda não existem.
