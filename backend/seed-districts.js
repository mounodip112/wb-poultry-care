const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = require('./db');

async function seedDistricts() {
  const geoJsonPath = path.join(
    __dirname,
    '..',
    'frontend',
    'public',
    'map-data',
    'districts.geojson'
  );

  try {
    // Check whether the GeoJSON file exists
    if (!fs.existsSync(geoJsonPath)) {
      throw new Error(
        `District GeoJSON not found: ${geoJsonPath}`
      );
    }

    // Read GeoJSON file
    const geoJson = JSON.parse(
      fs.readFileSync(geoJsonPath, 'utf8')
    );

    if (
      geoJson.type !== 'FeatureCollection' ||
      !Array.isArray(geoJson.features)
    ) {
      throw new Error('Invalid districts.geojson file.');
    }

    // Extract district names and LGD codes
    const districts = geoJson.features
      .map((feature) => {
        const properties = feature.properties || {};

        return {
          code: String(properties.Dist_LGD ?? '').trim(),
          name: String(properties.District ?? '').trim(),
        };
      })
      .filter(
        (district) => district.code && district.name
      );

    if (districts.length === 0) {
      throw new Error(
        'No district names or LGD codes found in GeoJSON.'
      );
    }

    // Remove duplicate LGD codes from the input
    const uniqueDistricts = [
      ...new Map(
        districts.map((district) => [
          district.code,
          district,
        ])
      ).values(),
    ];

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      for (const district of uniqueDistricts) {
        await client.query(
          `INSERT INTO app.districts
            (lgd_code, district_name, is_active)
           SELECT
            $1::varchar,
            $2::varchar,
            TRUE
           WHERE NOT EXISTS (
             SELECT 1
             FROM app.districts
             WHERE lgd_code = $1::varchar
           )`,
          [district.code, district.name]
        );
      }

      await client.query('COMMIT');

      console.log('====================================');
      console.log('WB POULTRY CARE - DISTRICT IMPORT');
      console.log('====================================');
      console.log(
        `Districts found in GeoJSON: ${uniqueDistricts.length}`
      );
      console.log('District import completed.');
      console.log('====================================');

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    // Display imported database records
    const result = await pool.query(
      `SELECT
        id,
        lgd_code,
        district_name,
        is_active
       FROM app.districts
       ORDER BY district_name`
    );

    console.log('\nDistrict records in database:');
    console.table(result.rows);

    console.log(
      `Total districts in database: ${result.rowCount}`
    );

  } catch (error) {
    console.error(
      'District import failed:',
      error.message
    );

    process.exitCode = 1;

  } finally {
    await pool.end();
  }
}

seedDistricts();