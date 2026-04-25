// 3 tools pra companies: list, get, create.
// Sem PATCH no MVP — caso de uso "atualiza empresa via comando" eh raro.
// Adicionamos se aparecer demanda.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CrmApiClient, formatApiResult } from "../client.js";
import { idSchema, paginationSchema } from "./shared.js";

export function registerCompaniesTools(server: McpServer, client: CrmApiClient) {
  server.registerTool(
    "crm_list_companies",
    {
      title: "Listar empresas",
      description: "Lista empresas do owner. Filtros opcionais por nome (q) e status.",
      inputSchema: {
        ...paginationSchema,
        q: z
          .string()
          .optional()
          .describe("Busca ILIKE no nome (ex: 'acme' acha 'Acme Ltda')"),
        status: z
          .string()
          .optional()
          .describe("Filtrar por status (ex: 'ativo', 'inativo')"),
      },
    },
    async ({ limit, offset, q, status }) => {
      const result = await client.get<unknown[]>("/companies", {
        limit,
        offset,
        q,
        status,
      });
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_get_company",
    {
      title: "Buscar empresa por id",
      description: "Retorna empresa pelo UUID.",
      inputSchema: idSchema,
    },
    async ({ id }) => {
      const result = await client.get<unknown>(`/companies/${id}`);
      return formatApiResult(result);
    }
  );

  server.registerTool(
    "crm_create_company",
    {
      title: "Criar empresa",
      description:
        "Cria empresa. IDEMPOTENTE: se ja existir empresa com mesmo nome (case-insensitive) pro mesmo owner, retorna a existente com meta.deduplicated=true em vez de criar nova.",
      inputSchema: {
        name: z.string().min(1).describe("Razao social (obrigatorio)"),
        trading_name: z.string().optional().describe("Nome fantasia"),
        cnpj: z.string().optional().describe("CNPJ (formato livre)"),
        email: z.string().email().optional().describe("Email da empresa"),
        phone: z.string().optional().describe("Telefone"),
        website: z.string().optional().describe("Site"),
        address: z.string().optional().describe("Endereco"),
        city: z.string().optional().describe("Cidade"),
        state: z.string().optional().describe("UF"),
        zip_code: z.string().optional().describe("CEP"),
        status: z
          .string()
          .optional()
          .describe("Status inicial. Default 'ativo'"),
        notes: z.string().optional().describe("Observacoes"),
      },
    },
    async (args) => {
      const result = await client.post<unknown>("/companies", args);
      return formatApiResult(result);
    }
  );
}
