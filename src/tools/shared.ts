// Schemas e helpers compartilhados pelas tools.
//
// MCP SDK aceita um "ZodRawShape" — i.e. `{ foo: z.string() }` — NAO um
// `z.object({...})`. O SDK envolve em z.object por dentro. Por isso exportamos
// os schemas como objetos planos.

import { z } from "zod";

// Comum a todas as listagens
export const paginationSchema = {
  limit: z
    .number()
    .int()
    .min(1)
    .max(200)
    .optional()
    .describe("Quantos itens retornar (1-200, default 50)"),
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Quantos itens pular (default 0)"),
};

// UUID validator pros endpoints de :id
export const idSchema = {
  id: z.string().uuid().describe("UUID do recurso"),
};
