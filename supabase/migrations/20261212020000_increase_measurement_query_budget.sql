CREATE INDEX IF NOT EXISTS idx_measurements_date_station_id
  ON public.measurements(date, station_id);

ALTER FUNCTION public.api_filtered_measurements(JSONB)
  SET statement_timeout = '30s';
