ALTER TABLE branches
  ADD COLUMN IF NOT EXISTS head_of_branch_id UUID;

ALTER TABLE divisions
  ADD COLUMN IF NOT EXISTS head_of_division_id UUID;
