// 5 tools pra deals: list, get, create, update, move.
//
// `move_deal` eh o endpoint dedicado /deals/:id/move — replica o workflow da
// UI (registra interaction, manda email, dispara webhooks deal.stage_changed
// e won/lost). `update_deal` (PATCH) eh "raw": muda stage_id sem efeitos
// colaterais. Damos a opcao de cada um pro LLM escolher.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CrmApiClient, formatApiResult } from "../client.js";
import { idSchema, paginationSchema } from "./shared.js";

const dealStatusValues = ["aberto", "ganho", "perdido", "abandonado"] as const;

export function registerDealsTools(server: McpServer, client: CrmApiClient) {
  server.registerTool(
    "crm_list_deals",
    {
      title: "Listar deals (oportunidades)",
      description:
        "Lista oportunidades do owner. Filtros por status, pipeline_id, stage_id.",
      inputSchema: {
        ...paginationSchema,
        status: z
          .string()
          .optional()
          .describe(`Filtrar por status. Valores: ${dealStatusValues.join(", ")}`),
        pipeline_id: z.string().uuid().optional().describe("UUID do pipeline"),
        stage_id: z.string().uuid().optional().describe("UUID do stage"),
      },
    },
    async ({ limit, offset, status, pipeline_id, stage_id }) => {
      const result = await client.get<unknown[]>("/deals", {
        limit,
        offset,
        status,
        pipeline_id,
        stage_id,
      });
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_get_deal",
    {
      title: "Buscar deal por id",
      description: "Retorna um deal pelo UUID.",
      inputSchema: idSchema,
    },
    async ({ id }) => {
      const result = await client.get<unknown>(`/deals/${id}`);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_create_deal",
    {
      title: "Criar deal",
      description:
        "Cria oportunidade. Se pipeline_id nao vier, usa o pipeline default. Se stage_id nao vier, usa o primeiro stage. Se lead_id vier sem company/contact, herda do lead.",
      inputSchema: {
        title: z.string().min(1).describe("Titulo do deal (obrigatorio)"),
        value: z.number().optional().describe("Valor do negocio"),
        probability: z
          .number()
          .min(0)
          .max(100)
          .optional()
          .describe("Probabilidade de fechar (0-100)"),
        status: z
          .string()
          .optional()
          .describe(
            `Status inicial. Default 'aberto'. Valores: ${dealStatusValues.join(", ")}`
          ),
        expected_close_date: z
          .string()
          .optional()
          .describe("Data esperada de fechamento (ISO YYYY-MM-DD)"),
        notes: z.string().optional().describe("Observacoes / contexto"),
        pipeline_id: z
          .string()
          .uuid()
          .optional()
          .describe("UUID do pipeline. Default: pipeline com is_default=true"),
        stage_id: z
          .string()
          .uuid()
          .optional()
          .describe("UUID do stage. Default: primeiro stage do pipeline"),
        lead_id: z.string().uuid().optional().describe("UUID do lead vinculado"),
        company_id: z.string().uuid().optional().describe("UUID da empresa"),
        contact_id: z.string().uuid().optional().describe("UUID do contato"),
      },
    },
    async (args) => {
      const result = await client.post<unknown>("/deals", args);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_update_deal",
    {
      title: "Atualizar deal (raw, sem workflow)",
      description:
        "PATCH 'raw' do deal — atualiza qualquer campo. NAO dispara webhooks de stage mesmo mudando stage_id. Pra mover deal entre stages com workflow completo (notificacao + webhooks won/lost), use crm_move_deal.",
      inputSchema: {
        ...idSchema,
        title: z.string().optional(),
        value: z.number().optional(),
        probability: z.number().min(0).max(100).optional(),
        status: z.string().optional(),
        expected_close_date: z.string().optional(),
        notes: z.string().optional(),
        pipeline_id: z.string().uuid().optional(),
        stage_id: z.string().uuid().optional(),
        lead_id: z.string().uuid().optional(),
        company_id: z.string().uuid().optional(),
        contact_id: z.string().uuid().optional(),
      },
    },
    async ({ id, ...patch }) => {
      const result = await client.patch<unknown>(`/deals/${id}`, patch);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_move_deal",
    {
      title: "Mover deal de stage (com workflow)",
      description:
        "Move deal entre stages do pipeline com workflow completo: registra interaction, manda email pro owner e dispara webhook deal.stage_changed (sempre) + deal.won/deal.lost conforme is_won/is_lost do stage destino. Idempotente: nao dispara se ja esta no stage. Use isso quando o usuario falar 'move esse deal pra ganho/perdido/etc'.",
      inputSchema: {
        ...idSchema,
        stage_id: z.string().uuid().describe("UUID do stage destino"),
        pipeline_id: z
          .string()
          .uuid()
          .optional()
          .describe(
            "UUID do pipeline (opcional, validamos coerencia com o stage)"
          ),
      },
    },
    async ({ id, stage_id, pipeline_id }) => {
      const result = await client.post<unknown>(`/deals/${id}/move`, {
        stage_id,
        pipeline_id,
      });
      return formatApiResult(result);
    }
  );
}
