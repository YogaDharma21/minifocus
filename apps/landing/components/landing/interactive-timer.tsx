"use client"

import { useEffect, useState } from "react"

const INITIAL_SECONDS = 1500

function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = String(Math.floor(safe / 60)).padStart(2, "0")
  const seconds = String(safe % 60).padStart(2, "0")
  return `${minutes}:${seconds}`
}

export function InteractiveTimer() {
  const [running, setRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_SECONDS)

  const isActive = running && secondsLeft > 0

  useEffect(() => {
    if (!isActive) return

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1))
    }, 1000)

    return () => window.clearInterval(id)
  }, [isActive])

  const handleToggle = () => {
    if (isActive) {
      setRunning(false)
      return
    }
    if (secondsLeft === 0) {
      setSecondsLeft(INITIAL_SECONDS)
    }
    setRunning(true)
  }

  const handleReset = () => {
    setRunning(false)
    setSecondsLeft(INITIAL_SECONDS)
  }

  return (
    <div className="landing-clock-slab" aria-label="Live timer preview">
      <span className="zen-state">Flow</span>
      <div className="mono landing-clock">{formatClock(secondsLeft)}</div>
      <div className="zen-actions landing-clock-actions">
        <button type="button" className="btn-primary" onClick={handleToggle}>
          {isActive ? "Pause" : "Start"}
        </button>
        <button
          type="button"
          className="text-link is-subtle"
          onClick={handleReset}
        >
          Reset
        </button>
      </div>
    </div>
  )
}
