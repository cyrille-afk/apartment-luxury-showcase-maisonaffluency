import { useState, useEffect } from "react";
import { useNavigate } from "@/lib/router-compat";
import { X, FileDown, UserPlus, Eye, EyeOff, Loader2, CircleCheck, CircleAlert } from "lucide-react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { ensureStorageHeadroom } from "@/lib/storageReclaim";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { signInErrorMessage } from "@/lib/signInFeedback";
import { GoogleAccessNotice } from "@/components/GoogleAccessNotice";
import { FrenchText } from "@/components/FrenchText";

/**
 * Consumer mailboxes that must never be fast-tracked into trade access.
 * Applications from these domains always route through manual vetting.
 */
const PERSONAL_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

interface AuthGateDialogProps {
  open: boolean;
  onClose: () => void;
  /** What the user was trying to do — shown as context */
  action?: string;
  /** Which form to show initially when opened */
  initialMode?: "prompt" | "signup" | "login";
}

/**
 * Modal that prompts unauthenticated users to create an account or sign in
  * before accessing gated features (e.g. tear sheet downloads).
 */
function describeSignUpError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("pwned") || m.includes("leaked") || m.includes("known to be weak") || m.includes("compromised")) {
    return "This password has appeared in a known data leak, so it can't be used. Please choose a different, unique password.";
  }
  if (m.includes("weak") || m.includes("password should") || m.includes("characters")) {
    return `Password too weak: ${message} Use at least 8 characters mixing letters, numbers and a symbol.`;
  }
  if (m.includes("already registered") || m.includes("already exists")) {
    return "An account with this email already exists. Please log in instead.";
  }
  return message;
}

/** Google’s own wording (“Access blocked”, “org_internal”, raw OAuth codes) is
 *  never quoted back to members — one plain sentence covers every case. */
const GOOGLE_SIGN_IN_ERROR =
  "Google sign-in didn’t complete. Try again, or continue with your email and password.";

/** Auth rejects are reported as what the member can act on, never as the raw
 *  backend message. */
/** Hairline rule with a centred label — separates the primary credential
 *  path from the secondary Google path so the order reads clearly. */
function Divider({ label = "or" }: { label?: string }) {
  return (
    <div className="relative flex items-center gap-4 py-1">
      <div className="flex-1 border-t border-border" />
      <span className="font-body text-[10px] text-muted-foreground/70 tracking-[0.18em]">{label}</span>
      <div className="flex-1 border-t border-border" />
    </div>
  );
}

