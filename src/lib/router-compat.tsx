/**
 * Router-compat shim — bridges @/lib/router-compat v6 call sites to
 * @tanstack/react-router without hand-rewriting every component.
 * This is the same load-bearing pattern used in Klar's dev-copy migration.
 */
import {
  useNavigate as tsNavigate,
  useLocation as tsLocation,
  useParams as tsParams,
  useSearch as tsSearch,
  useRouter,
  useRouterState,
  Link as TSLink,
  Outlet as TSOutlet,
  RouterProvider,
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useState,
  forwardRef,
  type ComponentProps,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { isProductDetailPath, isTradeNavigation } from "@/lib/collectionScrollPolicy";
import { englishPublicPath, localizedPublicHref } from "./publicLocalizedRoutes";
import type { PublicLanguage } from "./publicLanguage";

// ---------- shared URL parsing ----------

/** react-router `To`: a path string or a partial path object. */
export type To = string | { pathname?: string; search?: string; hash?: string };

function toString(to: To): string {
  if (typeof to === "string") return to;
  const search = to.search ? (to.search.startsWith("?") ? to.search : `?${to.search}`) : "";
  const hash = to.hash ? (to.hash.startsWith("#") ? to.hash : `#${to.hash}`) : "";
  return `${to.pathname ?? ""}${search}${hash}`;
}

function parseTo(input: To): { pathname: string; search?: Record<string, string>; hash?: string } {
  const to = toString(input);
  const [beforeHash = "", hashStr] = (to ?? "").split("#");
  const [pathname, searchStr] = beforeHash.split("?");
  return {
    // react-router keeps the current path for search-only ("?a=1") and
    // hash-only ("#section") targets; TanStack's "." means current route.
    pathname: pathname || ".",
    search: searchStr ? Object.fromEntries(new URLSearchParams(searchStr)) : undefined,
    hash: hashStr || undefined,
  };
}

// ---------- useNavigate ----------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type NavigateOptions = { replace?: boolean; state?: any; preventScrollReset?: boolean; publicLanguage?: PublicLanguage };

type NavigateFn = {
  (to: To, options?: NavigateOptions): void;
  (delta: number): void;
};

export function useNavigate(): NavigateFn {
  const tsNav = tsNavigate();
  const router = useRouter();
  return useCallback((to: To | number, options?: NavigateOptions) => {
    if (typeof to === "number") {
      router.history.go(to);
      return;
    }
    const currentPath = router.state.location.pathname;
    const language = options?.publicLanguage ?? (currentPath === "/zh" || currentPath.startsWith("/zh/") ? "zh-CN" : "en");
    const { pathname, search, hash } = parseTo(localizedPublicHref(toString(to), language));
    tsNav({
      to: pathname,
      search: search as never,
      hash,
      state: options?.state as never,
      replace: options?.replace,
      resetScroll: options?.preventScrollReset || isProductDetailPath(pathname) || isTradeNavigation(pathname, router.state.location.pathname) ? false : undefined,
    });
  }, [tsNav, router]) as NavigateFn;
}

// ---------- useLocation ----------

// A destination URL can be published while the directory is still mounted.
// Keep its facets, viewport lock and global page effects on the source until
// the router commits the profile. Other routes retain their existing behavior.
function useDirectoryStableLocation() {
  return useRouterState({
    select: (state) =>
      state.resolvedLocation &&
      englishPublicPath(state.resolvedLocation.pathname) === "/designers" &&
      englishPublicPath(state.location.pathname) !== "/designers"
        ? state.resolvedLocation
        : state.location,
  });
}

export function useLocation() {
  const loc = useDirectoryStableLocation();
  return useMemo(
    () => ({
      pathname: loc.pathname,
      search: loc.searchStr ? `?${loc.searchStr.replace(/^\?+/, "")}` : "",
      hash: loc.hash ?? "",
      state: (loc.state ?? null) as unknown,
      key: loc.pathname + (loc.searchStr ?? ""),
    }),
    [loc.pathname, loc.searchStr, loc.hash, loc.state],
  );
}

// ---------- useParams ----------

const ParamsOverrideContext = createContext<Record<string, string> | null>(null);

export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  // shouldThrow: false lets test-only <Routes> (which supply params via context) render outside a route match.
  const params = (tsParams({ strict: false, shouldThrow: false } as never) ?? {}) as Record<string, string | undefined>;
  const override = useContext(ParamsOverrideContext);
  return (override ? { ...params, ...override } : params) as T;
}

