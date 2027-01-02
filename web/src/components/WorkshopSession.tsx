"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { WorkshopDraft } from "@/lib/workshop/draft";

export type DraftSession = {
  draft: WorkshopDraft;
  unsaved: boolean; // Not in browser storage, even if an export was requested.
  atRisk: boolean; // No other copy under the workshop's save/export policy.
};

type WorkshopSession = {
  read(): DraftSession | null;
  remember(value: DraftSession): void;
  forget(): void;
};

const SessionContext = createContext<WorkshopSession | null>(null);

// One slot per mounted layout, not per route, server process or browser origin.
function createSession(): WorkshopSession {
  let latest: DraftSession | null = null;
  function beforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault();
    event.returnValue = "";
  }
  function update(value: DraftSession | null) {
    if (value?.atRisk && !latest?.atRisk) window.addEventListener("beforeunload", beforeUnload);
    if (!value?.atRisk && latest?.atRisk) window.removeEventListener("beforeunload", beforeUnload);
    latest = value;
  }
  return { read: () => latest, remember: update, forget: () => update(null) };
}

export function WorkshopSessionProvider({ children }: { children: ReactNode }) {
  const [session] = useState(createSession);
  useEffect(() => () => session.forget(), [session]);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useWorkshopSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("WorkshopSessionProvider is missing");
  return session;
}
