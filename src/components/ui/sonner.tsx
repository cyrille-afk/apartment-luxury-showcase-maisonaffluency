import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = "light";

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      // Top toasts must clear the fixed header on every viewport:
      // desktop uses the three-row --header-h (10.25rem); mobile (<=600px) uses
      // Sonner's separate mobileOffset with --mobile-nav-height (includes iOS safe-area).
      offset={{ top: "calc(var(--header-h, 10.25rem) + 12px)" }}
      mobileOffset={{ top: "calc(var(--mobile-nav-height, 6rem) + 12px)" }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
