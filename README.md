# Global Air Quality Analytics

A CSV analytics dashboard with a backend and database. Data lives in the
PostgreSQL database for the configured Supabase project. Uploading a new CSV validates it, shows a preview, and **adds it to the
stored data**; every chart, KPI, map and table then includes it.

## Run

```bash
npm install
```

Before running, copy `.env.example` to `.env` and set `DATABASE_URL` to the
PostgreSQL connection string from the Supabase project. Keep `.env` private.
The server creates its tables on first start. On an empty database it also
seeds the historical rows from `src/full.csv`.

```bash
npm run dev        # API on :3001 + Vite on :5173  ->  open http://localhost:5173
```

To copy the existing local SQLite database into an empty Supabase database,
configure `.env`, stop the local app, and run `npm run migrate:supabase` once.
The migration stops if either Supabase table already contains rows. For a
single production server:

```bash
npm run build && npm start     # http://localhost:3001
```

Requires Node 22.13+ (the one-time SQLite migration reads the local database
with the built-in `node:sqlite`).

## Deploying the frontend on Vercel

Vercel's Vite deployment serves the frontend files; it does not run the
Express API in `server/index.js`. Host this Node API on a separate Node web
service connected to the same Supabase database. Set `DATABASE_URL` and
`WEB_ORIGIN` on that service. Set `VITE_API_BASE_URL` in Vercel to the API's
public origin (without `/api`), then redeploy the frontend. The Vercel site
origin in `WEB_ORIGIN` must exactly match the deployed site's origin.

## What is in the dashboard

| Tab | What it does |
|---|---|
| **Overview** | KPI cards (change vs the prior 12 months, trend lines), monthly AQI trend, AQI category mix, most polluted cities, continents, plain-language insights |
| **Analytics** | *Trends* (any measure, daily to yearly, split by continent, seasonality heatmap), *Comparisons* (rankings, stacked category mix, location comparison), *Distributions* (histogram, box plots), *Relationships* (scatter + trend line, correlation matrix), *Statistics* |
| **Charts** | Pick any two columns; the chart type is chosen from the column types (date / category / number) and explained |
| **Map** | Markers, heatmap or country choropleth for any measure; clicking filters every view |
| **Data Table** | Server-side search, sort and pagination, column visibility, row density, CSV export of the filtered rows |
| **Upload** | Staged validation wizard (below) plus upload history and the expected columns |
| **Glossary** | Plain-language definitions of every column, pollutant, unit and statistics term, the AQI scale, and a searchable list with sources. Small ⓘ buttons next to terms elsewhere open the same definitions |

Global filters (period, continent, country, city, AQI category) apply to every
tab and live in the URL, so a filtered view can be shared. Charts are
click-to-filter, have tooltips and legends, can be downloaded as PNG, and every
chart has a **Table** view as a text alternative. Light, dark and system themes.

## Definition of terms

Technical column names such as `no2_ppb` are explained in the **Glossary** tab and by
ⓘ buttons next to the measures, KPI cards, filters and table. The wording lives in
`src/lib/glossary.js`; scientific statements come from the cited EPA, AirNow, NOAA,
NWS, NIST and NSW EPA pages. Note that this dataset mixes units (particles in µg/m³,
NO₂/SO₂/O₃ in ppb, CO in mg/m³), which cannot be compared directly.

## Why each chart was chosen

Every chart has one tooltip button (hover, focus or click). It explains why that
visualization suits the data, what the source says, and links to the study or
article. Where a chart also uses a term that needs explaining (for example AQI
category, median or Pearson r), the same tooltip has two pages: page 1 is the
definition, and **Next page** (bottom right) shows why the chart was chosen and its
source. Esc closes it. The text and links live in one file, `src/lib/chartRationale.js`.

