// 3 tools pra pipelines/stages: list, get, list_stages.
//
// Pipelines sao SHARED globalmente no CRM (config organizacional, nao
// owner-scoped) — qualquer chave ve todos os pipelines. So leitura na API
// publica; criacao/edicao acontece pela UI do CRM.
//
// Caso de uso principal: descobrir stage_id pelo nome pra usar em
// crm_create_deal/crm_move_deal sem o LLM ter que adivinhar UUID.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CrmApiClient, formatApiResult } from "../client.js";
import { idSchema } from "./shared.js";

export function registerPipelinesTools(server: McpServer, client: CrmApiClient) {
  server.registerTool(
    "crm_list_pipelines",
    {
      title: "Listar pipelines (funis)",
      description:
        "Lista todos os pipelines/funis cadastrados na empresa. Use pra descobrir qual pipeline usar ao criar deal, ou pra mapear nome -> id de stages. Pipelines sao shared (nao por usuario) — qualquer chave ve todos.",
      inputSchema: {
        include_inactive: z
          .boolean()
          .optional()
          .describe(
            "Inclui pipelines com is_active=false (default false — so ativos)"
          ),
        include_stages: z
          .boolean()
          .optional()
          .describe(
            "Aninha as stages de cada pipeline na resposta (1 query so, evita N+1). Ideal pra mapear nome -> stage_id sem chamar /stages depois."
          ),
      },
    },
    async ({ include_inactive, include_stages }) => {
      const result = await client.get<unknown[]>("/pipelines", {
        include_inactive: include_inactive ? "true" : undefined,
        include_stages: include_stages ? "true" : undefined,
      });
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_get_pipeline",
    {
      title: "Buscar pipeline por id",
      description:
        "Retorna um pipeline pelo UUID, opcionalmente com as stages aninhadas.",
      inputSchema: {
        ...idSchema,
        include_stages: z
          .boolean()
          .optional()
          .describe("Aninha as stages na resposta"),
      },
    },
    async ({ id, include_stages }) => {
      const result = await client.get<unknown>(`/pipelines/${id}`, {
        include_stages: include_stages ? "true" : undefined,
      });
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_list_stages",
    {
      title: "Listar stages de um pipeline",
      description:
        "Lista as stages (etapas) de um pipeline especifico, ordenadas por position. Cada stage tem flags `is_won` e `is_lost` que voce usa pra detectar stages de fechamento sem hardcodar nomes ('Ganho'/'Perdido'/'Won'/etc). Stages tambem tem `default_probability` (0-100) que serve de hint pra `probability` do deal.",
      inputSchema: {
        pipeline_id: z
          .string()
          .uuid()
          .describe("UUID do pipeline cujas stages voce quer listar"),
      },
    },
    async ({ pipeline_id }) => {
      const result = await client.get<unknown[]>(
        `/pipelines/${pipeline_id}/stages`
      );
      return formatApiResult(result);
    }
  );
}
