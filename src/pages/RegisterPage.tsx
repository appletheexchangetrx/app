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

export function RegisterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirectPath = getSafeRedirect(searchParams.get('redirect'))
  const { register } = useAuth()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault()

    const cleanName = fullName.trim()
    const cleanPhone = phone.trim()
    const cleanEmail = email.trim()

    if (!cleanName) {
      setError('Nama lengkap wajib diisi.')
      return
    }
    if (!cleanPhone) {
      setError('Nomor telepon wajib diisi.')
      return
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Format email tidak valid.')
      return
    }
    if (password.length < 8 || password.length > 128) {
      setError('Password harus terdiri dari 8 hingga 128 karakter.')
      return
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await register({
        full_name: cleanName,
        phone: cleanPhone,
        password,
        ...(cleanEmail ? { email: cleanEmail } : {}),
      })
      navigate(redirectPath, { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Pendaftaran gagal. Silakan periksa data Anda.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <StandaloneLayout
      title="Register"
      bottomAction={
        <Button
          fullWidth
          loading={submitting}
          onClick={() => void handleSubmit()}
        >
          Register
        </Button>
      }
    >
      <div className="trx-page">
        <Card>
          <h2 className="trx-auth-title">Buat Akun Baru</h2>
          <p className="trx-auth-subtitle">
            Daftar untuk melacak pesanan dan menghubungi Livechat toko.
          </p>

          {error ? (
            <div className="trx-alert trx-alert--error" role="alert">
              {error}
            </div>
          ) : null}

          <form className="trx-form-stack" onSubmit={(e) => void handleSubmit(e)}>
            <Input
              label="Nama Lengkap"
              type="text"
              autoComplete="name"
              placeholder="Nama sesuai akun"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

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
              label="Email (Opsional)"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="nama@contoh.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              hint="8–128 karakter."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Input
              label="Konfirmasi Password"
              type="password"
              autoComplete="new-password"
              placeholder="Ulangi password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </form>
        </Card>

        <Card>
          <div className="trx-auth-footer">
            <span>Sudah memiliki akun?</span>
            <Link
              to={
                redirectPath !== '/profile'
                  ? `/login?redirect=${encodeURIComponent(redirectPath)}`
                  : '/login'
              }
            >
              Login
            </Link>
          </div>
        </Card>
      </div>
    </StandaloneLayout>
  )
}
