BEGIN;

DROP POLICY IF EXISTS found_items_public_read_published ON public.found_items;
CREATE POLICY found_items_public_read_published
  ON public.found_items FOR SELECT TO anon, authenticated
  USING (published = true);

DROP POLICY IF EXISTS lost_items_public_read_published ON public.lost_items;
CREATE POLICY lost_items_public_read_published
  ON public.lost_items FOR SELECT TO anon, authenticated
  USING (published = true);

DROP POLICY IF EXISTS item_images_public_read_published ON public.item_images;
CREATE POLICY item_images_public_read_published
  ON public.item_images FOR SELECT TO anon, authenticated
  USING (
    (found_item_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.found_items AS f
      WHERE f.id = item_images.found_item_id AND f.published = true
    ))
    OR
    (lost_item_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.lost_items AS l
      WHERE l.id = item_images.lost_item_id AND l.published = true
    ))
  );

CREATE OR REPLACE VIEW public.public_found_items WITH (security_invoker = true) AS
  SELECT f.id, f.name, f.category, f.description, f.color, f.brand,
         f.found_area, f.found_at, f.status, f.created_at,
         (SELECT i.public_url
          FROM public.item_images AS i
          WHERE i.found_item_id = f.id
          ORDER BY i.created_at
          LIMIT 1) AS image_url
  FROM public.found_items AS f
  WHERE f.published = true;

CREATE OR REPLACE VIEW public.public_lost_items WITH (security_invoker = true) AS
  SELECT l.id, l.name, l.category, l.description, l.color, l.brand,
         l.last_seen_area, l.lost_at, l.status, l.created_at,
         CASE WHEN EXISTS (
           SELECT 1 FROM public.item_images AS i WHERE i.lost_item_id = l.id
         ) THEN '/api/public/lost-items/' || l.id::text || '/image' ELSE NULL END AS image_url
  FROM public.lost_items AS l
  WHERE l.published = true;

COMMIT;
