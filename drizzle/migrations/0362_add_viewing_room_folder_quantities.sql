ALTER TABLE public.client_board_items
  ADD COLUMN quantity integer NOT NULL DEFAULT 1;

UPDATE public.client_board_items i
SET quantity = 4
FROM public.trade_products t
WHERE t.id = i.product_id
  AND (
    lower(t.product_name) ~* '\bdining[ _-]*chairs?\b'
    OR (
      lower(coalesce(t.category, '')) ~* 'seating|dining'
      AND lower(coalesce(t.subcategory, '')) ~* '^(dining[ _-]*)?chairs?$'
    )
  );

ALTER TABLE public.client_board_items
  ADD CONSTRAINT client_board_items_quantity_valid CHECK (quantity BETWEEN 1 AND 99);

COMMENT ON COLUMN public.client_board_items.quantity IS 'Saved folder quantity projected into private viewing-room cards, exact room staging and proposal schedules.';