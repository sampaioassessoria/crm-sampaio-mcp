# crm-sampaio-mcp

MCP server pra gerenciar o **Sampaio CRM** via Claude Code, Cursor, ou qualquer outro client MCP.

Wrapper fininho da API pública (`https://crm.sampaioassessoria.com/api/public/v1/`) com autenticação Bearer. Expõe 21 ferramentas pra criar, listar, buscar, atualizar e mover recursos do CRM.

## Pre-requisitos

1. **Conta no Sampaio CRM** com acesso a `/integracoes`
2. **Node.js 20+** instalado
3. **Chave de API** gerada em https://crm.sampaioassessoria.com/integracoes (card "API do CRM" → Nova chave). Ela tem o formato `sk_live_<48 hex>` e só aparece em claro uma vez — guarde num password manager ou variável de ambiente.

## Instalacao

### Via Claude Code (recomendado)

```bash
claude mcp add crm-sampaio \
  --scope user \
  --env CRM_API_KEY=SUA_CHAVE_AQUI \
  -- npx -y @sampaio/crm-mcp@latest
```

Depois disso, em qualquer sessão do Claude Code você pode falar coisas tipo:

> "Lista meus leads em aberto"
> "Cria um lead pra Acme Ltda, joao@acme.com, vindo do site"
> "Move o deal 'Acme - Contrato' pra Ganho"
> "Marca a tarefa de ligar pro João como concluída"

### Via Cursor / outros clients

Adicione no JSON de configuração de MCP servers:

```json
{
  "mcpServers": {
    "crm-sampaio": {
      "command": "npx",
      "args": ["-y", "@sampaio/crm-mcp@latest"],
      "env": {
        "CRM_API_KEY": "SUA_CHAVE_AQUI"
      }
    }
  }
}
```

### Local (dev)

```bash
git clone https://github.com/sampaioassessoria/crm-sampaio-mcp.git
cd crm-sampaio-mcp
npm install
npm run build
CRM_API_KEY=sk_live_xxx npm start
```

Pra apontar pra um CRM rodando local, defina `CRM_API_BASE_URL=http://localhost:3000/api/public/v1`.

## Tools disponiveis (21)

### Healthcheck
- `crm_me` — retorna o dono da chave (owner_id, key_id, scopes, nome, email)

### Leads (5)
- `crm_list_leads` — lista paginada com filtros (status, source)
- `crm_get_lead` — busca por id
- `crm_create_lead` — cria lead, auto-cria empresa e contato primário
- `crm_update_lead` — PATCH genérico
- `crm_change_lead_status` — atalho semântico ("marca como qualificado")

### Tasks (4)
- `crm_list_tasks` — lista (filtros: status, priority)
- `crm_get_task` — busca por id
- `crm_create_task` — cria tarefa
- `crm_complete_task` — atalho que marca como concluído

### Deals (5)
- `crm_list_deals` — lista (filtros: status, pipeline_id, stage_id)
- `crm_get_deal` — busca por id
- `crm_create_deal` — cria com pipeline/stage default se omitidos
- `crm_update_deal` — PATCH "raw" (não dispara webhook de stage)
- `crm_move_deal` — move com workflow completo (notificação + webhooks `deal.stage_changed`/`won`/`lost`)

### Companies (3)
- `crm_list_companies` — lista (filtros: q ILIKE, status)
- `crm_get_company` — busca por id
- `crm_create_company` — cria com dedup automática por nome

### Contacts (3)
- `crm_list_contacts` — lista (filtros: q nome/email, company_id)
- `crm_get_contact` — busca por id
- `crm_create_contact` — cria com dedup por email/whatsapp (passe `force: true` pra pular)

## Webhooks disparados

Várias tools disparam webhooks outbound do CRM se você tiver algum cadastrado em `/integracoes`. Veja detalhes em https://crm.sampaioassessoria.com/api-docs#webhooks. Resumo:

- `crm_create_lead` → `lead.created`
- `crm_change_lead_status` / `crm_update_lead` (com `status`) → `lead.status_changed`
- `crm_create_task` → `task.created`
- `crm_complete_task` → `task.completed`
- `crm_create_deal` → `deal.created`
- `crm_move_deal` → `deal.stage_changed` (sempre) + `deal.won`/`deal.lost` quando aplicável
- `crm_create_company` → `company.created` (não dispara em dedup)
- `crm_create_contact` → `contact.created` (não dispara em dedup)

`crm_update_deal` (PATCH raw) **não** dispara webhooks de stage mesmo mudando `stage_id` — propositalmente, pra editar campos sem efeito colateral. Use `crm_move_deal` quando for movimentação real.

## Variaveis de ambiente

| Var | Obrigatória | Default | Descrição |
|---|---|---|---|
| `CRM_API_KEY` | Sim | — | Bearer token gerado no CRM (formato `sk_live_<hex>`) |
| `CRM_API_BASE_URL` | Não | `https://crm.sampaioassessoria.com/api/public/v1` | Sobrescreve pra apontar pra dev/staging |

## Seguranca

- **Nunca commite a chave.** Use `.env` (já está no `.gitignore`) ou um password manager.
- **Uma chave por integração.** Crie chaves diferentes pra Claude Code, Cursor, scripts. Se uma vazar, revoga só ela.
- **Revogar é instantâneo.** Em `/integracoes` no CRM, qualquer chave pode ser revogada — toda integração que usa ela para de funcionar imediatamente.
- **Escopo:** no MVP, toda chave tem acesso total aos recursos do owner. Trate cada chave como senha master.

## Doc da API subjacente

A doc completa da API REST está em https://crm.sampaioassessoria.com/api-docs.

## License

MIT © Sampaio Assessoria
