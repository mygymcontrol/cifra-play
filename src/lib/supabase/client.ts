import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database'

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      cookies: {
        getAll() {
          // Lê todos os cookies do documento
          if (typeof document === 'undefined') return []
          if (!document.cookie) return []
          return document.cookie
            .split(';')
            .map((c) => {
              const [name, ...rest] = c.trim().split('=')
              const raw = rest.join('=')
              let value = raw
              try { value = decodeURIComponent(raw) } catch {}
              return { name, value }
            })
            .filter((c) => c.name)
        },
        setAll(cookiesToSet) {
          if (typeof document === 'undefined') return
          const secure = location.protocol === 'https:' ? '; secure' : ''
          cookiesToSet.forEach(({ name, value, options }) => {
            // O Supabase pede para APAGAR pedaços antigos da sessão (maxAge 0).
            // Se regravarmos esses cookies, fica um token revogado no navegador
            // e o servidor desloga o usuário a cada troca de tela.
            const isDelete = !value || options?.maxAge === 0
            const maxAge = isDelete ? 0 : ONE_YEAR_SECONDS
            const encoded = isDelete ? '' : encodeURIComponent(value)
            document.cookie = `${name}=${encoded}; path=/; max-age=${maxAge}; samesite=lax${secure}`
          })
        },
      },
    }
  )
}
