import { useEffect, useState, lazy, Suspense } from "react";
import { Link, useNavigate } from "@/lib/router-compat";
import { ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import type { PaymentMethod } from "@/components/product/SelectionDrawer";

// The mini-cart sheet is only reachable after a click, so it stays out of the
// initial bundle (it pulls the whole checkout/payment UI with it).
const SelectionDrawer = lazy(() => import("@/components/product/SelectionDrawer"));
import {
  useCart,
  cartItemCount,
  cartSubtotalCents,
  setQuantity,
  removeFromCart,
  formatMoney,
  rehydrateCart,
} from "@/lib/cart";


/**
 * Global header cart entry point.
 *
 * Icon is always visible; the count badge only renders when the cart holds
 * something. Routing mirrors the product-page controller: a single line opens
 * the mini-cart drawer, 2+ lines go straight to the full-page /cart layout.
 */
export default function CartNavButton({
  className,
  iconClassName,
  label,
}: {
  className?: string;
  iconClassName?: string;
  label?: string;
}) {
  const navigate = useNavigate();
  const { language, t } = usePublicLanguage();
  const items = useCart();
  const count = cartItemCount(items);
  const [open, setOpen] = useState(false);
  // Keeps the drawer chunk mounted once it has been opened, so its open/close
  // transitions behave exactly as before.
  const [drawerMounted, setDrawerMounted] = useState(false);
  useEffect(() => {
    if (open) setDrawerMounted(true);
  }, [open]);
  // The basket lives in persistent storage; re-sync on every mount so closing
  // a checkout overlay or navigating back never surfaces an empty cart.
  useEffect(() => {
    rehydrateCart();
  }, []);

  const handleClick = () => {
    if (items.length === 0) {
      navigate("/cart");
      return;
    }
    // Always show the full selection in the drawer — every line, with its own
    // stepper. The full-page cart stays available via "View Full Cart".
    setOpen(true);
  };

  const handleQuantity = (key: string, q: number) => {
    setQuantity(key, q);
  };


  const handleCheckout = (method: PaymentMethod) => {
    if (method === "wire") {
      try {
        sessionStorage.setItem("ma_checkout_wire", "1");
      } catch {
        /* private mode — falls back to the online flow */
      }
    }
    setOpen(false);
    // Always hand the current cart to /checkout explicitly: without router
    // state the page would fall back to a stale "ma_checkout_line" entry left
    // behind by an earlier direct Place Order and charge the wrong product.
    navigate("/checkout", {
      state: {
        lines: items.map((i) => ({
          title: i.title,
          designer: i.designerName,
          finishLabel: i.finishLabel,
          imageUrl: i.imageUrl,
          unitCents: i.unitPriceCents,
          currency: i.currency,
          leadTime: i.leadTime,
          productPath:
            i.designerSlug && i.productSlug
              ? `/designers/${i.designerSlug}/${i.productSlug}`
              : null,
          quantity: i.quantity,
          pickId: i.pickId ?? null,
          pairing: i.pairing ?? null,
        })),
      },
    });
  };

  return (
    <>
      <Button asChild variant="ghost"
        className={cn("relative flex min-h-[40px] min-w-[40px] items-center justify-center gap-2 rounded-none p-1 font-body text-xs transition-colors hover:bg-transparent hover:text-foreground", className)}
      >
        <Link to="/cart" aria-label={language === "zh-CN" ? (count > 0 ? `您的选品，共 ${count} 件` : "您的选品") : (label ?? (count > 0 ? `Your selection, ${count} item${count > 1 ? "s" : ""}` : "Your selection"))} onClick={(event) => {
          if (items.length > 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
            event.preventDefault();
            handleClick();
          }
        }}>
        {label && <span className="header-utility-label">{label}</span>}
        <ShoppingBag className={cn("w-[16px] h-[16px] text-muted-foreground", iconClassName)} strokeWidth={1.25} />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[9px] leading-none px-1">
            {count}
          </span>
        )}
        </Link>
      </Button>

      {drawerMounted && (
        <Suspense fallback={null}>
          <SelectionDrawer
            isOpen={open && items.length > 0}
            onClose={() => setOpen(false)}
            lines={items.map((i) => ({
              key: i.key,
              brand: i.designerName,
              title: i.title,
              configuration: i.finishLabel,
              leadTime: i.leadTime,
              imageUrl: i.imageUrl,
              quantity: i.quantity,
              priceLabel:
                i.unitPriceCents > 0
                  ? formatMoney(i.unitPriceCents * i.quantity, i.currency)
                  : t("Price upon Request"),
            }))}
            subtotalLabel={
              items.some((i) => i.unitPriceCents > 0)
                ? formatMoney(cartSubtotalCents(items), items[0]?.currency)
                : null
            }
            onLineQuantityChange={handleQuantity}
            onRemoveLine={(key) => removeFromCart(key)}
            onViewCart={() => {
              setOpen(false);
              navigate("/cart");
            }}
            onCheckout={handleCheckout}
          />
        </Suspense>
      )}


    </>
  );
}
