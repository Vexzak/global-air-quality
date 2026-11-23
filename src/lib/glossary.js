/**
 * Plain-language definitions for every term, unit and column in the dashboard.
 *
 * - `plain`  : one or two jargon-free sentences.
 * - `detail` : where it comes from / why it matters. Scientific statements are
 *              taken from the cited pages (EPA, AirNow, NOAA, NWS, NIST, NSW EPA).
 * - `unit`   : the unit shown in the dashboard, if any.
 * - `columns`: CSV column(s) this term describes.
 * Terms with no source are plain descriptions of how this dashboard works.
 */

const SRC = {
  aqi: { citation: 'U.S. EPA AirNow, “Air Quality Index (AQI) Basics”', url: 'https://www.airnow.gov/aqi/aqi-basics/' },
  pm: { citation: 'U.S. EPA, “Particulate Matter (PM) Basics”', url: 'https://www.epa.gov/pm-pollution/particulate-matter-pm-basics' },
  no2: { citation: 'U.S. EPA, “Basic Information about NO2”', url: 'https://www.epa.gov/no2-pollution/basic-information-about-no2' },
  so2: { citation: 'U.S. EPA, “Sulfur Dioxide Basics”', url: 'https://www.epa.gov/so2-pollution/sulfur-dioxide-basics' },
  o3: { citation: 'U.S. EPA, “Ground-level Ozone Basics”', url: 'https://www.epa.gov/ground-level-ozone-pollution/ground-level-ozone-basics' },
  co: { citation: 'U.S. EPA, “Basic Information about Carbon Monoxide (CO) Outdoor Air Pollution”', url: 'https://www.epa.gov/co-pollution/basic-information-about-carbon-monoxide-co-outdoor-air-pollution' },
  units: { citation: 'NSW Government (Australia), “Air pollutant units and conversion factors”', url: 'https://www.environment.nsw.gov.au/topics/air/understanding-air-quality-data/units-and-conversion-factors' },
  humidity: { citation: 'U.S. National Weather Service, “Relative humidity”', url: 'https://www.weather.gov/jan/relative_humidity' },
  latitude: { citation: 'NOAA National Ocean Service, “What is latitude?”', url: 'https://oceanservice.noaa.gov/facts/latitude.html' },
  longitude: { citation: 'NOAA National Ocean Service, “What is longitude?”', url: 'https://oceanservice.noaa.gov/facts/longitude.html' },
  location: { citation: 'NIST/SEMATECH e-Handbook, “Measures of Location”', url: 'https://www.itl.nist.gov/div898/handbook/eda/section3/eda351.htm' },
  scale: { citation: 'NIST/SEMATECH e-Handbook, “Measures of Scale”', url: 'https://www.itl.nist.gov/div898/handbook/eda/section3/eda356.htm' },
  iqr: { citation: 'NIST Dataplot, “Interquartile range”', url: 'https://itl.nist.gov/div898/software/dataplot/refman2/auxillar/iqrange.htm' },
  box: { citation: 'Krzywinski & Altman (2014), “Visualizing samples with box plots”, Nature Methods', url: 'https://www.nature.com/articles/nmeth.2813' },
  pearson: { citation: 'Britannica, “Pearson’s correlation coefficient”', url: 'https://www.britannica.com/topic/Pearsons-correlation-coefficient' },
};

export const GROUPS = [
  { id: 'index', label: 'Air quality index' },
  { id: 'pollutants', label: 'Pollutants measured' },
  { id: 'units', label: 'Units' },
  { id: 'weather', label: 'Weather' },
  { id: 'where', label: 'Where and when' },
  { id: 'stats', label: 'Statistics terms' },
];

