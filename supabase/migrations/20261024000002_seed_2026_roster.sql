-- ==============================================================================
-- Monito Monita 2026 - Phase 2 Step 1: Database Foundation
-- Migration: 20261024000002_seed_2026_roster.sql
-- Description: Seeds the authoritative 2026 family roster: 11 groups and
--              29 registered participants. Wishlists and fulfillments are
--              intentionally left 100% empty to start the season clean.
-- ==============================================================================

-- 1. SEED: 11 FAMILY GROUPS
INSERT INTO public.family_groups (id, code, name, location)
VALUES
    ('mandaluyong',       'GRP A', 'Mandaluyong',             'Mandaluyong City'),
    ('laguna',            'GRP B', 'Laguna',                  'Laguna Province'),
    ('condo',             'GRP C', 'Condo',                   'Makati Condo'),
    ('aquino-villanueva', 'GRP D', 'Aquino-Villanueva Family', 'Quezon City'),
    ('paranaque',         'GRP E', 'Parañaque',               'Parañaque City'),
    ('macalinao-garcia',  'GRP F', 'Macalinao-Garcia Family',  'Santa Rosa / Calamba'),
    ('cainta',            'GRP G', 'Cainta',                  'Cainta, Rizal'),
    ('bacol',             'GRP H', 'Villanueva-Bacol',        'Bulacan'),
    ('egot-villanueva',   'GRP I', 'Egot-Villanueva Family',   'Marikina City'),
    ('nueve-house',       'GRP J', 'Mandaluyong V2',          'San Juan'),
    ('cuevas-villanueva', 'GRP K', 'Cuevas-Villanueva Family', 'Metro Manila')
ON CONFLICT (id) DO UPDATE SET
    code = EXCLUDED.code,
    name = EXCLUDED.name,
    location = EXCLUDED.location;

-- 2. SEED: 29 REGISTERED PARTICIPANTS
INSERT INTO public.participants (id, name, family_group_id, display_order)
VALUES
    -- GRP A: Mandaluyong (4)
    ('p-ryan',       'Ryan',       'mandaluyong',       1),
    ('p-aries',      'Aries',      'mandaluyong',       2),
    ('p-maribel',    'Maribel',    'mandaluyong',       3),
    ('p-arianne',    'Arianne',    'mandaluyong',       4),

    -- GRP B: Laguna (4)
    ('p-ian',        'Ian',        'laguna',            5),
    ('p-arnel',      'Arnel',      'laguna',            6),
    ('p-edna',       'Edna',       'laguna',            7),
    ('p-ira',        'Ira',        'laguna',            8),

    -- GRP C: Condo (2)
    ('p-aren',       'Aren',       'condo',             9),
    ('p-luisa',      'Luisa',      'condo',            10),

    -- GRP D: Aquino-Villanueva Family (2)
    ('p-john-mark',  'John Mark',  'aquino-villanueva', 11),
    ('p-maine',      'Maine',      'aquino-villanueva', 12),

    -- GRP E: Parañaque (2)
    ('p-almer',      'Almer',      'paranaque',         13),
    ('p-may',        'May',        'paranaque',         14),

    -- GRP F: Macalinao-Garcia Family (2)
    ('p-iggy',       'Iggy',       'macalinao-garcia',  15),
    ('p-diane',      'Diane',      'macalinao-garcia',  16),

    -- GRP G: Cainta (4)
    ('p-jun',        'Jun',        'cainta',            17),
    ('p-tess',       'Tess',       'cainta',            18),
    ('p-yha-nho',    'Yha-nho',    'cainta',            19),
    ('p-yhee-nha',   'Yhee-nha',   'cainta',            20),

    -- GRP H: Villanueva-Bacol (3)
    ('p-rj',         'RJ',         'bacol',             21),
    ('p-yheen-yan',  'Yheen-Yan',  'bacol',             22),
    ('p-az',         'AZ',         'bacol',             23),

    -- GRP I: Egot-Villanueva Family (2)
    ('p-yhee-nho',   'Yhee-nho',   'egot-villanueva',   24),
    ('p-jean',       'Jean',       'egot-villanueva',   25),

    -- GRP J: Mandaluyong V2 (2)
    ('p-marit',      'Marit',      'nueve-house',       26),
    ('p-roel',       'Roel',       'nueve-house',       27),

    -- GRP K: Cuevas-Villanueva Family (2)
    ('p-lorenz',     'Lorenz',     'cuevas-villanueva', 28),
    ('p-hazel',      'Hazel',      'cuevas-villanueva', 29)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    family_group_id = EXCLUDED.family_group_id,
    display_order = EXCLUDED.display_order;

-- NOTE: public.wishlists and public.fulfillments tables remain 100% EMPTY.
-- Participants create their live wishlists when they submit their requests.
