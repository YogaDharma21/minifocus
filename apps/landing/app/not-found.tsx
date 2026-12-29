import Link from "next/link"

export default function NotFound() {
  return (
    <main className="blocked-view" aria-label="Not found">
      <div className="mono subtle not-found-code">404</div>
      <h1 className="not-found-title">Lost your flow</h1>
      <Link href="/" className="btn-primary not-found-action">
        Back to home
      </Link>
    </main>
  )
}