export const GLOSSARY = [
  /* ------------------------------------------------------------------ index */
  {
    id: 'aqi',
    group: 'index',
    term: 'AQI (Air Quality Index)',
    short: 'AQI',
    columns: ['aqi'],
    unit: 'Index from 0 to 500',
    plain: 'A single number from 0 to 500 that tells you how clean or polluted the air is. Lower is better.',
    detail:
      'The U.S. EPA builds the AQI from five major pollutants: ground-level ozone, particle pollution, carbon monoxide, sulfur dioxide and nitrogen dioxide. The higher the value, the greater the air pollution and the health risk. In this dashboard the AQI value comes straight from your CSV file.',
    sources: [SRC.aqi],
  },
  {
    id: 'aqi-category',
    group: 'index',
    term: 'AQI category',
    short: 'AQI category',
    columns: ['aqi_category'],
    plain: 'The AQI is split into six colour-coded bands that say what a number means for health: Good, Moderate, Unhealthy for Sensitive Groups, Unhealthy, Very Unhealthy and Hazardous.',
    detail:
      'The bands, ranges and colours follow the official U.S. EPA scale (see the AQI scale table on this page). The category is worked out from the AQI value, so the optional aqi_category column in your file is not stored.',
    sources: [SRC.aqi],
  },
  {
    id: 'sensitive',
    group: 'index',
    term: 'Sensitive groups',
    short: 'Sensitive groups',
    plain: 'People who are more affected by air pollution than most.',
    detail:
      'For ozone, the EPA names children, older adults and people of any age with lung diseases such as asthma. The “Unhealthy for Sensitive Groups” category means these people may feel effects while the general public is less likely to.',
    sources: [SRC.o3, SRC.aqi],
  },
  {
    id: 'above100',
    group: 'index',
    term: 'Records above AQI 100',
    short: 'Records above AQI 100',
    plain: 'The share of records whose AQI is over 100, meaning “Unhealthy for Sensitive Groups” or worse.',
    detail: 'It is a quick way to see how often the air was not simply “Good” or “Moderate”. A lower share is better. It is calculated by this dashboard from the AQI values in your data.',
    sources: [SRC.aqi],
  },

  /* -------------------------------------------------------------- pollutants */
  {
    id: 'pm25',
    group: 'pollutants',
    term: 'PM2.5 (fine particles)',
    short: 'PM2.5',
    columns: ['pm25_ugm3'],
    unit: 'µg/m³',
    plain: 'Tiny floating particles 2.5 micrometres across or smaller, roughly 30 times thinner than a human hair. They are small enough to be breathed deep into the lungs.',
    detail:
      'They come from smoke, fires, dust and from chemical reactions of gases released by power plants, industry and vehicles. The EPA says fine particles pose the greatest health risk of all particles, and they are the main cause of haze.',
    sources: [SRC.pm],
  },
  {
    id: 'pm10',
    group: 'pollutants',
    term: 'PM10 (inhalable particles)',
    short: 'PM10',
    columns: ['pm10_ugm3'],
    unit: 'µg/m³',
    plain: 'Floating particles 10 micrometres across or smaller. This includes PM2.5 plus larger specks such as dust.',
    detail: 'Some particles under 10 micrometres can get deep into the lungs, and some may reach the bloodstream. Sources include construction sites, unpaved roads, fields, smokestacks and fires.',
    sources: [SRC.pm],
  },
  {
    id: 'no2',
    group: 'pollutants',
    term: 'NO₂ (nitrogen dioxide)',
    short: 'NO₂',
    columns: ['no2_ppb'],
    unit: 'ppb',
    plain: 'A gas released when fuel is burned, mostly by cars, trucks, buses, power plants and machinery. Breathing high levels can irritate the airways and make asthma worse.',
    detail: 'Short exposures can aggravate respiratory diseases, especially asthma, causing coughing, wheezing or difficulty breathing. NO₂ belongs to a group of gases (nitrogen oxides) that help form ground-level ozone and fine particles.',
    sources: [SRC.no2, SRC.pm],
  },
  {
    id: 'so2',
    group: 'pollutants',
    term: 'SO₂ (sulfur dioxide)',
    short: 'SO₂',
    columns: ['so2_ppb'],
    unit: 'ppb',
    plain: 'A gas released mainly when coal and oil are burned in power plants and factories. Volcanoes release it too. Short exposures can make breathing difficult, especially for people with asthma.',
    detail: 'The EPA names fossil-fuel burning at power plants and other industrial facilities as the largest source. Children with asthma are of particular concern.',
    sources: [SRC.so2],
  },
  {
    id: 'o3',
    group: 'pollutants',
    term: 'O₃ (ground-level ozone)',
    short: 'O₃',
    columns: ['o3_ppb'],
    unit: 'ppb',
    plain: 'A gas made of three oxygen atoms. High in the sky it shields us from the sun’s rays, but at ground level it is a pollutant and the main ingredient of smog.',
    detail:
      'It is not released directly. It forms when pollution from vehicles, power plants and industry reacts in sunlight, so it is most likely to reach unhealthy levels on hot, sunny days. Wind can carry it long distances, so even rural areas can have high ozone.',
    sources: [SRC.o3],
  },
  {
    id: 'co',
    group: 'pollutants',
    term: 'CO (carbon monoxide)',
    short: 'CO',
    columns: ['co_mgm3'],
    unit: 'mg/m³',
    plain: 'A colourless, odourless gas released when something is burned, mostly by vehicles and machinery. It reduces the amount of oxygen your blood can carry.',
    detail: 'Very high levels are not likely outdoors. When outdoor levels are raised, the EPA says people with some types of heart disease are the main concern, especially when exercising or stressed.',
    sources: [SRC.co],
  },

  /* ------------------------------------------------------------------- units */
  {
    id: 'ugm3',
    group: 'units',
    term: 'µg/m³ (micrograms per cubic metre)',
    short: 'µg/m³',
    unit: 'µg/m³',
    plain: 'The weight of a pollutant in one cubic metre of air. A microgram is one millionth of a gram, so 10 µg/m³ means 10 millionths of a gram in every cubic metre.',
    detail: 'Air monitoring agencies report particles (PM2.5 and PM10) in this unit.',
    sources: [SRC.units],
  },
  {
    id: 'mgm3',
    group: 'units',
    term: 'mg/m³ (milligrams per cubic metre)',
    short: 'mg/m³',
    unit: 'mg/m³',
    plain: 'The same idea as µg/m³ but 1,000 times larger: a milligram is one thousandth of a gram. So 1 mg/m³ is the same as 1,000 µg/m³.',
    detail: 'In this dataset, carbon monoxide is given in mg/m³.',
    sources: [SRC.units],
  },
  {
    id: 'ppb',
    group: 'units',
    term: 'ppb (parts per billion)',
    short: 'ppb',
    unit: 'ppb',
    plain: 'A ratio: 1 ppb means 1 part of the gas in every billion parts of air. It is a very small amount.',
    detail:
      'In this dataset NO₂, SO₂ and O₃ are given in ppb. Because ppb counts parts and µg/m³ counts weight, the two cannot be compared directly: converting between them needs a factor that depends on the pollutant. That is why the dashboard always shows each measure with its own unit.',
    sources: [SRC.units],
  },

  /* ----------------------------------------------------------------- weather */
  {
    id: 'temperature',
    group: 'weather',
    term: 'Temperature',
    short: 'Temperature',
    columns: ['temperature_celsius'],
    unit: '°C',
    plain: 'The air temperature in degrees Celsius.',
    detail: 'Weather affects pollution. For example, ozone is most likely to reach unhealthy levels on hot, sunny days.',
    sources: [SRC.o3],
  },
  {
    id: 'humidity',
    group: 'weather',
    term: 'Relative humidity',
    short: 'Humidity',
    columns: ['relative_humidity_pct'],
    unit: '%',
    plain: 'How much moisture is in the air compared with the most it could hold at that temperature. 100% means the air is completely saturated.',
    detail: 'It is “relative” because warm air can hold more moisture than cold air, so the same amount of water gives a lower percentage when it is warmer.',
    sources: [SRC.humidity],
  },
  {
    id: 'windSpeed',
    group: 'weather',
    term: 'Wind speed',
    short: 'Wind speed',
    columns: ['wind_speed_kmh'],
    unit: 'km/h',
    plain: 'How fast the air is moving, in kilometres per hour.',
    detail: 'Wind can blow pollution away from where it started or carry it far from its source. The EPA notes that wind can transport ozone over long distances.',
    sources: [SRC.o3],
  },

  /* ----------------------------------------------------------- where / when */
  {
    id: 'record',
    group: 'where',
    term: 'Record',
    short: 'Record',
    plain: 'One row of the data: the measurements from one monitoring station on one day.',
    detail: 'A record is identified by its station and date. Uploading a station and date that already exist updates that record instead of adding a duplicate.',
  },
  {
    id: 'date',
    group: 'where',
    term: 'Date',
    short: 'Date',
    columns: ['date'],
    plain: 'The day the measurements were taken, written year-month-day (for example 2025-12-31).',
  },
  {
    id: 'station',
    group: 'where',
    term: 'Station (station_id)',
    short: 'Station',
    columns: ['station_id'],
    plain: 'A monitoring station: a fixed site with instruments that measure the air. Each station has an ID code.',
    detail: 'The map shows one marker per station, and the “Monitored cities” figure counts distinct cities.',
  },
  {
    id: 'city',
    group: 'where',
    term: 'City, country and continent',
    short: 'City',
    columns: ['city', 'country', 'continent'],
    plain: 'Where a station is located. They are used for the filters, the rankings and the comparisons.',
  },
  {
    id: 'latitude',
    group: 'where',
    term: 'Latitude',
    short: 'Latitude',
    columns: ['latitude'],
    unit: 'degrees (−90 to 90)',
    plain: 'How far north or south a place is from the equator, in degrees. The equator is 0°, the North Pole is 90° and the South Pole is −90°.',
    detail: 'Together with longitude it places each station on the map.',
    sources: [SRC.latitude],
  },
  {
    id: 'longitude',
    group: 'where',
    term: 'Longitude',
    short: 'Longitude',
    columns: ['longitude'],
    unit: 'degrees (−180 to 180)',
    plain: 'How far east or west a place is from the prime meridian (a line through Greenwich, England), in degrees.',
    detail: 'Together with latitude it places each station on the map.',
    sources: [SRC.longitude],
  },

  /* ------------------------------------------------------------------- stats */
  {
    id: 'mean',
    group: 'stats',
    term: 'Mean (average)',
    short: 'Mean',
    plain: 'Add up all the values and divide by how many there are.',
    detail: 'The mean is what most people mean by “the average”. One extreme day can pull it up or down, which is why the median is shown as well.',
    sources: [SRC.location],
  },
  {
    id: 'median',
    group: 'stats',
    term: 'Median',
    short: 'Median',
    plain: 'The middle value when all values are lined up in order: half are lower and half are higher.',
    detail: 'Because it ignores how extreme the highest and lowest values are, it describes a “typical” day better than the mean when a few days were very polluted.',
    sources: [SRC.location],
  },
  {
    id: 'std',
    group: 'stats',
    term: 'Standard deviation (Std dev)',
    short: 'Std dev',
    plain: 'A number for how spread out the values are around the average. Small means most values are close to the average; large means they vary a lot.',
    sources: [SRC.scale],
  },
  {
    id: 'quartile',
    group: 'stats',
    term: 'Quartiles (25% and 75%) and box plots',
    short: 'Quartiles',
    plain:
      'Sort the values and split them into four equal parts. The 25% value (Q1) has a quarter of the values below it, and the 75% value (Q3) has three quarters below it. The middle half of the data lies between them.',
    detail:
      'A box plot draws that middle half as a box, the median as a line inside it, and “whiskers” out to the furthest values within 1.5 times the box width. The dashboard does not draw points beyond the whiskers.',
    sources: [SRC.iqr, SRC.box],
  },
  {
    id: 'pearson',
    group: 'stats',
    term: 'Correlation (Pearson r)',
    short: 'Correlation (r)',
    plain:
      'A number from −1 to +1 that shows how closely two measures move together in a straight-line way. +1 means they rise together perfectly, −1 means one rises as the other falls, and 0 means no straight-line link.',
    detail: 'It measures how strong a relationship is, not whether one thing causes the other. A value near 0 can also hide a curved relationship.',
    sources: [SRC.pearson],
  },
];

