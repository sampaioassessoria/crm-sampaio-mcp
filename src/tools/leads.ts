// 5 tools pra leads:
//  - list, get, create, update (PATCH generico), change_status (atalho)
//
// O atalho `change_status` evita o LLM ter que descobrir que o campo eh
// "status" — mensagem tipo "marca esse lead como qualificado" mapeia direto.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CrmApiClient, formatApiResult } from "../client.js";
import { idSchema, paginationSchema } from "./shared.js";

const leadStatusValues = [
  "novo",
  "em_contato",
  "qualificado",
  "proposta",
  "ganho",
  "perdido",
  "descartado",
] as const;

export function registerLeadsTools(server: McpServer, client: CrmApiClient) {
  server.registerTool(
    "crm_list_leads",
    {
      title: "Listar leads",
      description:
        "Lista leads do usuario com filtros opcionais e paginacao. Retorna meta.count com o total.",
      inputSchema: {
        ...paginationSchema,
        status: z
          .string()
          .optional()
          .describe(
            `Filtrar por status. Valores comuns: ${leadStatusValues.join(", ")}`
          ),
        source: z
          .string()
          .optional()
          .describe("Filtrar por origem (site, indicacao, social, outro, ...)"),
      },
    },
    async ({ limit, offset, status, source }) => {
      const result = await client.get<unknown[]>("/leads", {
        limit,
        offset,
        status,
        source,
      });
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_get_lead",
    {
      title: "Buscar lead por id",
      description: "Retorna um lead pelo UUID. 404 se nao for do owner.",
      inputSchema: idSchema,
    },
    async ({ id }) => {
      const result = await client.get<unknown>(`/leads/${id}`);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_create_lead",
    {
      title: "Criar lead",
      description:
        "Cria um novo lead. Auto-cria empresa (se company_name nao existir) e contato primario. Dispara notificacao 'novo lead' por email pro owner.",
      inputSchema: {
        name: z.string().min(1).describe("Nome completo do lead (obrigatorio)"),
        email: z.string().email().optional().describe("Email do lead"),
        phone: z.string().optional().describe("Telefone (formato livre)"),
        whatsapp: z.string().optional().describe("Whatsapp (formato livre)"),
        company_name: z
          .string()
          .optional()
          .describe("Nome da empresa — se nao existir, cria automaticamente"),
        position: z.string().optional().describe("Cargo do lead na empresa"),
        instagram: z.string().optional().describe("@ do Instagram"),
        monthly_revenue: z
          .string()
          .optional()
          .describe("Faturamento mensal (string livre, ex: 'R$ 50k')"),
        source: z
          .string()
          .optional()
          .describe("Origem do lead. Default: 'outro'"),
        status: z
          .string()
          .optional()
          .describe(`Status inicial. Default: 'novo'. Valores: ${leadStatusValues.join(", ")}`),
        notes: z.string().optional().describe("Observacoes / contexto"),
        estimated_value: z
          .number()
          .optional()
          .describe("Valor estimado do negocio (numerico)"),
      },
    },
    async (args) => {
      const result = await client.post<unknown>("/leads", args);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_update_lead",
    {
      title: "Atualizar lead",
      description:
        "Atualiza qualquer campo do lead. Se mudar status, dispara webhook lead.status_changed.",
      inputSchema: {
        ...idSchema,
        name: z.string().optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        whatsapp: z.string().optional(),
        company_name: z.string().optional(),
        position: z.string().optional(),
        instagram: z.string().optional(),
        monthly_revenue: z.string().optional(),
        source: z.string().optional(),
        status: z.string().optional(),
        notes: z.string().optional(),
        estimated_value: z.number().optional(),
      },
    },
    async ({ id, ...patch }) => {
      const result = await client.patch<unknown>(`/leads/${id}`, patch);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_change_lead_status",
    {
      title: "Mudar status do lead",
      description:
        "Atalho semantico pra mudar so o status do lead. Equivalente a crm_update_lead com {status}, mas mais direto pro LLM escolher quando o usuario falar 'marca esse lead como qualificado'. Dispara webhook lead.status_changed.",
      inputSchema: {
        ...idSchema,
        status: z
          .string()
          .describe(`Novo status. Valores: ${leadStatusValues.join(", ")}`),
      },
    },
    async ({ id, status }) => {
      const result = await client.patch<unknown>(`/leads/${id}`, { status });
      return formatApiResult(result);
    }
  );
}