export default function AuthGateDialog({ open, onClose, action = "download this document", initialMode = "prompt" }: AuthGateDialogProps) {
  const navigate = useNavigate();
  const { isPwaBooting } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<"prompt" | "signup" | "login" | "success">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginSucceeded, setLoginSucceeded] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isDesigner, setIsDesigner] = useState(false);
  const [newsletter, setNewsletter] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => { if (open) { setMode(initialMode); setFormError(null); setGoogleError(false); setLoginSucceeded(false); setShowPassword(false); } }, [open, initialMode]);

  if (!open || isPwaBooting) return null;

  const handleGoogleSignIn = async () => {
    if (loading || googleLoading || loginSucceeded) return;
    setGoogleLoading(true);
    setGoogleError(false);
    try {
      ensureStorageHeadroom();
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.redirected) return; // browser is navigating to Google
      if (result.error) {
        setGoogleError(true);
        toast({ title: "Google sign-in", description: GOOGLE_SIGN_IN_ERROR, variant: "destructive" });
        return;
      }
      // Popup flow: tokens are set, so close the dialog and refresh the page
      // so the signed-in state (and any gated content) is applied.
      onClose();
      window.location.reload();

    } catch {
      setGoogleError(true);
      toast({ title: "Google sign-in", description: GOOGLE_SIGN_IN_ERROR, variant: "destructive" });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setFormError(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setFormError("Please enter a valid email address. Your account has not been created.");
      return;
    }
    if (password.length < 8 || !/[a-z]/i.test(password) || !/[0-9]/.test(password) || !/[^a-z0-9]/i.test(password)) {
      setFormError("Your account has not been created. Use at least 8 characters with letters, numbers and a symbol.");
      return;
    }
    setLoading(true);
    try {
    const domain = normalizedEmail.split("@")[1] || "";
    const isPersonalDomain = PERSONAL_EMAIL_DOMAINS.has(domain);
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          registration_origin: "public_account",
          first_name: firstName,
          last_name: lastName,
          is_designer: isDesigner,
          newsletter,
          // Trade gating: every new account starts unverified. Personal
          // mailboxes are never eligible for fast-track approval so
          // competitors can't self-serve into the Felix workspace — a human
          // still vets every trade upgrade server-side.
          account_status: "pending_verification",
          email_domain: domain,
          email_domain_type: isPersonalDomain ? "personal" : "corporate",
          auto_approval_eligible: !isPersonalDomain && isDesigner,
        },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) {
      setFormError(describeSignUpError(error.message));
      return;
    }
    if (!signUpData?.user?.id) {
      setFormError("We couldn't confirm your account was created. Please try again.");
      return;
    }
    // Confirmation delivery belongs to Cloud Auth. Do not call a protected
    // welcome-email endpoint before confirmation or imply Trade was submitted.
    setEmail(normalizedEmail);
    setPassword("");
    setMode("success");
    } catch {
      setFormError("We couldn't confirm your signup because the connection was interrupted. Please try again with the same email.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || googleLoading || loginSucceeded) return;
    setFormError(null);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data?.session) {
        setFormError(signInErrorMessage(error));
        return;
      }
      setLoginSucceeded(true);
      window.setTimeout(() => { onClose(); window.location.reload(); }, 700);
    } catch {
      setFormError("We can’t reach your account right now. Please try again shortly.");
    } finally {
      setLoading(false);
    }
  };

  const googleButton = (
    <>
    <Button
      variant="outline"
      type="button"
      onClick={handleGoogleSignIn}
      disabled={loading || googleLoading || loginSucceeded}
      className="w-full py-2.5 border border-border rounded-full font-body text-sm text-foreground hover:bg-muted transition-colors disabled:opacity-50 flex items-center justify-center gap-3"
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
      </svg>
      {googleLoading ? <FrenchText text={"Connecting..."} /> : <FrenchText text={"Continue with Google"} />}
    </Button>
    {googleError && <p role="alert" className="mt-3 font-body text-sm text-destructive">{GOOGLE_SIGN_IN_ERROR}</p>}
    </>
  );

  const divider = <Divider />;

  const content = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4" onClick={() => { if (!loading) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Account registration" className={`bg-background border border-border rounded-lg p-6 w-full shadow-xl relative ${mode === "signup" ? "max-w-lg" : mode === "login" ? "max-w-md" : "max-w-sm"}`} onClick={(e) => e.stopPropagation()}>
        <button aria-label="Close" disabled={loading} onClick={onClose} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground">
          <X size={16} />
        </button>

        {mode === "prompt" && (
          <>
            <div className="text-center mb-5">
              <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <FileDown size={20} className="text-[hsl(var(--pdf-red))]" />
              </div>
              <h2 className="font-display text-lg text-foreground"><FrenchText text={"Create an Account"} /></h2>
              <p className="font-body text-xs text-muted-foreground mt-1.5 leading-relaxed">
                <FrenchText text={"\n                Sign in or create a customer account to "} />{action}<FrenchText text={". Trade access requires a separate application.\n              "} /></p>
            </div>

            {googleButton}
            {divider}

            <div className="space-y-2">
              <button
                onClick={() => setMode("signup")}
                className="w-full py-2.5 bg-foreground text-background font-body text-xs uppercase tracking-[0.15em] rounded-full hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              >
                <UserPlus size={14} />
                <FrenchText text={"\n                Create Account with Email\n              "} /></button>
              <button
                onClick={() => setMode("login")}
                className="w-full py-2.5 font-body text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <FrenchText text={"\n                Already have an account? "} /><span className="underline underline-offset-2"><FrenchText text={"Sign in"} /></span>
              </button>
            </div>

            <p className="font-body text-[10px] text-muted-foreground/60 text-center mt-4 leading-relaxed">
              <FrenchText text={"\n              Are you an architect or interior designer?"} />{" "}
              {/* Full professional vetting form — deliberately distinct from
                  the quick consumer account above. */}
              <button
                onClick={() => { onClose(); navigate("/trade-program?intent=trade_vetting&source=spec_sheet_gate"); }}
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                <FrenchText text={"\n                Apply for trade access\n              "} /></button>
            </p>
          </>
        )}

        {mode === "signup" && (
          <>
            <h2 className="font-display text-xl text-foreground"><FrenchText text={"Sign up"} /></h2>
            <p className="font-body text-xs text-muted-foreground mt-1 mb-5">
              <FrenchText text={"\n              Already have an account?"} />{" "}
              <button onClick={() => setMode("login")} className="underline underline-offset-2 hover:text-foreground transition-colors"><FrenchText text={"Log in"} /></button>
            </p>

            {googleButton}
            {divider}

            <form noValidate onSubmit={handleSignUp} className="space-y-4">
              {/* Architect / Designer question */}
              <div className="flex items-center justify-between">
                <span className="font-body text-sm text-foreground"><FrenchText text={"Are you an architect or an interior designer?"} /></span>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="isDesigner"
                      checked={isDesigner}
                      onChange={() => setIsDesigner(true)}
                      className="w-4 h-4 accent-foreground"
                    />
                    <span className="font-body text-sm"><FrenchText text={"Yes"} /></span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="isDesigner"
                      checked={!isDesigner}
                      onChange={() => setIsDesigner(false)}
                      className="w-4 h-4 accent-foreground"
                    />
                    <span className="font-body text-sm"><FrenchText text={"No"} /></span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <input type="text" placeholder="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)}
                  className="w-full pb-2 border-b border-border bg-transparent font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors placeholder:text-muted-foreground text-[16px]" />
                <input type="text" placeholder="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)}
                  className="w-full pb-2 border-b border-border bg-transparent font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors placeholder:text-muted-foreground text-[16px]" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <input type="email" placeholder="Email address *" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
                  className="w-full pb-2 border-b border-border bg-transparent font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors placeholder:text-muted-foreground text-[16px]" />
                <input type="password" placeholder="Create password *" value={password} onChange={(e) => { setPassword(e.target.value); setFormError(null); }} required minLength={8} autoComplete="new-password"
                  className="w-full pb-2 border-b border-border bg-transparent font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors placeholder:text-muted-foreground text-[16px]" />
              </div>
              <p className="font-body text-xs text-muted-foreground">
                <FrenchText text={"\n                Password: at least 8 characters, mixing letters, numbers and a symbol. Common or previously leaked passwords are rejected.\n              "} /></p>
              {formError && (
                <p role="alert" className="font-body text-sm text-destructive border border-destructive/40 bg-destructive/5 px-3 py-2">
                  {formError}
                </p>
              )}

              {/* Newsletter checkbox */}
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsletter}
                  onChange={(e) => setNewsletter(e.target.checked)}
                  className="w-4 h-4 accent-foreground rounded"
                />
                <span className="font-body text-sm text-foreground"><FrenchText text={"Subscribe me to the newsletter"} /></span>
              </label>

              <Button type="submit" disabled={loading}
                className="w-full py-3 bg-foreground text-background font-body text-xs uppercase tracking-[0.15em] hover:opacity-90 transition-opacity disabled:opacity-50">
                {loading ? <FrenchText text={"Creating..."} /> : <FrenchText text={"Register"} />}
              </Button>
            </form>

            {isDesigner && (
              <p className="font-body text-[10px] text-muted-foreground/70 text-center mt-3 leading-relaxed">
                <FrenchText text={"\n                As a design professional, you may also"} />{" "}
                <button onClick={() => navigate("/trade-program")} className="underline underline-offset-2 hover:text-foreground transition-colors">
                  <FrenchText text={"\n                  apply for trade access\n                "} /></button>{" "}
                <FrenchText text={"\n                for exclusive pricing.\n              "} /></p>
            )}
          </>
        )}

        {mode === "success" && (
          <div role="status" className="space-y-4">
            <h2 className="font-display text-xl text-foreground"><FrenchText text={"Check your email"} /></h2>
            <p className="font-body text-sm text-muted-foreground break-words">
              <FrenchText text={"\n              Your signup was accepted for "} />{email}. Check your inbox and spam folder for the confirmation link before signing in.
              If you already registered, sign in or reset your password instead.
            </p>
            {isDesigner && <p className="font-body text-sm text-muted-foreground"><FrenchText text={"Your Trade application has not been submitted yet. Complete the application to send it for review."} /></p>}
            {isDesigner && <Button className="w-full" onClick={() => {
              const qs = new URLSearchParams({ email, name: [firstName, lastName].filter(Boolean).join(" "), intent: "apply", source: "public_signup" });
              onClose();
              navigate(`/trade-program?${qs.toString()}`);
            }}><FrenchText text={"Complete Trade application"} /></Button>}
            <Button variant="outline" className="w-full" onClick={() => setMode("login")}><FrenchText text={"Go to sign in"} /></Button>
          </div>
        )}

        {mode === "login" && (
          <>
            <h2 className="font-display text-lg text-foreground"><FrenchText text={"Sign In"} /></h2>
            <p className="font-body text-xs text-muted-foreground mt-1 mb-5">
              <FrenchText text={"\n              Sign in to your Maison Affluency account. Saving favorites and folders does not require Trade approval.\n            "} /></p>

            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block">
                <span className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Email</span>
                <input type="email" placeholder="you@studio.com" value={email} onChange={(e) => { setEmail(e.target.value); setFormError(null); }} disabled={loading || googleLoading || loginSucceeded} required autoComplete="email"
                  className="mt-1.5 w-full rounded-md border border-border bg-background px-4 py-3 font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors placeholder:text-muted-foreground/60 text-[16px]" />
              </label>
              <div>
                <label htmlFor="modal-signin-password" className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground"><FrenchText text={"Password"} /></label>
                <div className="relative mt-1.5">
                  <input id="modal-signin-password" type={showPassword ? "text" : "password"} placeholder="Your password" value={password} onChange={(e) => { setPassword(e.target.value); setFormError(null); }} disabled={loading || googleLoading || loginSucceeded} required autoComplete="current-password"
                    className="w-full rounded-md border border-border bg-background pl-4 pr-12 py-3 font-body text-sm text-foreground outline-hidden focus:border-foreground transition-colors placeholder:text-muted-foreground/60 text-[16px]" />
                  <Button type="button" variant="ghost" size="icon" tabIndex={-1} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} disabled={loading || googleLoading || loginSucceeded} onClick={() => setShowPassword((value) => !value)} className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </Button>
                </div>
              </div>
              <Button type="submit" disabled={loading || googleLoading || loginSucceeded}
                className="w-full py-3 bg-foreground text-background font-body text-xs uppercase tracking-[0.15em] rounded-full hover:opacity-90 transition-opacity disabled:opacity-50">
                {loading ? <FrenchText text={"Signing in..."} /> : loginSucceeded ? <FrenchText text={"Signed in"} /> : <FrenchText text={"Sign In"} />}
              </Button>
              <div aria-live="polite" className="min-h-16 font-body text-sm">
                {loading && <p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 size={16} className="animate-spin motion-reduce:animate-none" /><FrenchText text={"Signing you in…"} /></p>}
                {loginSucceeded && <p role="status" className="flex items-center gap-2 text-foreground"><CircleCheck size={16} /><FrenchText text={"Welcome back"} /></p>}
                {formError && <div role="alert" className="flex items-start gap-2 border border-destructive/40 bg-destructive/5 px-3 py-2 text-destructive"><CircleAlert size={16} className="mt-0.5 shrink-0" /><p>{formError} <FrenchText text={" If you usually use Google, choose Continue with Google; your Google password is not your Maison Affluency password."} /></p></div>}
              </div>
            </form>

            <div className="py-5">
              <Divider />
            </div>

            {googleButton}
            <GoogleAccessNotice showApplyLink={false} />
            <Button variant="link" className="mt-3 w-full" disabled={loading || googleLoading || loginSucceeded} onClick={() => { setMode("signup"); setFormError(null); }}><FrenchText text={"Create a customer account"} /></Button>
          </>
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