export const BY_ID = Object.fromEntries(GLOSSARY.map((g) => [g.id, g]));

/**
 * What each AQI band means for health. Wording follows the AirNow table
 * (ranges and colours come from the dataset configuration).
 */
export const AQI_MEANINGS = {
  good: 'Air quality is satisfactory, and air pollution poses little or no risk.',
  moderate: 'Air quality is acceptable. However, there may be a risk for some people, particularly those who are unusually sensitive to air pollution.',
  usg: 'Members of sensitive groups may experience health effects. The general public is less likely to be affected.',
  unhealthy: 'Some members of the general public may experience health effects; members of sensitive groups may experience more serious health effects.',
  veryUnhealthy: 'Health alert: the risk of health effects is increased for everyone.',
  hazardous: 'Health warning of emergency conditions: everyone is more likely to be affected.',
};
export const AQI_SOURCE = SRC.aqi;

/** Every CSV column in plain words. `id` links to the full definition above. */
export const COLUMN_GUIDE = [
  { column: 'date', name: 'Date', id: 'date' },
  { column: 'city', name: 'City', id: 'city' },
  { column: 'country', name: 'Country', id: 'city' },
  { column: 'continent', name: 'Continent', id: 'city' },
  { column: 'station_id', name: 'Monitoring station', id: 'station' },
  { column: 'latitude', name: 'Latitude', id: 'latitude' },
  { column: 'longitude', name: 'Longitude', id: 'longitude' },
  { column: 'pm25_ugm3', name: 'Fine particles (PM2.5)', id: 'pm25' },
  { column: 'pm10_ugm3', name: 'Inhalable particles (PM10)', id: 'pm10' },
  { column: 'no2_ppb', name: 'Nitrogen dioxide (NO₂)', id: 'no2' },
  { column: 'so2_ppb', name: 'Sulfur dioxide (SO₂)', id: 'so2' },
  { column: 'o3_ppb', name: 'Ground-level ozone (O₃)', id: 'o3' },
  { column: 'co_mgm3', name: 'Carbon monoxide (CO)', id: 'co' },
  { column: 'aqi', name: 'Air Quality Index (AQI)', id: 'aqi' },
  { column: 'aqi_category', name: 'AQI category (optional, not stored)', id: 'aqi-category' },
  { column: 'temperature_celsius', name: 'Temperature', id: 'temperature' },
  { column: 'relative_humidity_pct', name: 'Relative humidity', id: 'humidity' },
  { column: 'wind_speed_kmh', name: 'Wind speed', id: 'windSpeed' },
];
