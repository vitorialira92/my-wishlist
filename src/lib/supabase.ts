import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getServerEnv } from './env'

let client: SupabaseClient | null = null

/**
 * Cliente com a service_role key. SÓ pode ser usado no servidor
 * (o import de 'server-only' quebra o build se vazar para o navegador).
 */
export function getDb(): SupabaseClient {
  if (client) return client
  const env = getServerEnv()
  client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'x-application-name': 'my-wishlist' } },
  })
  return client
}
