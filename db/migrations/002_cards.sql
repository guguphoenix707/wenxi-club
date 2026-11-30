CREATE FUNCTION array_items_are_present(items text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT items IS NOT NULL
    AND array_position(items, NULL) IS NULL
    AND NOT EXISTS (SELECT 1 FROM unnest(items) AS item WHERE item !~ '\S')
$$;

CREATE TABLE cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id),
  category text,
  tags text[] NOT NULL DEFAULT '{}',
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  reference_answer text NOT NULL DEFAULT '',
  image_keys text[] NOT NULL DEFAULT '{}',
  links text[] NOT NULL DEFAULT '{}',
  title_hash char(64) NOT NULL,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT cards_owner_key UNIQUE (user_id, id),
  CONSTRAINT cards_version_check CHECK (version > 0),
  CONSTRAINT cards_title_check CHECK (title ~ '\S'),
  CONSTRAINT cards_content_check CHECK (
    body ~ '\S'
    OR reference_answer ~ '\S'
    OR cardinality(image_keys) > 0
    OR cardinality(links) > 0
  ),
  CONSTRAINT cards_category_check CHECK (category IS NULL OR category ~ '\S'),
  CONSTRAINT cards_tags_check CHECK (array_items_are_present(tags)),
  CONSTRAINT cards_image_keys_check CHECK (array_items_are_present(image_keys)),
  CONSTRAINT cards_links_check CHECK (array_items_are_present(links))
);

CREATE UNIQUE INDEX cards_active_title_uk ON cards (user_id, title_hash) WHERE deleted_at IS NULL;
CREATE INDEX cards_active_created_idx ON cards (user_id, created_at DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX cards_active_category_idx ON cards (user_id, category) WHERE deleted_at IS NULL;

CREATE TABLE card_review_states (
  card_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  stage varchar(24) NOT NULL DEFAULT 'new',
  stability double precision,
  difficulty double precision,
  learning_step integer NOT NULL DEFAULT 0,
  last_rating varchar(16),
  last_reviewed_at timestamptz,
  next_review_at timestamptz,
  version bigint NOT NULL DEFAULT 0,
  algorithm_version varchar(32),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT card_review_states_owner_fk
    FOREIGN KEY (user_id, card_id) REFERENCES cards (user_id, id),
  CONSTRAINT card_review_states_stage_check CHECK (stage IN ('new', 'learning', 'review', 'relearning')),
  CONSTRAINT card_review_states_version_check CHECK (version >= 0),
  CONSTRAINT card_review_states_learning_step_check CHECK (learning_step >= 0),
  CONSTRAINT card_review_states_last_rating_check CHECK (
    last_rating IS NULL OR last_rating IN ('again', 'hard', 'good', 'easy')
  ),
  CONSTRAINT card_review_states_stability_check CHECK (stability IS NULL OR stability > 0),
  CONSTRAINT card_review_states_difficulty_check CHECK (
    difficulty IS NULL OR (difficulty >= 1 AND difficulty <= 10)
  ),
  CONSTRAINT card_review_states_schedule_check CHECK (
    (
      last_reviewed_at IS NULL
      AND stability IS NULL
      AND difficulty IS NULL
      AND next_review_at IS NULL
      AND algorithm_version IS NULL
    )
    OR (
      last_reviewed_at IS NOT NULL
      AND stability IS NOT NULL
      AND difficulty IS NOT NULL
      AND next_review_at IS NOT NULL
      AND algorithm_version IS NOT NULL
    )
  )
);

CREATE INDEX card_review_states_due_idx ON card_review_states (user_id, next_review_at, card_id);
