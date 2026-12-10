import { Link, useLocation, useParams } from 'react-router-dom'

type RoutePlaceholderProps = {
  title: string
}

export function RoutePlaceholder({ title }: RoutePlaceholderProps) {
  const location = useLocation()
  const params = useParams()

  return (
    <main className="foundation-screen">
      <span className="foundation-eyebrow">TRX APP · FOUNDATION</span>
      <h1>{title}</h1>
      <p>Project Foundation berhasil dimuat. UI dan alur fitur akan dibangun pada checkpoint modul berikutnya.</p>
      <code>{location.pathname}</code>
      {params.id ? <code>Record: {params.id}</code> : null}
      <Link to="/">Kembali ke Home</Link>
    </main>
  )
}
