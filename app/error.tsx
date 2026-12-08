'use client'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="auth-screen">
      <section className="auth-card">
        <p className="kicker">Something went wrong</p>
        <h1>Let’s try that again.</h1>
        <p className="muted">Your changes may not have been saved. Reload this page to continue.</p>
        <button className="primary-button" onClick={reset}>
          Try again
        </button>
      </section>
    </div>
  )
}
