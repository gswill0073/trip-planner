CREATE TABLE IF NOT EXISTS trail_harvest_jobs (
    park text PRIMARY KEY,
    id uuid NOT NULL,
    phase text NOT NULL CHECK (
        phase IN ('queued', 'fetching', 'validating', 'publishing', 'complete', 'partial', 'failed')
    ),
    message text NOT NULL,
    retry_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS verified_hikes (
    park text NOT NULL,
    id text NOT NULL,
    document jsonb NOT NULL,
    PRIMARY KEY (park, id)
);
