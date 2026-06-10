-- spike.become — the occasion-creating resolver (the missing write primitive)
--
-- The spike has edge-writers (prehend/dissolve, SECURITY DEFINER so the app role
-- can call them) but no NODE-writer: `penelope` cannot INSERT into spike.occasion
-- (the migration laid occasions as the owner). To wrap the legacy writes
-- (record/promote/plan/aim/record_hit) — which all bring a new occasion into being
-- and then lay prehensions to it — the service needs to make an occasion become.
--
-- "become", not "create": in the one-table grammar an occasion is not constructed and
-- then sits being-itself (substance) — it BECOMES, by some prior occasion (became_by),
-- at a moment (became_at). The verb is the ontology. Idempotent on the slug: becoming
-- again with the same slug REVIVES/updates the content (a re-conception of the same
-- occasion), it does not error — so the write path is safe to retry, and re-prehending
-- a perished thing is a first-class move (a lure is a perished datum felt live).
--
-- SECURITY DEFINER so the app's `penelope` role can call it without owning the table —
-- the same pattern prehend/dissolve already use. The single door stays single.

CREATE OR REPLACE FUNCTION spike.become(
    p_slug      text,
    p_content   text,
    p_became_by text DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    s text;
BEGIN
    INSERT INTO spike.occasion (slug, content, became_by)
    VALUES (p_slug, p_content, p_became_by)
    ON CONFLICT (slug) DO UPDATE
        SET content   = EXCLUDED.content,
            became_by = COALESCE(EXCLUDED.became_by, spike.occasion.became_by)
    RETURNING slug INTO s;
    RETURN s;
END;
$$;

-- let the app role reach it (prehend/dissolve are already granted this way)
GRANT EXECUTE ON FUNCTION spike.become(text, text, text) TO penelope;


-- spike.name_occasion — give an occasion its authored SHORT name.
--
-- content is the occasion's full LONG body; short_name is its glance (the card face,
-- the field node, the standup column). Naming is its OWN act, distinct from becoming —
-- an occasion can become first and be named later (a re-reading of how it should
-- PRESENT, not a new content). NULL/blank clears the authored name (the read falls
-- back to a derived clip of content). The occasion must already have become — you name
-- what is, not what isn't (no silent invention; raises if absent).
--
-- SECURITY DEFINER, same single-door pattern as become/prehend.
CREATE OR REPLACE FUNCTION spike.name_occasion(
    p_slug       text,
    p_short_name text
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    s text;
BEGIN
    UPDATE spike.occasion
       SET short_name = NULLIF(btrim(p_short_name), '')
     WHERE slug = p_slug
    RETURNING slug INTO s;
    IF s IS NULL THEN
        RAISE EXCEPTION 'cannot name an occasion that has not become: %', p_slug;
    END IF;
    RETURN s;
END;
$$;

GRANT EXECUTE ON FUNCTION spike.name_occasion(text, text) TO penelope;
