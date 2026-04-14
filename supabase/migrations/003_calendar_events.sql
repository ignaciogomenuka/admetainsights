-- Calendar events for content planning
CREATE TABLE IF NOT EXISTS calendar_events (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  description text,
  event_type text NOT NULL DEFAULT 'other',  -- meta | google | organic | email | other
  product_category text,
  start_date date NOT NULL,
  end_date date,
  budget_ars numeric,
  status text NOT NULL DEFAULT 'planned',  -- planned | active | completed | paused
  color text DEFAULT '#6366f1',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_calendar_events_start_date ON calendar_events(start_date);
