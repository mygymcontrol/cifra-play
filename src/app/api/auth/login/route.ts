import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

const DEFAULT_PASSWORD = 'cifra-play-2024-access'

export async function POST(request: Request) {
  const { email, resetPassword } = await request.json()
  const normalizedEmail = email.toLowerCase().trim()

  const admin = createAdminClient()

  // Verificar se o email está autorizado
  const { data: allowed } = await admin
    .from('allowed_emails')
    .select('id')
    .eq('email', normalizedEmail)
    .single()

  if (!allowed) {
    return NextResponse.json(
      { error: 'Este e-mail não está autorizado.' },
      { status: 403 }
    )
  }

  // Tenta criar o usuário; se já existir, segue normalmente
  const { error: createError } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: DEFAULT_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: normalizedEmail.split('@')[0] },
  })

  const alreadyExists = createError && /already|registered|exists/i.test(createError.message)
  if (createError && !alreadyExists) {
    return NextResponse.json(
      { error: 'Erro ao criar conta.' },
      { status: 500 }
    )
  }

  // Só redefine a senha quando o login com a senha padrão falhou.
  // Trocar a senha encerra TODAS as sessões do usuário no Supabase, então
  // fazer isso a cada login derrubava o acesso nos outros aparelhos
  // (e no app instalado na tela de início do iPhone, que tem cookies próprios).
  if (alreadyExists && resetPassword) {
    const userId = await findUserId(admin, normalizedEmail)
    if (userId) {
      await admin.auth.admin.updateUserById(userId, {
        password: DEFAULT_PASSWORD,
        email_confirm: true,
      })
    }
  }

  // Retornar sucesso — o client fará o signIn com a senha padrão
  return NextResponse.json({ success: true })
}

async function findUserId(admin: ReturnType<typeof createAdminClient>, email: string) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error || !data?.users?.length) return null
    const user = data.users.find((u) => u.email === email)
    if (user) return user.id
    if (data.users.length < 200) return null
  }
  return null
}
