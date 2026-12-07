import { FrenchText, useFrenchCopy, useFrenchTemplate } from "@/components/FrenchText";
import { useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import affluencyLogoAsset from "@/assets/affluency-logo-full.jpeg.asset.json";
import { redeemViewingRoomAccess, requestViewingRoomEmailCode, verifyViewingRoomEmailCode } from "@/lib/viewingRoom.functions";

const affluencyLogo = affluencyLogoAsset.url;

type GateStep = "code" | "request" | "verify";

export function ViewingRoomAccessGate({
  locator,
  returnTo,
  magicFailed,
  onUnlocked,
}: {
  locator: string;
  returnTo: string | null;
  magicFailed: boolean;
  onUnlocked: (enteredCode: string | null) => Promise<void>;
}) {
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const [step, setStep] = useState<GateStep>("code");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const switchStep = (next: GateStep) => {
    setStep(next);
    setError("");
    setNotice("");
  };

  const submitInvitationCode = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = code.trim();
    if (!cleaned) return;
    setBusy(true);
    setError("");
    try {
      const access = await redeemViewingRoomAccess({ data: { token: cleaned, locator } });
      if (!access) {
        setError(frenchCopy("That access code is not valid for this viewing room. Check your invitation email or request a new code below."));
        return;
      }
      window.__lovableEvents?.track?.("project.viewing_room_unlocked", { method: "access_code" });
      setCode("");
      await onUnlocked(cleaned);
    } catch {
      setError(frenchCopy("We couldn’t verify your access code. Please try again or request a new code below."));
    } finally {
      setBusy(false);
    }
  };

  const sendEmailCode = async (targetEmail: string, isResend = false) => {
    const trimmed = targetEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(frenchCopy("Enter a valid email address."));
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await requestViewingRoomEmailCode({ data: { locator, email: trimmed } });
      if (!res.ok) {
        setError(
          res.reason === "cooldown"
            ? frenchCopy("Please wait 45 seconds before requesting another access code.")
            : frenchCopy("Too many code requests. Please wait a few minutes and try again."),
        );
        return;
      }
      setEmail(trimmed);
      setOtp("");
      setStep("verify");
      setNotice(
        isResend
          ? frenchTemplate("A fresh 6-digit access code has been generated and sent to __MA_VALUE_0__ if this address is invited. Enter it below within 10 minutes.", [trimmed])
          : frenchTemplate("A 6-digit access code has been generated and sent to __MA_VALUE_0__ if this address is invited. Enter it below within 10 minutes.", [trimmed]),
      );
    } catch (err) {
      setError(err instanceof Error ? frenchCopy(err.message) : frenchCopy("We couldn’t send your access code right now. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const submitEmailCode = async (event: React.FormEvent) => {
    event.preventDefault();
    const digits = otp.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError(frenchCopy("Enter the 6-digit access code from your email."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const access = await verifyViewingRoomEmailCode({ data: { locator, email: email.trim(), code: digits } });
      if (!access) {
        setError(frenchCopy("That 6-digit code is incorrect or has expired. Try again or request a fresh code."));
        return;
      }
      window.__lovableEvents?.track?.("project.viewing_room_unlocked", { method: "email_code" });
      setOtp("");
      await onUnlocked(null);
    } catch {
      setError(frenchCopy("We couldn’t verify that code. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="viewing-room min-h-[100dvh] bg-background px-6 py-16 text-center text-foreground sm:py-20">
      <img src={affluencyLogo} alt={frenchCopy("Affluency")} className="mx-auto mb-10 h-9 w-auto mix-blend-multiply" />
      {returnTo && (
        <a href={returnTo} className="mb-8 inline-flex items-center gap-2 text-xs text-muted-foreground underline-offset-4 hover:underline">
          <ArrowLeft className="size-3" />
          <FrenchText text={"Back to admin"} /></a>
      )}
      <h1 className="font-display text-3xl"><FrenchText text={"Private Viewing Room"} /></h1>

      {magicFailed && (
        <p role="alert" className="mx-auto mt-4 max-w-sm text-sm text-destructive">
          <FrenchText text={"This invitation link is no longer valid. Enter your private access code below or request a new code by email."} /></p>
      )}

      {step === "code" && (
        <div className="mx-auto mt-4 max-w-sm">
          <p className="text-sm leading-relaxed text-muted-foreground">
            <FrenchText text={"Enter the private access code from your invitation email, or generate and receive a new one-time code below."} /></p>
          <form className="mt-7 space-y-4 text-left" onSubmit={submitInvitationCode}>
            <div className="space-y-2">
              <Label htmlFor="viewing-room-access"><FrenchText text={"Private access code"} /></Label>
              <Input
                id="viewing-room-access"
                type="text"
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder={frenchCopy("XXX-XXXX")}
                className="tracking-widest uppercase"
                value={code}
                onChange={event => { setCode(event.target.value); setError(""); }}
                required
                disabled={busy}
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-auto min-h-10 w-full cursor-pointer whitespace-normal py-2 text-center" disabled={busy || !code.trim()}>
              {busy ? frenchCopy("Opening…") : frenchCopy("Enter viewing room")}
            </Button>
          </form>
          <div className="mt-6 border-t border-border pt-6">
            <p className="mb-3 text-xs text-muted-foreground"><FrenchText text={"Need a fresh code?"} /></p>
            <Button type="button" variant="outline" className="h-auto min-h-10 w-full cursor-pointer whitespace-normal py-2.5 text-center" disabled={busy} onClick={() => switchStep("request")}>
              <Mail className="size-4 shrink-0" />
              <FrenchText text={"Generate & email me a new access code"} /></Button>
          </div>
        </div>
      )}

      {step === "request" && (
        <div className="mx-auto mt-4 max-w-sm">
          <p className="text-sm leading-relaxed text-muted-foreground">
            <FrenchText text={"Enter your invited email address and we will generate and send a fresh 6-digit access code."} /></p>
          <form className="mt-7 space-y-4 text-left" onSubmit={event => { event.preventDefault(); void sendEmailCode(email); }}>
            <div className="space-y-2">
              <Label htmlFor="viewing-room-email"><FrenchText text={"Invited email address"} /></Label>
              <Input
                id="viewing-room-email"
                type="email"
                autoComplete="email"
                placeholder={frenchCopy("name@example.com")}
                value={email}
                onChange={event => { setEmail(event.target.value); setError(""); }}
                required
                disabled={busy}
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-auto min-h-10 w-full cursor-pointer whitespace-normal py-2 text-center" disabled={busy || !email.trim()}>
              {busy ? frenchCopy("Sending code…") : frenchCopy("Send access code")}
            </Button>
          </form>
          <button type="button" disabled={busy} onClick={() => switchStep("code")} className="mt-5 cursor-pointer text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
            <FrenchText text={"I already have an access code"} /></button>
        </div>
      )}

      {step === "verify" && (
        <div className="mx-auto mt-4 max-w-sm">
          {notice && (
            <p role="status" className="border border-border bg-muted/40 px-4 py-3 text-sm leading-relaxed text-foreground">
              {notice}
            </p>
          )}
          <form className="mt-6 space-y-4 text-left" onSubmit={submitEmailCode}>
            <div className="space-y-2">
              <Label htmlFor="viewing-room-email-code"><FrenchText text={"6-digit access code"} /></Label>
              <Input
                id="viewing-room-email-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                className="text-center tracking-[0.45em]"
                value={otp}
                onChange={event => { setOtp(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
                required
                disabled={busy}
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-auto min-h-10 w-full cursor-pointer whitespace-normal py-2 text-center" disabled={busy || otp.length !== 6}>
              {busy ? frenchCopy("Opening…") : frenchCopy("Enter viewing room")}
            </Button>
          </form>
          <div className="mt-5 flex flex-col items-center gap-2.5 text-xs text-muted-foreground">
            <button type="button" disabled={busy} onClick={() => void sendEmailCode(email, true)} className="cursor-pointer underline underline-offset-4 hover:text-foreground">
              <FrenchText text={"Resend code"} /></button>
            <button type="button" disabled={busy} onClick={() => switchStep("code")} className="cursor-pointer underline underline-offset-4 hover:text-foreground">
              <FrenchText text={"Use a different email or invitation code"} /></button>
          </div>
        </div>
      )}
    </main>
  );
}