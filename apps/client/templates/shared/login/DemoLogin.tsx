'use client'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { loginSchema, type LoginValues } from '@/lib/memberSchemas'
import { Login, type LoginDesign } from './Login'

export function DemoLogin(props: LoginDesign) {
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })
  const [message, setMessage] = useState('')
  const pending = form.formState.isSubmitting
  return (
    <Login
      {...props}
      form={form}
      disabled={pending}
      action={pending ? '확인 중…' : props.action}
      onSubmit={form.handleSubmit(
        async () => {
          setMessage('')
          await new Promise((resolve) => setTimeout(resolve, 450))
          form.reset({ email: '', password: '', remember_me: false })
          setMessage('입력 확인 완료 · 실제 로그인은 진행되지 않습니다.')
        },
        () => setMessage('')
      )}
      feedback={message ? <div role="status">{message}</div> : null}
      onDemoLink={(label) => setMessage(label + ' 페이지는 실제 회원 사이트에서 연결됩니다.')}
    />
  )
}
