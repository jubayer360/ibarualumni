-- Batch codes such as BB1 stay in batch_number. The public label is the name only.
UPDATE public.batches
SET display_name = btrim(regexp_replace(display_name, '\s*\(\s*BB[0-9]+\s*\)\s*$', '', 'i')),
    updated_at = now()
WHERE display_name ~* '\(\s*BB[0-9]+\s*\)';
