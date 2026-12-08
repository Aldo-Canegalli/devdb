import Link from 'next/link'
export default function NotFound() {
  return (
    <div className="auth-screen">
      <h1>Page not found.</h1>
      <Link href="/" className="primary-button">
        Return home
      </Link>
    </div>
  )
}
