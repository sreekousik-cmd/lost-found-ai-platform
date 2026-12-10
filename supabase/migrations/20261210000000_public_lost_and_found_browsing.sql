ALTER TABLE public.lost_items
  ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.current_user_owns_found_item(target_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.found_items AS f
    WHERE f.id = target_item_id
      AND f.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_owns_lost_item(target_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.lost_items AS l
    WHERE l.id = target_item_id
      AND l.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.can_claim_found_item(target_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.found_items AS f
    WHERE f.id = target_item_id
      AND f.published
      AND f.status = 'available'
      AND f.user_id <> (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.current_user_owns_found_item(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_owns_lost_item(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_claim_found_item(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_owns_found_item(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_owns_lost_item(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_claim_found_item(uuid) TO authenticated;

DROP POLICY IF EXISTS found_items_public_read_published ON public.found_items;
CREATE POLICY found_items_public_read_published
  ON public.found_items FOR SELECT TO anon, authenticated
  USING (published = true AND status IN ('available', 'claim_pending'));

DROP POLICY IF EXISTS lost_items_public_read_published ON public.lost_items;
CREATE POLICY lost_items_public_read_published
  ON public.lost_items FOR SELECT TO anon, authenticated
  USING (published = true AND status = 'open');

DROP POLICY IF EXISTS item_images_public_read_published ON public.item_images;
CREATE POLICY item_images_public_read_published
  ON public.item_images FOR SELECT TO anon, authenticated
  USING (
    (found_item_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.found_items AS f
      WHERE f.id = item_images.found_item_id
        AND f.published = true
        AND f.status IN ('available', 'claim_pending')
    ))
    OR
    (lost_item_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.lost_items AS l
      WHERE l.id = item_images.lost_item_id
        AND l.published = true
        AND l.status = 'open'
    ))
  );

DROP POLICY IF EXISTS item_images_owner_insert ON public.item_images;
CREATE POLICY item_images_owner_insert
  ON public.item_images FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      (lost_item_id IS NOT NULL AND public.current_user_owns_lost_item(lost_item_id))
      OR
      (found_item_id IS NOT NULL AND public.current_user_owns_found_item(found_item_id))
    )
  );

DROP POLICY IF EXISTS claims_owner_insert ON public.ownership_claims;
CREATE POLICY claims_owner_insert
  ON public.ownership_claims FOR INSERT TO authenticated
  WITH CHECK (
    claimant_id = (SELECT auth.uid())
    AND public.can_claim_found_item(found_item_id)
  );

DROP POLICY IF EXISTS claims_participant_read ON public.ownership_claims;
CREATE POLICY claims_participant_read
  ON public.ownership_claims FOR SELECT TO authenticated
  USING (
    claimant_id = (SELECT auth.uid())
    OR public.current_user_owns_found_item(found_item_id)
  );

REVOKE SELECT ON TABLE public.found_items, public.lost_items, public.item_images FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, name, category, description, color, brand, found_area, found_at, status, published, created_at, updated_at)
  ON public.found_items TO anon, authenticated;
GRANT SELECT (id, name, category, description, color, brand, last_seen_area, lost_at, status, published, created_at, updated_at)
  ON public.lost_items TO anon, authenticated;
GRANT SELECT (id, lost_item_id, found_item_id, public_url, created_at)
  ON public.item_images TO anon, authenticated;

CREATE OR REPLACE VIEW public.public_found_items WITH (security_invoker = true) AS
  SELECT f.id, f.name, f.category, f.description, f.color, f.brand,
         f.found_area, f.found_at, f.status, f.created_at,
         (SELECT i.public_url
          FROM public.item_images AS i
          WHERE i.found_item_id = f.id
          ORDER BY i.created_at
          LIMIT 1) AS image_url
  FROM public.found_items AS f
  WHERE f.published = true
    AND f.status IN ('available', 'claim_pending');

CREATE OR REPLACE VIEW public.public_lost_items WITH (security_invoker = true) AS
  SELECT l.id, l.name, l.category, l.description, l.color, l.brand,
         l.last_seen_area, l.lost_at, l.status, l.created_at,
         CASE WHEN EXISTS (
           SELECT 1 FROM public.item_images AS i WHERE i.lost_item_id = l.id
         ) THEN '/api/public/lost-items/' || l.id::text || '/image' ELSE NULL END AS image_url
  FROM public.lost_items AS l
  WHERE l.published = true AND l.status = 'open';

CREATE OR REPLACE VIEW public.my_found_items WITH (security_barrier = true) AS
  SELECT id, name, category, status, created_at
  FROM public.found_items
  WHERE user_id = (SELECT auth.uid());

CREATE OR REPLACE VIEW public.my_lost_items WITH (security_barrier = true) AS
  SELECT id, name, category, status, created_at
  FROM public.lost_items
  WHERE user_id = (SELECT auth.uid());

REVOKE ALL ON public.public_found_items, public.public_lost_items, public.my_found_items, public.my_lost_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_found_items, public.public_lost_items TO anon, authenticated;
GRANT SELECT ON public.my_found_items, public.my_lost_items TO authenticated;