// ---------- useNavigationType ----------

export type NavigationType = "POP" | "PUSH" | "REPLACE";

export function useNavigationType(): NavigationType {
  const router = useRouter();
  const loc = tsLocation();
  const [type, setType] = useState<NavigationType>("POP");
  const typeRef = useRef<NavigationType>("POP");
  useEffect(() => router.history.subscribe(({ action }) => {
    typeRef.current = action.type === "PUSH" ? "PUSH" : action.type === "REPLACE" ? "REPLACE" : "POP";
  }), [router]);
  useEffect(() => { setType(typeRef.current); }, [loc.pathname, loc.searchStr, loc.hash]);
  return type;
}


// ---------- useSearchParams (@/lib/router-compat compat) ----------

export function useSearchParams(): [URLSearchParams, (init: URLSearchParams | Record<string, string> | ((prev: URLSearchParams) => URLSearchParams), opts?: { replace?: boolean }) => void] {
  const loc = useDirectoryStableLocation();
  const nav = tsNavigate();
  const router = useRouter();
  const params = useMemo(() => new URLSearchParams(loc.searchStr ?? ""), [loc.searchStr]);
  const setParams = useCallback(
    (
      init: URLSearchParams | Record<string, string> | ((prev: URLSearchParams) => URLSearchParams),
      opts?: { replace?: boolean },
    ) => {
      // Functional updaters read the router's live location, not the render
      // snapshot — react-router passes call-time params, and chained updates
      // within one tick must see each other's writes.
      const live = router.state.location;
      const current = new URLSearchParams(live.searchStr ?? "");
      const next =
        typeof init === "function"
          ? init(current)
          : init instanceof URLSearchParams
            ? init
            : new URLSearchParams(init);
      const searchObj: Record<string, string> = {};
      next.forEach((v, k) => { searchObj[k] = v; });
      nav({ to: live.pathname, search: searchObj as never, replace: opts?.replace });
    },
    [nav, router],
  );
  return [params, setParams];
}

// ---------- Link ----------

type LinkProps = Omit<ComponentProps<typeof TSLink>, "to" | "state" | "replace" | "search" | "hash" | "children" | "className" | "style"> & {
  to: To;
  replace?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state?: any;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, replace, state, children, ...rest },
  ref,
) {
  const router = useRouter();
  const currentPath = tsLocation().pathname;
  const { pathname, search, hash } = parseTo(localizedPublicHref(toString(to), currentPath === "/zh" || currentPath.startsWith("/zh/") ? "zh-CN" : "en"));
  return (
    <TSLink
      ref={ref as never}
      to={pathname as never}
      search={search as never}
      hash={hash}
      replace={replace}
      state={state as never}
      resetScroll={isProductDetailPath(pathname) || isTradeNavigation(pathname, router.state.location.pathname) ? false : undefined}
      {...((rest ?? {}) as Record<string, unknown>)}
    >
      {children}
    </TSLink>
  );
});


// ---------- Navigate ----------

