import React, { useState } from "react";
import { CloseIcon } from "@minifocus/ui";
import { useDesktopStore } from "../../lib/store";

type ShieldRow = {
  kind: "site" | "app";
  value: string;
};

export const ShieldPage: React.FC = () => {
  const shield = useDesktopStore((state) => state.shield);
  const setShieldEnabled = useDesktopStore((state) => state.setShieldEnabled);
  const addShieldRule = useDesktopStore((state) => state.addShieldRule);
  const removeBlockedSite = useDesktopStore((state) => state.removeBlockedSite);
  const removeBlockedApp = useDesktopStore((state) => state.removeBlockedApp);

  const [draft, setDraft] = useState("");

  const entries: ShieldRow[] = [
    ...shield.blockedSites.map((value) => ({ kind: "site" as const, value })),
    ...shield.blockedApps.map((value) => ({ kind: "app" as const, value })),
  ];

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!draft.trim()) return;
    addShieldRule(draft);
    setDraft("");
  };

  const handleRemove = (entry: ShieldRow) => {
    if (entry.kind === "site") removeBlockedSite(entry.value);
    else removeBlockedApp(entry.value);
  };

  return (
    <section className="col-520" aria-label="Focus Shield">
      <div className="setting-row" style={{ paddingTop: 0, marginBottom: 20 }}>
        <span className="setting-label">Focus Shield</span>
        <button
          type="button"
          className="switch"
          role="switch"
          aria-checked={shield.enabled}
          aria-label="Toggle Focus Shield"
          onClick={() => setShieldEnabled(!shield.enabled)}
        />
      </div>

      <form className="add-row" onSubmit={handleSubmit}>
        <input
          className="line-input mono"
          type="text"
          placeholder="Add site or app"
          aria-label="Add site or app"
          value={draft}
          onChange={(ev) => setDraft(ev.target.value)}
        />
        <button type="submit" className="text-link" style={{ flexShrink: 0 }}>
          Add
        </button>
      </form>

      <div>
        {entries.length > 0 ? (
          entries.map((entry) => (
            <div key={`${entry.kind}:${entry.value}`} className="flat-row">
              <span className="mono truncate" style={{ fontSize: 13, color: "var(--fg-muted)" }}>
                {entry.value}
              </span>
              <button
                type="button"
                className="icon-btn row-del"
                aria-label={`Remove ${entry.value}`}
                onClick={() => handleRemove(entry)}
              >
                <CloseIcon size={14} />
              </button>
            </div>
          ))
        ) : (
          <div className="subtle" style={{ padding: "20px 0", fontSize: 13 }}>
            No blocked items
          </div>
        )}
      </div>
    </section>
  );
};
