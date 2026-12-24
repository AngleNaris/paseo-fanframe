import type { WorkspaceRowBadgeProps } from "@getpaseo/plugin/client/ui";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { readSidebarPreference } from "./web";

type Listener = () => void;
type Target = { projectId?: string | null; directory?: string; projectRootPath?: string | null };
type Provider = {
  subscribe(listener: Listener): Listener;
  lookup: ((workspace: Target, zh: boolean) => WorkspaceRowBadgeProps | null) | null;
};

// Paseo 0.22 exposes badge registration but no renderer for custom sidebar views.
// Moonphase owns matching, settings and refresh. Never read another plugin's files.
const key = Symbol.for("paseo-moonphase.sidebar.v1");
const scope = globalThis as typeof globalThis & {
  [key]?: { hosts: Map<string, Provider>; listeners: Set<Listener> };
};

// Read the web client's Show preference once per sidebar tick, never once per row.
let checkedAt: number | undefined;
let visible = true;
export function progressVisible(tick: number) {
  if (tick !== checkedAt) {
    checkedAt = tick;
    try {
      const raw = readSidebarPreference("@paseo:app-settings");
      visible = !raw || JSON.parse(raw)?.sidebarPluginRowBadgeItems?.["paseo-moonphase/moonphase-row-badge"] !== false;
    } catch {
      visible = true;
    }
  }
  return visible;
}

export function subscribeProgress(hostId: string, notify: Listener) {
  const registry = scope[key] ??= { hosts: new Map(), listeners: new Set<Listener>() };
  let provider: Provider | undefined;
  let release: Listener | undefined;
  function bind() {
    const next = registry.hosts.get(hostId);
    if (next === provider) return;
    release?.();
    provider = next;
    try {
      release = provider?.subscribe(notify);
    } catch {
      release = undefined;
    }
    notify();
  }
  registry.listeners.add(bind);
  bind();
  return () => {
    registry.listeners.delete(bind);
    release?.();
    if (!registry.listeners.size && !registry.hosts.size) delete scope[key];
  };
}

export function useSidebarProgress(hostId: string, ws: Target | null, locale: string, enabled: boolean) {
  const subscribe = useCallback((notify: Listener) =>
    enabled ? subscribeProgress(hostId, notify) : () => {}, [enabled, hostId]);
  const lookup = useSyncExternalStore(subscribe, () => enabled ? scope[key]?.hosts.get(hostId)?.lookup ?? null : null);
  const { projectId, directory, projectRootPath } = ws ?? {};
  // Hover and relative-time updates do not change project routing.
  return useMemo(() => {
    if (!lookup || !(directory || projectId || projectRootPath)) return null;
    try {
      const badge = lookup({ projectId, directory, projectRootPath }, locale.toLowerCase().startsWith("zh"));
      return typeof badge?.label === "string" && badge.label ? badge : null;
    } catch {
      return null;
    }
  }, [lookup, projectId, directory, projectRootPath, locale]);
}
