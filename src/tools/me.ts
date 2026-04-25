// Tool de healthcheck. Validar se a chave esta funcionando, e descobrir
// qual eh o owner_id (util pra debugar webhooks).

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CrmApiClient, formatApiResult } from "../client.js";

export function registerMeTools(server: McpServer, client: CrmApiClient) {
  server.registerTool(
    "crm_me",
    {
      title: "Quem sou eu (healthcheck)",
      description:
        "Retorna informacoes do dono da chave de API: owner_id, key_id, scopes, nome e email. Use pra confirmar que a chave esta valida.",
      inputSchema: {},
    },
    async () => {
      const result = await client.get<{
        owner_id: string;
        key_id: string;
        scopes: string[];
        full_name: string;
        email: string;
      }>("/me");
      return formatApiResult(result);
    }
  );
}
