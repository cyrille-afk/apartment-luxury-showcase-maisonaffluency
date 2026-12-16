import { useEffect, useState } from "react";
import { Link, useSearchParams } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type State = "loading" | "subscribed" | "unsubscribed" | "invalid" | "error";

const readState = (value: unknown): State => {
  if (!value || typeof value !== "object") return "invalid";
  return (value as { subscribed?: unknown }).subscribed === true ? "subscribed" : "unsubscribed";
};

export default function TradeDispatchPreferences() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<State>("loading");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    if (!/^[0-9a-f]{64}$/.test(token)) {
      setState("invalid");
      return;
    }
    void supabase.rpc("trade_dispatch_preference", { p_token: token }).then(({ data, error }) => {
      if (active) setState(error ? "error" : readState(data));
    });
    return () => { active = false; };
  }, [token]);

  const change = async (subscribed: boolean) => {
    setSaving(true);
    const { data, error } = await supabase.rpc("set_trade_dispatch_preference", {
      p_token: token,
      p_subscribed: subscribed,
    });
    setSaving(false);
    if (error) { setState("error"); return; }
    setSaved(true);
    setState(readState(data));
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-md space-y-6 text-center">
        <p className="font-body text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Maison Affluency</p>
        <h1 className="font-display text-2xl text-foreground">Trade Dispatch preferences</h1>
        <div role="status" className="space-y-5">
          {state === "loading" && <p className="font-body text-sm text-muted-foreground">Checking your link…</p>}
          {state === "invalid" && <p className="font-body text-sm text-destructive">This link is not valid. Please use the link in your most recent dispatch.</p>}
          {state === "error" && <p className="font-body text-sm text-destructive">Your preference could not be updated. Please try again shortly.</p>}
          {state === "subscribed" && (
            <>
              <p className="font-body text-sm leading-relaxed text-muted-foreground">
                {saved ? "You are subscribed again to the weekly Trade Dispatch." : "You currently receive the weekly Trade Dispatch."} Unsubscribing does not affect quote, order or account emails.
              </p>
              <Button variant="outline" disabled={saving} onClick={() => void change(false)}>Unsubscribe from the Trade Dispatch</Button>
            </>
          )}
          {state === "unsubscribed" && (
            <>
              <p className="font-body text-sm leading-relaxed text-muted-foreground">
                You no longer receive the weekly Trade Dispatch. Quote, order and account emails continue as usual.
              </p>
              <Button variant="outline" disabled={saving} onClick={() => void change(true)}>Subscribe again</Button>
            </>
          )}
        </div>
        <Link to="/" className="inline-block font-body text-xs uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground">Return to Maison Affluency</Link>
      </div>
    </div>
  );
}