// One-shot redirect. A <Navigate> that remounts while its target route is
// still loading (Suspense/auth re-renders) would otherwise re-fire on every
// mount, cancel the pending navigation and loop until the tab freezes. The
// router-scoped guard suppresses remounts only during the active resolved
// visit. A new visit must be allowed to redirect to the same target at once.
const recentRedirects = new WeakMap<object, { visit: string; targets: Map<string, number> }>();
const REDIRECT_DEDUPE_MS = 4000;
export function shouldFireRedirect(router: object, visit: string, key: string, now = Date.now()): boolean {
  let bucket = recentRedirects.get(router);
  if (!bucket || bucket.visit !== visit) {
    bucket = { visit, targets: new Map() };
    recentRedirects.set(router, bucket);
  }
  const last = bucket.targets.get(key);
  if (last !== undefined && now - last < REDIRECT_DEDUPE_MS) return false;
  bucket.targets.set(key, now);
  return true;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Navigate({ to, replace, state }: { to: To; replace?: boolean; state?: any }) {
  const { pathname, search, hash } = parseTo(to);
  const nav = tsNavigate();
  const router = useRouter();
  const key = `${pathname}?${JSON.stringify(search ?? {})}#${hash ?? ""}`;
  useEffect(() => {
    // location switches to the target while the source can still remount.
    // resolvedLocation stays on the source until the navigation completes.
    const source = router.state.resolvedLocation ?? router.state.location;
    const visit = `${source.href}:${source.state.__TSR_key ?? source.state.key ?? ""}`;
    if (!shouldFireRedirect(router, visit, key)) return;
    const bucket = recentRedirects.get(router);
    const attempt = bucket?.targets.get(key);
    void nav({ to: pathname as never, search: search as never, hash, state: state as never, replace }).finally(() => {
      // Release this attempt when it settles, not after an arbitrary cooldown.
      // A cancelled older attempt must not release a newer pending redirect.
      if (bucket && recentRedirects.get(router) === bucket && bucket.targets.get(key) === attempt) {
        bucket.targets.delete(key);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

// ---------- Outlet ----------

export const Outlet = TSOutlet;

// ---------- NavLink ----------

type NavLinkRenderProps = { isActive: boolean; isPending: boolean };

export type NavLinkProps = Omit<LinkProps, "className" | "style" | "children"> & {
  end?: boolean;
  caseSensitive?: boolean;
  className?: string | ((p: NavLinkRenderProps) => string | undefined);
  style?: CSSProperties | ((p: NavLinkRenderProps) => CSSProperties | undefined);
  children?: ReactNode | ((p: NavLinkRenderProps) => ReactNode);
};

/** react-router NavLink semantics: active on exact match, or on descendants unless `end`. */
export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(function NavLink(
  { to, end, caseSensitive, className, style, children, ...rest },
  ref,
) {
  const { pathname } = useLocation();
  const targetRaw = parseTo(to).pathname;
  const target = targetRaw === "." ? pathname : targetRaw.replace(/\/+$/, "") || "/";
  const cur = caseSensitive ? pathname : pathname.toLowerCase();
  const tgt = caseSensitive ? target : target.toLowerCase();
  const isActive = cur === tgt || (!end && tgt !== "/" && cur.startsWith(`${tgt}/`));
  const p = { isActive, isPending: false };
  return (
    <Link
      ref={ref}
      to={to}
      aria-current={isActive ? "page" : undefined}
      className={typeof className === "function" ? className(p) : cn(className, isActive && "active")}
      style={typeof style === "function" ? style(p) : style}
      {...rest}
    >
      {typeof children === "function" ? children(p) : children}
    </Link>
  );
});

// ---------- Test-only routers (@/lib/router-compat compatible) ----------

/** Renders children inside a memory-history TanStack router, like react-router's MemoryRouter. */
export function MemoryRouter({ children, initialEntries = ["/"] }: { children?: ReactNode; initialEntries?: string[] }) {
  const childrenRef = useRef(children);
  childrenRef.current = children;
  const [router] = useState(() => {
    const rootRoute = createRootRoute({ component: () => <>{childrenRef.current}</> });
    const splat = createRoute({ getParentRoute: () => rootRoute, path: "$", component: () => null });
    return createRouter({ routeTree: rootRoute.addChildren([splat]), history: createMemoryHistory({ initialEntries }) });
  });
  // Test children must mount synchronously, as they did in react-router.
  // RouterProvider waits for asynchronous route matching before mounting them.
  return <RouterContextProvider router={router}>{children}</RouterContextProvider>;
}

function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const a = pattern.split("/").filter(Boolean);
  const b = pathname.split("/").filter(Boolean);
  if (a.length !== b.length && a[a.length - 1] !== "*") return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const seg = a[i] ?? "";
    const value = b[i];
    if (seg === "*") return params;
    if (value === undefined) return null;
    if (seg.startsWith(":")) params[seg.slice(1)] = decodeURIComponent(value);
    else if (seg !== value) return null;
  }
  return params;
}

export function Route(_props: { path?: string; element?: ReactNode; index?: boolean; children?: ReactNode }): null {
  return null;
}

/** Minimal react-router `<Routes>`: renders the first matching `<Route>` element. */
export function Routes({ children }: { children?: ReactNode }) {
  const { pathname } = useLocation();
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) continue;
    const props = (child as ReactElement<{ path?: string; element?: ReactNode }>).props;
    const params = matchPath(props.path ?? "*", pathname);
    if (params) return <ParamsOverrideContext.Provider value={params}>{props.element}</ParamsOverrideContext.Provider>;
  }
  return null;
}
