CREATE OR REPLACE FUNCTION public.api_filtered_measurement_page(
  p_filters JSONB DEFAULT '{}'::jsonb,
  p_after_date DATE DEFAULT '0001-01-01',
  p_after_station_id TEXT DEFAULT '',
  p_page_size INTEGER DEFAULT 1000
)
RETURNS TABLE (
  date TEXT,
  "timestamp" BIGINT,
  month TEXT,
  year TEXT,
  city TEXT,
  country TEXT,
  continent TEXT,
  "stationId" TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  so2 DOUBLE PRECISION,
  no2 DOUBLE PRECISION,
  o3 DOUBLE PRECISION,
  co DOUBLE PRECISION,
  pm25 DOUBLE PRECISION,
  pm10 DOUBLE PRECISION,
  aqi DOUBLE PRECISION,
  temperature DOUBLE PRECISION,
  humidity DOUBLE PRECISION,
  "windSpeed" DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '30s'
AS $$
  SELECT
    to_char(m.date, 'YYYY-MM-DD'),
    (extract(epoch FROM m.date::timestamp AT TIME ZONE 'UTC') * 1000)::BIGINT,
    to_char(m.date, 'YYYY-MM'),
    to_char(m.date, 'YYYY'),
    m.city,
    m.country,
    m.continent,
    m.station_id,
    m.latitude,
    m.longitude,
    m.so2,
    m.no2,
    m.o3,
    m.co,
    m.pm25,
    m.pm10,
    m.aqi,
    m.temperature,
    m.humidity,
    m.wind_speed
  FROM public.measurements AS m
  WHERE
    (NULLIF(p_filters->>'startDate', '') IS NULL OR m.date >= NULLIF(p_filters->>'startDate', '')::date)
    AND (NULLIF(p_filters->>'endDate', '') IS NULL OR m.date <= NULLIF(p_filters->>'endDate', '')::date)
    AND (NULLIF(p_filters->>'continent', '') IS NULL OR m.continent = p_filters->>'continent')
    AND (NULLIF(p_filters->>'country', '') IS NULL OR m.country = p_filters->>'country')
    AND (NULLIF(p_filters->>'city', '') IS NULL OR m.city = p_filters->>'city')
    AND (NULLIF(p_filters->>'stationId', '') IS NULL OR m.station_id = p_filters->>'stationId')
    AND (NULLIF(p_filters->>'minAqi', '') IS NULL OR m.aqi >= NULLIF(p_filters->>'minAqi', '')::DOUBLE PRECISION)
    AND (NULLIF(p_filters->>'maxAqi', '') IS NULL OR m.aqi <= NULLIF(p_filters->>'maxAqi', '')::DOUBLE PRECISION)
    AND (m.date, m.station_id) > (p_after_date, p_after_station_id)
  ORDER BY m.date, m.station_id
  LIMIT LEAST(GREATEST(COALESCE(p_page_size, 1000), 1), 1000);
$$;

REVOKE ALL ON FUNCTION public.api_filtered_measurement_page(JSONB, DATE, TEXT, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_filtered_measurement_page(JSONB, DATE, TEXT, INTEGER)
  TO service_role;
