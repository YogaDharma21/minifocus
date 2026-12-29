import { InteractiveTimer } from "@/components/landing/interactive-timer"

const capabilities = [
  {
    name: "Timer",
    description:
      "Count up in flow and earn a quiet break proportional to your session.",
  },
  {
    name: "Tasks",
    description:
      "Keep a flat list of work and attach one line straight to the clock.",
  },
  {
    name: "Shield",
    description:
      "Block chosen sites and apps during focused blocks across desktop, browser, and phone.",
  },
]

const platforms = [
  {
    title: "Web",
    meta: "Browser client",
    href: "https://app.focustrackers.my.id",
  },
  {
    title: "Desktop",
    meta: "Electron app",
    href: "https://github.com/YogaDharma21/minifocus/tree/main/apps/desktop",
  },
  {
    title: "Mobile",
    meta: "Android and iOS",
    href: "https://github.com/YogaDharma21/minifocus/tree/main/apps/mobile",
  },
  {
    title: "Extension",
    meta: "Browser shield",
    href: "https://github.com/YogaDharma21/minifocus/tree/main/apps/extension",
  },
]

export default function Home() {
  return (
    <main className="landing-wrap">
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <h1 className="monumental">Stay in flow</h1>
          <p className="muted landing-subtitle">
            A quiet timer, task list, and blocker for focused work.
          </p>
          <a
            href="https://app.focustrackers.my.id"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-quiet"
          >
            Launch Web App
          </a>
        </div>
        <InteractiveTimer />
      </section>

      <section className="landing-band" aria-label="Capabilities">
        {capabilities.map((cap) => (
          <div key={cap.name} className="cap-row">
            <h2 className="cap-title">{cap.name}</h2>
            <p className="muted cap-desc">{cap.description}</p>
          </div>
        ))}
      </section>

      <section className="landing-band" aria-label="Platforms">
        <div className="platform-grid">
          {platforms.map((platform) => (
            <a
              key={platform.title}
              href={platform.href}
              target="_blank"
              rel="noopener noreferrer"
              className="platform-card"
            >
              <span className="platform-title">{platform.title}</span>
              <span className="subtle platform-meta">{platform.meta}</span>
            </a>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <span className="mono">MiniFocus v0.0.1</span>
        <div className="row landing-footer-meta">
          <span>MIT open source</span>
          <a
            href="https://github.com/YogaDharma21/minifocus"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link is-subtle"
          >
            GitHub
          </a>
        </div>
      </footer>
    </main>
  )
}
