BEGIN;
REVOKE ALL ON FUNCTION public.review_ownership_claim(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_ownership_claim(uuid, text, text) TO authenticated;
COMMIT;
