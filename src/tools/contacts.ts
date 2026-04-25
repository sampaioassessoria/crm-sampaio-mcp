// 3 tools pra contacts: list, get, create.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CrmApiClient, formatApiResult } from "../client.js";
import { idSchema, paginationSchema } from "./shared.js";

export function registerContactsTools(server: McpServer, client: CrmApiClient) {
  server.registerTool(
    "crm_list_contacts",
    {
      title: "Listar contatos",
      description: "Lista contatos do owner. Filtros: q (nome/email), company_id.",
      inputSchema: {
        ...paginationSchema,
        q: z.string().optional().describe("Busca ILIKE em nome ou email"),
        company_id: z
          .string()
          .uuid()
          .optional()
          .describe("Filtrar contatos de uma empresa especifica"),
      },
    },
    async ({ limit, offset, q, company_id }) => {
      const result = await client.get<unknown[]>("/contacts", {
        limit,
        offset,
        q,
        company_id,
      });
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_get_contact",
    {
      title: "Buscar contato por id",
      description: "Retorna contato pelo UUID.",
      inputSchema: idSchema,
    },
    async ({ id }) => {
      const result = await client.get<unknown>(`/contacts/${id}`);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_create_contact",
    {
      title: "Criar contato",
      description:
        "Cria contato. IDEMPOTENTE: se ja existir contato com mesmo email OU mesmo whatsapp pro owner, retorna o existente com meta.deduplicated=true. Passe force=true pra forcar criacao mesmo com duplicata.",
      inputSchema: {
        full_name: z.string().min(1).describe("Nome completo (obrigatorio)"),
        email: z.string().email().optional().describe("Email do contato"),
        phone: z.string().optional().describe("Telefone"),
        whatsapp: z.string().optional().describe("Whatsapp"),
        position: z.string().optional().describe("Cargo"),
        linkedin: z.string().optional().describe("URL do LinkedIn"),
        company_id: z
          .string()
          .uuid()
          .optional()
          .describe("UUID da empresa vinculada"),
        is_primary: z
          .boolean()
          .optional()
          .describe("Marca como contato primario da empresa. Default false"),
        notes: z.string().optional().describe("Observacoes"),
        force: z
          .boolean()
          .optional()
          .describe("Pula a deduplicacao automatica por email/whatsapp"),
      },
    },
    async ({ force, ...body }) => {
      const path = force ? "/contacts?force=1" : "/contacts";
      const result = await client.post<unknown>(path, body);
      return formatApiResult(result);
    }
  );
}
