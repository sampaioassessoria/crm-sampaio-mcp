// Wrapper finininho da API REST do CRM. So fetch + injecao de Authorization.
//
// Sem axios pra zero deps na rede — o Node 20+ tem fetch nativo. Sem caching
// porque MCP eh CLI efemero, cada chamada eh um request novo.
//
// Padrao de retorno: { ok: true, data, meta? } | { ok: false, status, code, message }
// Mantemos a forma da API publica do CRM 1:1 pra nao perder informacao no caminho.

const DEFAULT_BASE_URL = "https://crm.sampaioassessoria.com/api/public/v1";

type ApiOk<T> = { ok: true; data: T; meta?: Record<string, unknown> };
type ApiErr = { ok: false; status: number; code: string; message: string };
export type ApiResult<T> = ApiOk<T> | ApiErr;

export class CrmApiClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(opts: { apiKey: string; baseUrl?: string }) {
    if (!opts.apiKey || !opts.apiKey.trim()) {
      throw new Error(
        "CRM_API_KEY ausente. Gere uma chave em /integracoes do CRM e exporte como CRM_API_KEY."
      );
    }
    this.apiKey = opts.apiKey.trim();
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async request<T>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    opts: { query?: Record<string, string | number | undefined>; body?: unknown } = {}
  ): Promise<ApiResult<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (opts.query) {
      for (const [k, v] of Object.entries(opts.query)) {
        if (v === undefined || v === null || v === "") continue;
        url.searchParams.set(k, String(v));
      }
    }

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "User-Agent": "crm-sampaio-mcp/0.1.0",
        },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      });
    } catch (err) {
      return {
        ok: false,
        status: 0,
        code: "network_error",
        message: err instanceof Error ? err.message : "Erro de rede desconhecido",
      };
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      return {
        ok: false,
        status: res.status,
        code: "invalid_response",
        message: `Resposta nao eh JSON valido (status ${res.status})`,
      };
    }

    if (!res.ok) {
      const errObj = (json as { error?: { code?: string; message?: string } })?.error;
      return {
        ok: false,
        status: res.status,
        code: errObj?.code ?? "unknown_error",
        message: errObj?.message ?? `HTTP ${res.status}`,
      };
    }

    const successObj = json as { data: T; meta?: Record<string, unknown> };
    return { ok: true, data: successObj.data, meta: successObj.meta };
  }

  // Atalhos
  get<T>(path: string, query?: Record<string, string | number | undefined>) {
    return this.request<T>("GET", path, { query });
  }
  post<T>(path: string, body: unknown) {
    return this.request<T>("POST", path, { body });
  }
  patch<T>(path: string, body: unknown) {
    return this.request<T>("PATCH", path, { body });
  }
}

// Helper pra formatar resultado da API como conteudo MCP. As tools usam isso
// pra responder de forma consistente — JSON pretty-printed em sucesso, mensagem
// de erro com codigo em falha. O LLM consome esse texto.
export function formatApiResult<T>(result: ApiResult<T>): {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
} {
  if (!result.ok) {
    return {
      content: [
        {
          type: "text",
          text: `Erro ${result.status} (${result.code}): ${result.message}`,
        },
      ],
      isError: true,
    };
  }

  const payload =
    result.meta !== undefined
      ? { data: result.data, meta: result.meta }
      : { data: result.data };

  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
  };
}
