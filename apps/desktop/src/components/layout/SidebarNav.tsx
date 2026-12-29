import React from "react";
import { useDesktopStore, type ViewType } from "../../lib/store";

const NAV_ITEMS: { id: ViewType; label: string }[] = [
  { id: "FOCUS", label: "Focus" },
  { id: "TASKS", label: "Tasks" },
  { id: "JOURNAL", label: "Stats" },
  { id: "SHIELD", label: "Shield" },
  { id: "SETTINGS", label: "Settings" },
];

export const SidebarNav: React.FC = () => {
  const currentView = useDesktopStore((state) => state.currentView);
  const setView = useDesktopStore((state) => state.setView);

  return (
    <nav className="desktop-rail" aria-label="Desktop navigation">
      {NAV_ITEMS.map((item) => {
        const active = currentView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className="nav-link"
            aria-current={active ? "page" : undefined}
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
};
