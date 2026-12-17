
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = require('./db');

const GEOJSON_PATH = path.join(
  __dirname,
  '..',
  'frontend',
  'public',
  'map-data',
  'subdistricts.geojson'
);

async function seedSubdistricts() {
  const client = await pool.connect();

  try {
    console.log('Reading subdistrict GeoJSON...');

    if (!fs.existsSync(GEOJSON_PATH)) {
      throw new Error(`GeoJSON file not found: ${GEOJSON_PATH}`);
    }

    const geojson = JSON.parse(
      fs.readFileSync(GEOJSON_PATH, 'utf8')
    );

    if (!Array.isArray(geojson.features)) {
      throw new Error('Invalid GeoJSON: features array is missing.');
    }

    await client.query('BEGIN');

    let inserted = 0;
    let skipped = 0;

    for (const feature of geojson.features) {
      const properties = feature.properties || {};

      const districtCode = String(
        properties.Dist_LGD ?? ''
      ).trim();

      const subdistrictCode = String(
        properties.Subdis_LGD ?? ''
      ).trim();

      const subdistrictName = String(
        properties.Sub_dist ?? ''
      ).trim();

      if (!districtCode || !subdistrictCode || !subdistrictName) {
        skipped++;
        continue;
      }

      const districtResult = await client.query(
        `SELECT id
         FROM app.districts
         WHERE lgd_code = $1
         LIMIT 1`,
        [districtCode]
      );

      if (districtResult.rows.length === 0) {
        throw new Error(
          `District LGD code ${districtCode} not found.`
        );
      }

      await client.query(
        `INSERT INTO app.subdistricts
          (lgd_code, district_id, subdistrict_name, is_active)
         VALUES ($1, $2, $3, TRUE)
         ON CONFLICT (lgd_code)
         DO UPDATE SET
           district_id = EXCLUDED.district_id,
           subdistrict_name = EXCLUDED.subdistrict_name,
           is_active = TRUE`,
        [
          subdistrictCode,
          districtResult.rows[0].id,
          subdistrictName
        ]
      );

      inserted++;
    }

    await client.query('COMMIT');

    console.log('--------------------------------');
    console.log('SUBDISTRICT IMPORT COMPLETED');
    console.log('Processed:', inserted);
    console.log('Skipped:', skipped);
    console.log('--------------------------------');

    const countResult = await client.query(
      'SELECT COUNT(*)::int AS total FROM app.subdistricts'
    );

    console.log(
      'Total subdistrict records in database:',
      countResult.rows[0].total
    );

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Subdistrict import failed:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seedSubdistricts();
