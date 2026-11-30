import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type MobileView = "room" | "keyplan";
type SyncScope = { cancelled: boolean; revision: number; pending: MobileView | null; writing: boolean; save: () => Promise<void> };

/** Only explicit choices are saved; rendering a generated image is temporary. */
export function useResidenceMobileView(token: string, packageId: string) {
  const { user, loading } = useAuth();
  const userId = user?.id;
  const [mobileView, setMobileView] = useState<MobileView>("room");
  const scopeRef = useRef<SyncScope | null>(null);
  const storageKey = userId
    ? `ma-residence-account-mobile-view-v1:${userId}:${packageId}`
    : `ma-residence-mobile-view-v1:${encodeURIComponent(token)}:${encodeURIComponent(packageId)}`;

  function cache(view: MobileView) {
    try { window.localStorage.setItem(storageKey, view); }
    catch { /* Storage is optional. */ }
  }

  useEffect(() => {
    if (loading) return;
    const scope: SyncScope = { cancelled: false, revision: 0, pending: null, writing: false, save: async () => {} };
    scopeRef.current = scope;
    let local: MobileView | null = null;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "room" || saved === "keyplan") local = saved;
    } catch { /* Account reads still work without browser storage. */ }
    setMobileView(local ?? "room");

    scope.save = async () => {
      if (!userId || scope.cancelled || scope.writing || !scope.pending) return;
      const view = scope.pending;
      scope.writing = true;
      try {
        const { error } = await supabase.from("user_residence_view_preferences").upsert({ user_id: userId, package_id: packageId, mobile_view: view, updated_at: new Date().toISOString() });
        if (error) return;
        if (scope.pending === view) scope.pending = null;
      } catch { return; }
      finally { scope.writing = false; }
      if (scope.pending) await scope.save();
    };
    async function refresh() {
      if (!userId || scope.cancelled) return;
      if (scope.pending) { await scope.save(); if (scope.pending) return; }
      const revision = scope.revision;
      try {
        const { data, error } = await supabase.from("user_residence_view_preferences").select("mobile_view").eq("user_id", userId).eq("package_id", packageId).maybeSingle();
        if (error || scope.cancelled || revision !== scope.revision) return;
        if (data?.mobile_view === "room" || data?.mobile_view === "keyplan") {
          setMobileView(data.mobile_view);
          try { window.localStorage.setItem(storageKey, data.mobile_view); } catch { /* Optional cache. */ }
        } else if (local) {
          scope.pending = local;
          await scope.save();
        }
      } catch { /* Keep the local fallback during an outage. */ }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      scope.cancelled = true;
      if (scopeRef.current === scope) scopeRef.current = null;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [loading, userId, packageId, storageKey]);

  function selectMobileView(view: MobileView) {
    setMobileView(view);
    cache(view);
    const scope = scopeRef.current;
    if (scope) {
      scope.revision++;
      scope.pending = view;
      void scope.save();
    }
  }
  return { mobileView, selectMobileView, revealRoom: () => setMobileView("room") };
}