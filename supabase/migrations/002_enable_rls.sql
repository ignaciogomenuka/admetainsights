-- Enable RLS on all public tables
-- The backend uses service_role key which bypasses RLS, so no policies are needed.
-- This blocks all direct anon/authenticated access, which is correct for a server-side-only schema.

alter table api_cache        enable row level security;
alter table channel_snapshots enable row level security;
alter table conversations    enable row level security;
alter table messages         enable row level security;
