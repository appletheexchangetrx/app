import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { StandaloneLayout } from '../layouts/StandaloneLayout'
import { useAuth } from '../state/authStore'

function getSafeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/profile'
  }
  return raw
}

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirectPath = getSafeRedirect(searchParams.get('redirect'))
  const { login, sessionExpired, clearSessionExpiredNotice } = useAuth()

  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault()
    clearSessionExpiredNotice()

    const cleanPhone = phone.trim()
    if (!cleanPhone) {
      setError('Nomor telepon wajib diisi.')
      return
    }
    if (!password) {
      setError('Password wajib diisi.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await login({ phone: cleanPhone, password })
      navigate(redirectPath, { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Login gagal. Periksa nomor telepon dan password Anda.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <StandaloneLayout
      title="Login"
      bottomAction={
        <Button
          fullWidth
          loading={submitting}
          onClick={() => void handleSubmit()}
        >
          Login
        </Button>
      }
    >
      <div className="trx-page">
        <Card>
          <h2 className="trx-auth-title">Masuk ke TRX App</h2>
          <p className="trx-auth-subtitle">
            Gunakan nomor telepon dan password yang terdaftar.
          </p>

          {sessionExpired ? (
            <div className="trx-alert trx-alert--warning" role="status">
              Sesi Anda telah berakhir. Silakan login kembali.
            </div>
          ) : null}

          {error ? (
            <div className="trx-alert trx-alert--error" role="alert">
              {error}
            </div>
          ) : null}

          <form className="trx-form-stack" onSubmit={(e) => void handleSubmit(e)}>
            <Input
              label="Nomor Telepon"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+60123456789"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              rightSlot={
                <button
                  type="button"
                  className="trx-clear-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Tutup' : 'Lihat'}
                </button>
              }
            />
          </form>
        </Card>

        <Card>
          <div className="trx-auth-footer">
            <span>Belum punya akun?</span>
            <Link
              to={
                redirectPath !== '/profile'
                  ? `/register?redirect=${encodeURIComponent(redirectPath)}`
                  : '/register'
              }
            >
              Daftar sekarang
            </Link>
          </div>
        </Card>
      </div>
    </StandaloneLayout>
  )
}
