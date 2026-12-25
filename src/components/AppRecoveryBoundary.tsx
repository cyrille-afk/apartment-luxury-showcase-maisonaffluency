import SEOHead from "@/components/seo/SEOHead";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { failed: boolean };

/** Waits between automatic retries; the last value repeats for as long as the page stays open. */
export const RECOVERY_RETRY_DELAYS_MS = [1500, 4000, 10000, 20000, 30000] as const;
/** A page that stays up this long after a retry counts as recovered. */
const HEALTHY_AFTER_MS = 10000;

const isEdgeFailure = (reason: unknown) => {
  const error = reason as { name?: string; message?: string; context?: { status?: number } } | null;
  const message = String(error?.message ?? reason ?? "");
  return /Functions(Http|Fetch|Relay)Error/.test(error?.name ?? "") ||
    /Edge function returned (?:401|5\d\d)|IDLE_TIMEOUT|Failed to send a request to the Edge Function|edge function.*(?:timed? out|timeout)/i.test(message) ||
    error?.context?.status === 401 || error?.context?.status === 504;
};

/**
 * Keeps a failed React tree recoverable without interrupting healthy pages for background failures.
 * While recovering it shows only the text-free loading skeleton (marked noindex) and retries by itself.
 */
export default class AppRecoveryBoundary extends Component<Props, State> {
  override state: State = { failed: false };
  private pendingCheck: number | null = null;
  private retryTimer: number | null = null;
  private healthyTimer: number | null = null;
  private attempt = 0;

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[app] unable to render page:", error, info.componentStack);
    // Scheduled here, not in componentDidUpdate: a retry that fails again commits failed → failed.
    this.scheduleRetry();
  }

  override componentDidMount() {
    window.addEventListener("unhandledrejection", this.onUnhandledRejection);
    window.addEventListener("online", this.retryNow);
  }

  override componentWillUnmount() {
    window.removeEventListener("unhandledrejection", this.onUnhandledRejection);
    window.removeEventListener("online", this.retryNow);
    this.clear("pendingCheck");
    this.clear("retryTimer");
    this.clear("healthyTimer");
  }

  private clear(timer: "pendingCheck" | "retryTimer" | "healthyTimer") {
    const id = this[timer];
    if (id !== null) window.clearTimeout(id);
    this[timer] = null;
  }

  private scheduleRetry() {
    this.clear("retryTimer");
    this.clear("healthyTimer");
    const last = RECOVERY_RETRY_DELAYS_MS.length - 1;
    const delay = RECOVERY_RETRY_DELAYS_MS[Math.min(this.attempt, last)] ?? 30000;
    this.attempt += 1;
    this.retryTimer = window.setTimeout(this.retryNow, delay);
  }

  private retryNow = () => {
    this.clear("retryTimer");
    if (!this.state.failed) return;
    this.setState({ failed: false });
    this.healthyTimer = window.setTimeout(() => {
      this.healthyTimer = null;
      this.attempt = 0;
    }, HEALTHY_AFTER_MS);
  };

  private onUnhandledRejection = (event: PromiseRejectionEvent) => {
    // clientBoot's handler already swallowed this rejection (defaultPrevented):
    // it is a handled background failure, not a crash — never blank the page for it.
    if (event.defaultPrevented) return;
    if (!isEdgeFailure(event.reason) || this.state.failed) return;
    // A background request must not replace a healthy page. Wait for React to
    // settle, then recover only when nothing has rendered inside the app root.
    this.clear("pendingCheck");
    this.pendingCheck = window.setTimeout(() => {
      this.pendingCheck = null;
      const root = document.getElementById("root");
      if (root && root.childElementCount === 0) {
        this.setState({ failed: true });
        this.scheduleRetry();
      }
    }, 1500);
  };

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <>
        <SEOHead failed />
        <PageLoadingSkeleton />
      </>
    );
  }
}
