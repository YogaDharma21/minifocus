import React, { useEffect, useState } from "react";
import { electron } from "../../lib/electron";
import { useDesktopStore } from "../../lib/store";

export const TitleBar: React.FC = () => {
  const setMiniMode = useDesktopStore((state) => state.setMiniMode);
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    let mounted = true;
    electron
      .isMaximized()
      .then((maximized) => {
        if (mounted) setIsMaximized(maximized);
      })
      .catch(() => {});

    const unsubscribe = electron.onMaximizeChange((maximized) => {
      if (mounted) setIsMaximized(maximized);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return (
    <header className="desktop-header drag-region">
      <span className="desktop-header-title">MiniFocus Desktop</span>

      <div className="desktop-header-actions no-drag">
        <button
          type="button"
          onClick={() => setMiniMode(true)}
          className="text-link is-subtle"
          aria-label="Mini timer"
        >
          Mini
        </button>

        <button
          type="button"
          onClick={() => electron.minimizeWindow()}
          className="win-ctrl-btn"
          aria-label="Minimize"
          title="Minimize"
        >
          <svg
            width={12}
            height={12}
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <line x1="2" y1="6" x2="10" y2="6" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => electron.maximizeWindow()}
          className="win-ctrl-btn"
          aria-label={isMaximized ? "Restore" : "Maximize"}
          title={isMaximized ? "Restore" : "Maximize"}
        >
          {isMaximized ? (
            <svg
              width={12}
              height={12}
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.2}
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="4" width="6" height="6" />
              <polyline points="4 4 4 2 10 2 10 8 8 8" />
            </svg>
          ) : (
            <svg
              width={12}
              height={12}
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.2}
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2.5" y="2.5" width="7" height="7" />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={() => electron.closeWindow()}
          className="win-ctrl-btn is-close"
          aria-label="Close"
          title="Close"
        >
          <svg
            width={12}
            height={12}
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" />
          </svg>
        </button>
      </div>
    </header>
  );
};
