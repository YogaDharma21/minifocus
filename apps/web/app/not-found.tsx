import Link from "next/link";

export default function NotFound() {
  return (
    <main className="blocked-view" aria-label="Not found">
      <div
        className="mono subtle"
        style={{
          fontSize: "clamp(3.5rem, 9vw, 5.5rem)",
          fontWeight: 300,
          lineHeight: 1,
        }}
      >
        404
      </div>
      <h1
        style={{
          fontSize: "22px",
          fontWeight: 400,
          letterSpacing: "-0.02em",
        }}
      >
        Lost your flow
      </h1>
      <Link href="/" className="btn-primary" style={{ marginTop: "8px" }}>
        Return to Focus
      </Link>
    </main>
  );
}
