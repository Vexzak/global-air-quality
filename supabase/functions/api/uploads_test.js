import { applyEdits, getStage, problemPage, stageUpload } from './uploads.js';

function fakeDatabase() {
  const stages = new Map();
  return {
    client: {
      from(table) {
        if (table !== 'api_upload_stages') throw new Error(`Unexpected table: ${table}`);
        let operation = '';
        let payload;
        let token;
        return {
          delete() {
            operation = 'delete';
            return this;
          },
          select() {
            operation = 'select';
            return this;
          },
          update(value) {
            operation = 'update';
            payload = value;
            return this;
          },
          insert(value) {
            stages.set(value.token, { ...value });
            return Promise.resolve({ error: null });
          },
          async lt(column, value) {
            if (operation === 'delete' && column === 'touched_at') {
              for (const [key, stage] of stages) {
                if (stage.touched_at < value) stages.delete(key);
              }
            }
            return { error: null };
          },
          async order() {
            return { data: [...stages.values()].map(({ token: id }) => ({ token: id })), error: null };
          },
          eq(column, value) {
            token = value;
            if (operation === 'select') return this;
            if (operation === 'update') {
              stages.set(token, { ...stages.get(token), ...payload });
              return Promise.resolve({ error: null });
            }
            if (operation === 'delete') {
              stages.delete(token);
              return Promise.resolve({ error: null });
            }
            throw new Error(`Unexpected ${operation}.eq(${column})`);
          },
          async maybeSingle() {
            return { data: stages.get(token) || null, error: null };
          },
          async in(_column, values) {
            for (const value of values) stages.delete(value);
            return { error: null };
          },
        };
      },
      async rpc(name) {
        if (name !== 'api_existing_measurement_keys') throw new Error(`Unexpected RPC: ${name}`);
        return { data: [], error: null };
      },
    },
  };
}

const headers = [
  'date', 'city', 'country', 'continent', 'station_id', 'latitude', 'longitude',
  'so2_ppb', 'no2_ppb', 'o3_ppb', 'co_mgm3', 'pm25_ugm3', 'pm10_ugm3', 'aqi',
  'temperature_celsius', 'relative_humidity_pct', 'wind_speed_kmh',
].join(',');

Deno.test('staged upload remains available to another function invocation', async () => {
  const database = fakeDatabase();
  const csv = `${headers}\n2025-01-01,Delhi,India,Asia,station-1,28.6,77.2,2,20,30,0.5,35,60,120,25,40,5`;
  const report = await stageUpload(database.client, csv, 'sample.csv');
  const stage = await getStage(database.client, report.token);
  const page = problemPage(stage, 0, 40);

  if (report.willInsert !== 1) throw new Error('Expected one valid row to be planned for insert.');
  if (page.total !== 0) throw new Error('Expected no problem rows.');
  if (stage.filename !== 'sample.csv') throw new Error('Expected the staged filename to persist.');
});

Deno.test('blank required cells are reported as problem rows', async () => {
  const database = fakeDatabase();
  const csv = `${headers}\n2025-01-01,,India,Asia,station-1,28.6,77.2,2,20,30,0.5,35,60,120,25,40,5`;
  const report = await stageUpload(database.client, csv, 'blank-city.csv');

  if (report.problemRowCount !== 1) throw new Error('Expected the blank city row to require review.');
  if (report.blanks.byColumn[0]?.key !== 'city') throw new Error('Expected the city column to be reported blank.');
});

Deno.test('manual edits persist across function invocations', async () => {
  const database = fakeDatabase();
  const csv = `${headers}\n2025-01-01,,India,Asia,station-1,28.6,77.2,2,20,30,0.5,35,60,120,25,40,5`;
  const report = await stageUpload(database.client, csv, 'edit-city.csv');
  const stage = await getStage(database.client, report.token);
  const updated = await applyEdits(database.client, stage, {
    edits: [{ row: 1, key: 'city', value: 'Delhi' }],
  });
  const persisted = await getStage(database.client, report.token);

  if (updated.problemRowCount !== 0) throw new Error('Expected the edited row to pass validation.');
  if (persisted.rows[0][persisted.headerMap.city] !== 'Delhi') throw new Error('Expected the edit to persist.');
});
