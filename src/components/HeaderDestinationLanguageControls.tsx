import PublicLanguageSwitcher from "@/components/PublicLanguageSwitcher";
import ShippingDestinationSwitcher from "@/components/ShippingDestinationSwitcher";

/** Shipping/currency and language are independent visitor preferences. */
export default function HeaderDestinationLanguageControls() {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <ShippingDestinationSwitcher compact showIso hoverPreview flagClassName="text-base lg:text-lg" />
      <span className="h-3 w-px shrink-0 bg-current opacity-35 max-[1149px]:hidden" aria-hidden="true" />
      <PublicLanguageSwitcher compactDesktop />
    </div>
  );
}
