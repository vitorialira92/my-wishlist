import 'server-only'
import { z } from 'zod'

const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))

const serverEnvSchema = z.object({
  SUPABASE_URL: z.url({ error: 'SUPABASE_URL deve ser a URL do projeto Supabase' }),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, { error: 'SUPABASE_SERVICE_ROLE_KEY ausente' }),
  ADMIN_ACCESS_CODE: z.string().min(16, { error: 'ADMIN_ACCESS_CODE deve ter pelo menos 16 caracteres' }),
  SESSION_SECRET: z.string().min(32, { error: 'SESSION_SECRET deve ter pelo menos 32 caracteres' }),
  CODE_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, { error: 'CODE_ENCRYPTION_KEY deve ter 64 caracteres hexadecimais (32 bytes)' }),
  NEXT_PUBLIC_SITE_URL: optional,
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

let cached: ServerEnv | null = null

/** Lê e valida as variáveis de ambiente do servidor (falha com mensagem clara). */
export function getServerEnv(): ServerEnv {
  if (cached) return cached
  const parsed = serverEnvSchema.safeParse(process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `- ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Variáveis de ambiente inválidas ou ausentes:\n${issues}\nVeja .env.example e o README.`)
  }
  cached = parsed.data
  return cached
}

/** Apenas para testes. */
export function resetEnvCache(): void {
  cached = null
}
