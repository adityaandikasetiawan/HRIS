-- 010_init_asset_history.sql
-- Asset Lifecycle History table (no seed data)

CREATE TABLE IF NOT EXISTS asset_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  event_type VARCHAR(40) NOT NULL,
  event_date DATE NOT NULL DEFAULT CURRENT_DATE,
  employee_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  condition VARCHAR(30),
  status VARCHAR(30),
  notes TEXT,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_asset_history_asset_id
  ON asset_history(asset_id, created_at DESC);
