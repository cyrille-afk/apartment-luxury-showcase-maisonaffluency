import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { Bell, X, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useRealtimeTables } from "@/contexts/RealtimeMultiplexerContext";
import { useNavigate } from "@/lib/router-compat";
import { formatDistanceToNow } from "date-fns";

interface NotificationMetadata {
  request_id?: string;
  requester_name?: string;
  requester_company?: string;
  product_name?: string;
  brand_name?: string;
  project_name?: string;
  project_location?: string;
  status?: string;
  quantity?: number;
  action_label?: string;
  action_link?: string;
}

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
  metadata?: NotificationMetadata | null;
}

const STATUS_TONES: Record<string, string> = {
  new: "bg-primary/15 text-primary",
  open: "bg-primary/15 text-primary",
  in_progress: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  awaiting_client: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  quoted: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  resolved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  completed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  closed: "bg-muted text-muted-foreground",
};

function StatusPill({ status }: { status: string }) {
  const tone = STATUS_TONES[status] ?? "bg-muted text-muted-foreground";
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded font-body text-[9px] uppercase tracking-wider ${tone}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function NotificationBell() {
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    if (!user) return;

    const fetchNotifications = async () => {
      const { data } = await (supabase as any)
        .from("notifications")
        .select("id, type, title, message, link, is_read, created_at, metadata")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      setNotifications(data || []);
    };

    fetchNotifications();
  }, [user]);

  // Shared realtime socket: the per-user server filter now runs client-side.
  useRealtimeTables(
    "notifications",
    (event) => {
      if (event.eventType !== "INSERT") return;
      const row = event.new as Notification & { user_id?: string };
      if (!row || (row.user_id && row.user_id !== user?.id)) return;
      setNotifications((prev) =>
        prev.some((n) => n.id === row.id) ? prev : [row, ...prev],
      );
    },
    !!user,
  );

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAsRead = async (id: string) => {
    await (supabase as any)
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
  };

  const markAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    await (supabase as any)
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const goTo = (n: Notification, href: string | null | undefined) => {
    if (!href) return;
    if (!n.is_read) markAsRead(n.id);
    navigate(href);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Button variant="ghost"
        onClick={() => setOpen(!open)}
        className="relative h-11 w-11 md:h-8 md:w-8 p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        title={frenchCopy("Notifications")}
        aria-label={frenchCopy("Notifications")}
        aria-expanded={open}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary text-primary-foreground rounded-full text-[9px] flex items-center justify-center font-body">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top))] md:absolute md:inset-x-auto md:right-0 md:top-full mt-2 md:w-96 bg-background border border-border rounded-lg shadow-lg z-50 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="font-display text-sm text-foreground">
                <FrenchText text={"Notifications"} /></h3>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <Button variant="ghost"
                    onClick={markAllRead}
                    className="min-h-11 md:min-h-0 h-auto px-2 font-body text-xs md:text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <FrenchText text={"Mark all read"} /></Button>
                )}
                <Button variant="ghost"
                  onClick={() => setOpen(false)}
                  aria-label={frenchCopy("Close notifications")}
                  className="h-11 w-11 md:h-7 md:w-7 p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <div className="max-h-[min(24rem,calc(100dvh-10rem))] overflow-y-auto overscroll-contain">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center font-body text-xs text-muted-foreground">
                  <FrenchText text={"No notifications yet"} /></p>
              ) : (
                notifications.map((n) => {
                  const meta = (n.metadata ?? {}) as NotificationMetadata;
                  const hasSummary =
                    meta.requester_name ||
                    meta.product_name ||
                    meta.project_name ||
                    meta.status;
                  const actionHref = meta.action_link || n.link;
                  const actionLabel = meta.action_label || "Open";

                  return (
                    <div
                      key={n.id}
                      className={`px-4 py-3 border-b border-border last:border-0 transition-colors ${
                        !n.is_read ? "bg-primary/5" : ""
                      }`}
                    >
                      <Button variant="ghost"
                        onClick={() => goTo(n, actionHref)}
                        className="w-full h-auto justify-start p-0 whitespace-normal text-left"
                      >
                        <div className="flex items-start gap-2">
                          {!n.is_read && (
                            <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-body text-xs font-medium text-foreground truncate">
                                {n.title}
                              </p>
                              {meta.status && <StatusPill status={meta.status} />}
                            </div>

                            {hasSummary ? (
                              <div className="mt-1 space-y-0.5">
                                {meta.requester_name && (
                                  <p className="font-body text-[11px] text-foreground/80 truncate">
                                    <span className="text-muted-foreground"><FrenchText text={"Name: "} /></span>
                                    {meta.requester_name}
                                    {meta.requester_company
                                      ? ` · ${meta.requester_company}`
                                      : ""}
                                  </p>
                                )}
                                {meta.product_name && (
                                  <p className="font-body text-[11px] text-foreground/80 truncate">
                                    <span className="text-muted-foreground"><FrenchText text={"Item: "} /></span>
                                    {meta.product_name}
                                    {meta.brand_name ? ` (${meta.brand_name})` : ""}
                                    {meta.quantity && meta.quantity > 1
                                      ? ` × ${meta.quantity}`
                                      : ""}
                                  </p>
                                )}
                                {(meta.project_name || meta.project_location) && (
                                  <p className="font-body text-[11px] text-foreground/80 truncate">
                                    <span className="text-muted-foreground"><FrenchText text={"Property: "} /></span>
                                    {meta.project_name || "—"}
                                    {meta.project_location
                                      ? ` · ${meta.project_location}`
                                      : ""}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="font-body text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                                {n.message}
                              </p>
                            )}

                            <p className="font-body text-[10px] text-muted-foreground/60 mt-1.5">
                              {formatDistanceToNow(new Date(n.created_at), {
                                addSuffix: true,
                              })}
                            </p>
                          </div>
                        </div>
                      </Button>

                      {actionHref && (
                        <div className="mt-2 flex items-center gap-2 pl-3.5">
                          <Button variant="ghost"
                            onClick={() => goTo(n, actionHref)}
                            className="inline-flex min-h-11 md:min-h-0 h-auto items-center gap-1 px-2 py-1 rounded border border-border text-[10px] font-body text-foreground hover:bg-muted transition-colors"
                          >
                            {actionLabel}
                            <ArrowRight className="w-3 h-3" />
                          </Button>
                          {!n.is_read && (
                            <Button variant="ghost"
                              onClick={() => markAsRead(n.id)}
                              className="min-h-11 md:min-h-0 h-auto px-2 text-xs md:text-[10px] font-body text-muted-foreground hover:text-foreground transition-colors"
                            >
                              <FrenchText text={"Mark read"} /></Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
