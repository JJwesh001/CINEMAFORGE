CREATE TABLE IF NOT EXISTS projects (
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_projects_user_updated
  ON projects (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS project_tombstones (
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, project_id)
);

CREATE TABLE IF NOT EXISTS characters (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, character_id)
);

CREATE INDEX IF NOT EXISTS idx_characters_user_updated
  ON characters (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS character_tombstones (
  user_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, character_id)
);

CREATE TABLE IF NOT EXISTS gpu_jobs (
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  provider_job_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, job_id),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_gpu_jobs_user_updated
  ON gpu_jobs (user_id, updated_at DESC);
