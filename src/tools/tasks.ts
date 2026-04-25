// 4 tools pra tasks: list, get, create, complete.
// O atalho `complete_task` evita o LLM ter que saber o valor 'concluido'.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CrmApiClient, formatApiResult } from "../client.js";
import { idSchema, paginationSchema } from "./shared.js";

const taskStatusValues = ["a_fazer", "em_andamento", "concluido", "cancelado"] as const;
const taskPriorityValues = ["baixa", "media", "alta", "urgente"] as const;

export function registerTasksTools(server: McpServer, client: CrmApiClient) {
  server.registerTool(
    "crm_list_tasks",
    {
      title: "Listar tarefas",
      description:
        "Lista tarefas onde o usuario eh o assigned_to OU created_by. Filtros opcionais.",
      inputSchema: {
        ...paginationSchema,
        status: z
          .string()
          .optional()
          .describe(`Filtrar por status. Valores: ${taskStatusValues.join(", ")}`),
        priority: z
          .string()
          .optional()
          .describe(
            `Filtrar por prioridade. Valores: ${taskPriorityValues.join(", ")}`
          ),
      },
    },
    async ({ limit, offset, status, priority }) => {
      const result = await client.get<unknown[]>("/tasks", {
        limit,
        offset,
        status,
        priority,
      });
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_get_task",
    {
      title: "Buscar tarefa por id",
      description:
        "Retorna uma tarefa pelo UUID. So visivel se o owner for assigned_to ou created_by.",
      inputSchema: idSchema,
    },
    async ({ id }) => {
      const result = await client.get<unknown>(`/tasks/${id}`);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_create_task",
    {
      title: "Criar tarefa",
      description:
        "Cria nova tarefa. Se assigned_to nao for passado, atribui ao owner da chave.",
      inputSchema: {
        title: z.string().min(1).describe("Titulo da tarefa (obrigatorio)"),
        description: z.string().optional().describe("Detalhes da tarefa"),
        priority: z
          .string()
          .optional()
          .describe(
            `Prioridade. Default 'media'. Valores: ${taskPriorityValues.join(", ")}`
          ),
        status: z
          .string()
          .optional()
          .describe(
            `Status inicial. Default 'a_fazer'. Valores: ${taskStatusValues.join(", ")}`
          ),
        due_date: z
          .string()
          .optional()
          .describe("Data limite (ISO 8601: YYYY-MM-DD ou YYYY-MM-DDTHH:mm:ss)"),
        lead_id: z.string().uuid().optional().describe("UUID do lead vinculado"),
        deal_id: z.string().uuid().optional().describe("UUID do deal vinculado"),
        company_id: z.string().uuid().optional().describe("UUID da empresa"),
        contact_id: z.string().uuid().optional().describe("UUID do contato"),
        project_id: z.string().uuid().optional().describe("UUID do projeto"),
        assigned_to: z
          .string()
          .uuid()
          .optional()
          .describe("UUID do user atribuido. Se omitido, usa o owner."),
      },
    },
    async (args) => {
      const result = await client.post<unknown>("/tasks", args);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_complete_task",
    {
      title: "Marcar tarefa como concluida",
      description:
        "Atalho semantico pra marcar tarefa como concluida. Seta status='concluido' e completed_at automaticamente. Dispara webhook task.completed.",
      inputSchema: idSchema,
    },
    async ({ id }) => {
      const result = await client.patch<unknown>(`/tasks/${id}`, {
        status: "concluido",
      });
      return formatApiResult(result);
    }
  );
}