| Chart | Source |
|---|---|
| Line | Datawrapper, "What to consider when creating line charts" |
| Ranked bars | Cleveland & McGill (1984), "Graphical Perception", *JASA* |
| Donut | Spence & Lewandowsky (1991), "Displaying proportions and percentages", *Applied Cognitive Psychology* |
| Stacked bars | Datawrapper, "What to consider when creating stacked column charts" |
| Histogram | NIST/SEMATECH e-Handbook of Statistical Methods, "Histogram" |
| Box plot | Krzywinski & Altman (2014), "Visualizing samples with box plots", *Nature Methods* |
| Scatter plot | Friendly & Denis (2005), "The early origins and development of the scatterplot" |
| Heatmap | Wilkinson & Friendly (2009), "The History of the Cluster Heat Map", *The American Statistician* |
| Correlation matrix | Friendly (2002), "Corrgrams", *The American Statistician* |
| KPI sparklines | Tufte, "Sparkline theory and practice" |
| Map markers | Axis Maps Cartography Guide, "Proportional symbols" |
| Map heatmap | Esri, "How Kernel Density works" |
| Choropleth | Brewer & Pickle (2002), *Annals of the AAG* |
| AQI categories and colours | U.S. EPA AirNow, "AQI Basics" |

## CSV upload validation

Nothing is saved until you confirm. The file is parsed and held in memory while
you review it:

1. **Missing required columns** blocks the upload and lists them.
2. **Unrecognized columns**: *"Some columns in your file are not recognized by the system."* Choose **Cancel upload** or **Continue and remove the excess columns**.
3. **Blank fields**: *"Some fields in your file are blank."* Shows how many rows and which columns. Choose **Manually input the missing data** (an editable table highlights blank cells, with bulk fill per column) or **Cancel upload**.
4. **Wrong data types / out-of-range values** (bad dates, text in number columns, humidity over 100, ...) are highlighted in the same editor, or you can skip those rows.
5. **Duplicates** inside the file are dropped (first kept); rows that already exist in the database are reported as updates.
6. A **preview** of the first valid rows and a summary of what will be added or updated, then **Confirm**.

A record is identified by `station_id` + `date`. Uploading a station/date that
already exists **updates** it; new ones are **added**. Uploading the same file
twice never duplicates data.

## Data and storage

- Supabase PostgreSQL stores uploaded rows and upload history. The old local
  SQLite source at `data/air_quality.db` is git-ignored and used only by the
  one-time migration command.
- Country outlines for the choropleth are `public/data/countries.geo.json`
  (Natural Earth 1:110m, public domain): geometry only, no measurements. Remove
  the file and the Countries layer reports it cannot load; the other layers work.
- No sample or benchmark data is generated anywhere. Every number comes from
  uploaded CSV rows.

## Project layout

```
server/            Express API + SQLite
  db.js            schema
  ingest.js        clean + store records (upsert)
  uploads.js       staged upload: inspect, edit, commit
  analytics.js     all statistics and chart aggregates
  query.js         cached filtering
src/
  config/datasetConfig.js   the schema: columns, ranges, AQI bands, metrics
  components/ui|charts|layout|upload|map
  pages/           one file per tab
  state/ theme/ lib/ hooks/ api/
```

### Changing the expected columns

Edit `src/config/datasetConfig.js`: `COLUMN_NAMES` (headers), `FIELD_SPECS`
(type, allowed range, required or not), `AQI_CATEGORIES` and `METRICS`. Headers
match case-insensitively.

## API

All analytics endpoints are `POST /api/<name>` with `{ filters, ...params }`.

| Path | Purpose |
|---|---|
| `GET /api/dataset` | Summary, filter options, upload history |
| `/overview`, `/summary`, `/timeseries`, `/breakdown`, `/compare`, `/counts` | KPIs and chart data |
| `/distribution`, `/heatmap`, `/correlations`, `/scatter`, `/insights` | Analysis |
| `/map`, `/records`, `/count` | Map, table, record count |
| `GET /api/export?filters=...` | Filtered records as CSV |
| `POST /api/uploads` (raw CSV) | Stage a file and get the validation report |
| `GET /api/uploads/:token/problems` | Rows with blank/invalid cells |
| `POST /api/uploads/:token/edits` | Apply cell edits or column fills |
| `POST /api/uploads/:token/commit` | Save (`removeUnknownColumns`, `skipProblemRows`) |
| `DELETE /api/uploads/:token` | Cancel |
