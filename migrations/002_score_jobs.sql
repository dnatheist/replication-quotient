create table if not exists score_jobs (
  id text primary key,
  status text not null,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  report jsonb,
  error text,
  recorded boolean not null default false
);

create index if not exists score_jobs_created_at on score_jobs (created_at);
