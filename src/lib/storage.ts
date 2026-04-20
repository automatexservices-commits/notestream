import type { VideoSession } from "./types";

const KEY = "notestream:v1:sessions";

export const loadSessions = (): VideoSession[] => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as VideoSession[]) : [];
  } catch {
    return [];
  }
};

export const saveSessions = (sessions: VideoSession[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(sessions));
  } catch (err) {
    console.warn("Failed to persist sessions", err);
  }
};

export const getSession = (id: string): VideoSession | undefined =>
  loadSessions().find((s) => s.id === id);

export const upsertSession = (session: VideoSession) => {
  const all = loadSessions();
  const idx = all.findIndex((s) => s.id === session.id);
  const next = { ...session, updatedAt: Date.now() };
  if (idx >= 0) all[idx] = next;
  else all.unshift(next);
  saveSessions(all);
};

export const deleteSession = (id: string) => {
  saveSessions(loadSessions().filter((s) => s.id !== id));
};
