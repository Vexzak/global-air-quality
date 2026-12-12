CREATE OR REPLACE FUNCTION public.api_filtered_measurement_page_json(
  p_filters JSONB DEFAULT '{}'::jsonb,
  p_after_date DATE DEFAULT '0001-01-01',
  p_after_station_id TEXT DEFAULT '',
  p_page_size INTEGER DEFAULT 5000
)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '30s'
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', to_char(page.date, 'YYYY-MM-DD'),
        'timestamp', (extract(epoch FROM page.date::timestamp AT TIME ZONE 'UTC') * 1000)::BIGINT,
        'month', to_char(page.date, 'YYYY-MM'),
        'year', to_char(page.date, 'YYYY'),
        'city', page.city,
        'country', page.country,
        'continent', page.continent,
        'stationId', page.station_id,
        'latitude', page.latitude,
        'longitude', page.longitude,
        'so2', page.so2,
        'no2', page.no2,
        'o3', page.o3,
        'co', page.co,
        'pm25', page.pm25,
        'pm10', page.pm10,
        'aqi', page.aqi,
        'temperature', page.temperature,
        'humidity', page.humidity,
        'windSpeed', page.wind_speed
      )
      ORDER BY page.date, page.station_id
    ),
    '[]'::jsonb
  )
  FROM (
    SELECT m.*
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
    LIMIT LEAST(GREATEST(COALESCE(p_page_size, 5000), 1), 5000)
  ) AS page;
$$;

REVOKE ALL ON FUNCTION public.api_filtered_measurement_page_json(JSONB, DATE, TEXT, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_filtered_measurement_page_json(JSONB, DATE, TEXT, INTEGER)
  TO service_role;
