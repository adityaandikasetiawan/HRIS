-- 009_init_assets.sql
-- Asset Inventory table (no seed data)

CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_code VARCHAR(50) NOT NULL UNIQUE,
  asset_name VARCHAR(150) NOT NULL,
  category VARCHAR(30) NOT NULL,
  serial_number VARCHAR(100),
  brand_model VARCHAR(150),
  purchase_date DATE,
  purchase_value NUMERIC(15, 2) NOT NULL DEFAULT 0,
  condition VARCHAR(30) NOT NULL DEFAULT 'GOOD',
  status VARCHAR(30) NOT NULL DEFAULT 'AVAILABLE',
  assigned_to_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  assigned_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(status);
CREATE INDEX IF NOT EXISTS idx_assets_category ON assets(category);
CREATE INDEX IF NOT EXISTS idx_assets_assigned_to_id ON assets(assigned_to_id);
