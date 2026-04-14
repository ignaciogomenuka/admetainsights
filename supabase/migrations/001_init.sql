-- AdMetaInsights — initial schema
-- Run in: Supabase Dashboard → SQL Editor

-- ── API Response Cache ───────────────────────────────────────────────────────
create table if not exists api_cache (
  id          uuid        primary key default gen_random_uuid(),
  cache_key   text        unique not null,
  data        jsonb       not null,
  fetched_at  timestamptz default now(),
  expires_at  timestamptz not null
);

-- ── Channel Snapshots (historical data) ─────────────────────────────────────
create table if not exists channel_snapshots (
  id            uuid  primary key default gen_random_uuid(),
  channel       text  not null,
  snapshot_date date  not null,
  data          jsonb not null,
  created_at    timestamptz default now(),
  unique(channel, snapshot_date)
);

-- ── Conversations ────────────────────────────────────────────────────────────
create table if not exists conversations (
  id         uuid   primary key,
  title      text   not null default 'New conversation',
  created_at bigint not null,
  updated_at bigint not null
);

-- ── Messages ─────────────────────────────────────────────────────────────────
create table if not exists messages (
  id              uuid   primary key,
  conversation_id uuid   not null references conversations(id) on delete cascade,
  role            text   not null,
  content         jsonb  not null,
  created_at      bigint not null
);

create index if not exists messages_conversation_id_created_at_idx
  on messages(conversation_id, created_at);
