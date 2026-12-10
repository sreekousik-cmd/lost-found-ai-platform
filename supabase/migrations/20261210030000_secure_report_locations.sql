BEGIN;

CREATE TABLE IF NOT EXISTS public.report_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id uuid REFERENCES public.lost_items(id) ON DELETE CASCADE,
  found_item_id uuid REFERENCES public.found_items(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy_m double precision CHECK (accuracy_m IS NULL OR accuracy_m BETWEEN 0 AND 100000),
  address text CHECK (address IS NULL OR length(address) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_locations_one_report CHECK (
    (lost_item_id IS NOT NULL)::integer + (found_item_id IS NOT NULL)::integer = 1
  ),
  CONSTRAINT report_locations_one_lost_location UNIQUE (lost_item_id),
  CONSTRAINT report_locations_one_found_location UNIQUE (found_item_id)
);

CREATE INDEX IF NOT EXISTS report_locations_owner_idx ON public.report_locations(owner_id);
CREATE INDEX IF NOT EXISTS report_locations_coords_idx ON public.report_locations(latitude, longitude);
ALTER TABLE public.report_locations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_locations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.report_locations TO authenticated;

DROP POLICY IF EXISTS report_locations_owner_select ON public.report_locations;
CREATE POLICY report_locations_owner_select ON public.report_locations
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS report_locations_owner_insert ON public.report_locations;
CREATE POLICY report_locations_owner_insert ON public.report_locations
  FOR INSERT TO authenticated WITH CHECK (
    owner_id = (SELECT auth.uid()) AND (
      (lost_item_id IS NOT NULL AND public.current_user_owns_lost_item(lost_item_id)) OR
      (found_item_id IS NOT NULL AND public.current_user_owns_found_item(found_item_id))
    )
  );
DROP POLICY IF EXISTS report_locations_owner_update ON public.report_locations;
DROP POLICY IF EXISTS report_locations_owner_delete ON public.report_locations;
CREATE POLICY report_locations_owner_delete ON public.report_locations
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.find_nearby_reports(
  center_lat double precision,
  center_lng double precision,
  radius_km integer DEFAULT 10
)
RETURNS TABLE (
  id uuid,
  kind text,
  name text,
  category text,
  approximate_area text,
  approximate_lat double precision,
  approximate_lng double precision,
  distance_km integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH reports AS (
    SELECT v.id, 'lost'::text AS kind, v.name, v.category,
           v.last_seen_area AS approximate_area, r.latitude, r.longitude
    FROM public.public_lost_items v
    JOIN public.report_locations r ON r.lost_item_id = v.id
    UNION ALL
    SELECT v.id, 'found'::text AS kind, v.name, v.category,
           v.found_area AS approximate_area, r.latitude, r.longitude
    FROM public.public_found_items v
    JOIN public.report_locations r ON r.found_item_id = v.id
  ), measured AS (
    SELECT r.*,
      6371.0 * 2 * asin(sqrt(
        power(sin(radians(r.latitude - center_lat) / 2), 2) +
        cos(radians(center_lat)) * cos(radians(r.latitude)) *
        power(sin(radians(r.longitude - center_lng) / 2), 2)
      )) AS exact_distance
    FROM reports r
  )
  SELECT m.id, m.kind, m.name, m.category, m.approximate_area,
         round(m.latitude::numeric, 2)::double precision,
         round(m.longitude::numeric, 2)::double precision,
         round(m.exact_distance)::integer
  FROM measured m
  WHERE center_lat BETWEEN -90 AND 90
    AND center_lng BETWEEN -180 AND 180
    AND radius_km IN (1, 5, 10, 25)
    AND m.exact_distance <= radius_km
  ORDER BY m.exact_distance ASC
  LIMIT 250;
$$;
REVOKE ALL ON FUNCTION public.find_nearby_reports(double precision, double precision, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_nearby_reports(double precision, double precision, integer) TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.location_match_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_id uuid NOT NULL,
  report_type text NOT NULL CHECK (report_type IN ('lost', 'found')),
  matched_report_id uuid NOT NULL,
  matched_report_type text NOT NULL CHECK (matched_report_type IN ('lost', 'found')),
  distance_km integer NOT NULL CHECK (distance_km BETWEEN 0 AND 25),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CONSTRAINT location_match_alerts_pair_unique UNIQUE (recipient_id, report_id, report_type, matched_report_id, matched_report_type)
);
CREATE INDEX IF NOT EXISTS location_match_alerts_recipient_created_idx
  ON public.location_match_alerts(recipient_id, created_at DESC);
ALTER TABLE public.location_match_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.location_match_alerts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.location_match_alerts TO authenticated;
GRANT UPDATE (read_at) ON public.location_match_alerts TO authenticated;
DROP POLICY IF EXISTS location_match_alerts_owner_select ON public.location_match_alerts;
CREATE POLICY location_match_alerts_owner_select ON public.location_match_alerts
  FOR SELECT TO authenticated USING (recipient_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS location_match_alerts_owner_update ON public.location_match_alerts;
CREATE POLICY location_match_alerts_owner_update ON public.location_match_alerts
  FOR UPDATE TO authenticated USING (recipient_id = (SELECT auth.uid()))
  WITH CHECK (recipient_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.create_nearby_location_alerts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  candidate record;
  source_name text;
  source_category text;
BEGIN
  IF NEW.lost_item_id IS NOT NULL THEN
    SELECT name, category INTO source_name, source_category FROM public.public_lost_items WHERE id = NEW.lost_item_id;
    IF source_name IS NULL THEN RETURN NEW; END IF;
    FOR candidate IN
      SELECT f.id, f.name, f.category, r.owner_id, r.latitude, r.longitude
      FROM public.public_found_items f
      JOIN public.report_locations r ON r.found_item_id = f.id
      WHERE lower(f.category) = lower(source_category)
        AND r.owner_id <> NEW.owner_id
        AND 6371.0 * 2 * asin(sqrt(
          power(sin(radians(r.latitude - NEW.latitude) / 2), 2) +
          cos(radians(NEW.latitude)) * cos(radians(r.latitude)) *
          power(sin(radians(r.longitude - NEW.longitude) / 2), 2)
        )) <= 25
    LOOP
      INSERT INTO public.location_match_alerts(recipient_id, report_id, report_type, matched_report_id, matched_report_type, distance_km)
      VALUES (NEW.owner_id, NEW.lost_item_id, 'lost', candidate.id, 'found',
        least(25, greatest(0, round(6371.0 * 2 * asin(sqrt(
          power(sin(radians(candidate.latitude - NEW.latitude) / 2), 2) +
          cos(radians(NEW.latitude)) * cos(radians(candidate.latitude)) *
          power(sin(radians(candidate.longitude - NEW.longitude) / 2), 2)
        )))::integer)))
      ON CONFLICT DO NOTHING;
      INSERT INTO public.location_match_alerts(recipient_id, report_id, report_type, matched_report_id, matched_report_type, distance_km)
      VALUES (candidate.owner_id, NEW.lost_item_id, 'lost', candidate.id, 'found',
        least(25, greatest(0, round(6371.0 * 2 * asin(sqrt(
          power(sin(radians(candidate.latitude - NEW.latitude) / 2), 2) +
          cos(radians(NEW.latitude)) * cos(radians(candidate.latitude)) *
          power(sin(radians(candidate.longitude - NEW.longitude) / 2), 2)
        )))::integer)))
      ON CONFLICT DO NOTHING;
    END LOOP;
  ELSE
    SELECT name, category INTO source_name, source_category FROM public.public_found_items WHERE id = NEW.found_item_id;
    IF source_name IS NULL THEN RETURN NEW; END IF;
    FOR candidate IN
      SELECT l.id, l.name, l.category, r.owner_id, r.latitude, r.longitude
      FROM public.public_lost_items l
      JOIN public.report_locations r ON r.lost_item_id = l.id
      WHERE lower(l.category) = lower(source_category)
        AND r.owner_id <> NEW.owner_id
        AND 6371.0 * 2 * asin(sqrt(
          power(sin(radians(r.latitude - NEW.latitude) / 2), 2) +
          cos(radians(NEW.latitude)) * cos(radians(r.latitude)) *
          power(sin(radians(r.longitude - NEW.longitude) / 2), 2)
        )) <= 25
    LOOP
      INSERT INTO public.location_match_alerts(recipient_id, report_id, report_type, matched_report_id, matched_report_type, distance_km)
      VALUES (NEW.owner_id, NEW.found_item_id, 'found', candidate.id, 'lost',
        least(25, greatest(0, round(6371.0 * 2 * asin(sqrt(
          power(sin(radians(candidate.latitude - NEW.latitude) / 2), 2) +
          cos(radians(NEW.latitude)) * cos(radians(candidate.latitude)) *
          power(sin(radians(candidate.longitude - NEW.longitude) / 2), 2)
        )))::integer)))
      ON CONFLICT DO NOTHING;
      INSERT INTO public.location_match_alerts(recipient_id, report_id, report_type, matched_report_id, matched_report_type, distance_km)
      VALUES (candidate.owner_id, candidate.id, 'lost', NEW.found_item_id, 'found',
        least(25, greatest(0, round(6371.0 * 2 * asin(sqrt(
          power(sin(radians(candidate.latitude - NEW.latitude) / 2), 2) +
          cos(radians(NEW.latitude)) * cos(radians(candidate.latitude)) *
          power(sin(radians(candidate.longitude - NEW.longitude) / 2), 2)
        )))::integer)))
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.create_nearby_location_alerts() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS report_locations_create_alerts ON public.report_locations;
CREATE TRIGGER report_locations_create_alerts
AFTER INSERT ON public.report_locations
FOR EACH ROW EXECUTE FUNCTION public.create_nearby_location_alerts();

COMMIT;
