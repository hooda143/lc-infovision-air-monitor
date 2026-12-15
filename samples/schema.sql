CREATE TABLE IF NOT EXISTS readings (
  measured_at TEXT PRIMARY KEY,
  measured_ms INTEGER NOT NULL,
  pm25 REAL NOT NULL,
  pm10 REAL NOT NULL,
  sensor_model TEXT NOT NULL,
  received_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS readings_time ON readings(measured_ms DESC);
