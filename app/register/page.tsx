'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AuthScreen, useAuth } from '@/components/auth-provider'

export default function RegisterPage() {
  const { user } = useAuth(),
    router = useRouter()

  useEffect(() => {
    if (user) router.replace('/')
  }, [user, router])

  if (user) return null
  return <AuthScreen initialMode="register" />
}
