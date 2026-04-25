#!/usr/bin/env node

// Entry point do MCP server. Stdio transport — fala JSON-RPC pelo stdin/stdout
// com o client (Claude Code, Cursor, ou qualquer outro client MCP).
//
// CRITICO: nada de console.log. Stdout eh canal MCP — qualquer print quebra
// o protocolo. Logs vao pro stderr.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CrmApiClient } from "./client.js";
import { registerCompaniesTools } from "./tools/companies.js";
import { registerContactsTools } from "./tools/contacts.js";
import { registerDealsTools } from "./tools/deals.js";
import { registerLeadsTools } from "./tools/leads.js";
import { registerMeTools } from "./tools/me.js";
import { registerPipelinesTools } from "./tools/pipelines.js";
import { registerTasksTools } from "./tools/tasks.js";

const VERSION = "0.2.0";

async function main() {
  const apiKey = process.env.CRM_API_KEY;
  if (!apiKey) {
    console.error(
      "ERRO: CRM_API_KEY nao definida.\n" +
        "Gere uma chave em https://crm.sampaioassessoria.com/integracoes\n" +
        "(card 'API do CRM' > Nova chave) e exporte como CRM_API_KEY."
    );
    process.exit(1);
  }

  const client = new CrmApiClient({
    apiKey,
    baseUrl: process.env.CRM_API_BASE_URL,
  });

  const server = new McpServer({
    name: "crm-sampaio-mcp",
    version: VERSION,
  });

  // Registra todas as tools agrupadas por recurso
  registerMeTools(server, client);
  registerLeadsTools(server, client);
  registerTasksTools(server, client);
  registerDealsTools(server, client);
  registerCompaniesTools(server, client);
  registerContactsTools(server, client);
  registerPipelinesTools(server, client);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error(`[crm-sampaio-mcp v${VERSION}] pronto.`);
}

main().catch((err) => {
  console.error("Erro fatal:", err);
  process.exit(1);
});
