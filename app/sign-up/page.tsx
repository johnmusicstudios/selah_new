import { redirect } from 'next/navigation'
import { getSession, safeNext } from '@/lib/session'
import { AuthForm } from '@/components/auth/auth-form'

export const metadata = { title: 'Create account' }

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next)
  const session = await getSession()
  if (session?.user) redirect(next)
  return <AuthForm mode="sign-up" next={next} />
}
