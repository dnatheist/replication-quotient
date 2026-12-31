create table if not exists score_counter (
  id integer primary key,
  live_scores integer not null
);

insert into score_counter (id, live_scores)
values (1, 0)
on conflict (id) do nothing;

create table if not exists score_log (
  id bigserial primary key,
  scored_at timestamptz not null,
  rq numeric(6, 1) not null,
  rubric_version text not null
);

create table if not exists score_rate (
  ip_hash text not null,
  window_kind text not null,
  window_start timestamptz not null,
  count integer not null,
  primary key (ip_hash, window_kind, window_start)
);

create table if not exists rejection_counts (
  reason text primary key,
  count integer not null
);
