
const fs = require('fs');
const path = require('path');
const pool = require('./db');

const GEOJSON_PATH = path.join(
  __dirname,
  '../frontend/public/map-data/villages.geojson'
);

const BATCH_SIZE = 500;

function cleanCode(value) {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value).trim();
}

function cleanName(value) {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value).trim();
}

function cleanCategory(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const category = String(value).trim();

  return category || null;
}

// A village is identified by its complete administrative location,
// not by its LGD code alone.
function getVillageKey(village) {
  return JSON.stringify([
    String(village.districtId),
    String(village.subdistrictId),
    village.lgdCode,
    village.villageName.toLowerCase(),
  ]);
}

function getCategoryKey(category) {
  return category
    ? category.trim().toLowerCase()
    : '';
}

async function seedVillages() {
  const client = await pool.connect();

  let transactionStarted = false;

  try {
    console.log('');
    console.log('====================================');
    console.log('WEST BENGAL VILLAGE IMPORT');
    console.log('====================================');

    // --------------------------------------------------
    // 1. CHECK AND READ GEOJSON
    // --------------------------------------------------

    console.log('Reading village GeoJSON...');

    if (!fs.existsSync(GEOJSON_PATH)) {
      throw new Error(
        `GeoJSON file not found: ${GEOJSON_PATH}`
      );
    }

    const geojson = JSON.parse(
      fs.readFileSync(GEOJSON_PATH, 'utf8')
    );

    if (
      !geojson ||
      !Array.isArray(geojson.features)
    ) {
      throw new Error(
        'Invalid GeoJSON FeatureCollection.'
      );
    }

    console.log(
      `Village features found: ${geojson.features.length}`
    );

    // --------------------------------------------------
    // 2. LOAD DISTRICTS
    // --------------------------------------------------

    const districtResult = await client.query(`
      SELECT id, lgd_code
      FROM app.districts
      WHERE is_active = TRUE
    `);

    const districtMap = new Map();

    for (const district of districtResult.rows) {
      districtMap.set(
        cleanCode(district.lgd_code),
        district.id
      );
    }

    console.log(
      `Districts loaded: ${districtMap.size}`
    );

    // --------------------------------------------------
    // 3. LOAD SUBDISTRICTS
    // --------------------------------------------------

    const subdistrictResult = await client.query(`
      SELECT id, lgd_code, district_id
      FROM app.subdistricts
      WHERE is_active = TRUE
    `);

    const subdistrictMap = new Map();

    for (const subdistrict of subdistrictResult.rows) {
      const key = [
        String(subdistrict.district_id),
        cleanCode(subdistrict.lgd_code),
      ].join(':');

      subdistrictMap.set(key, subdistrict.id);
    }

    console.log(
      `Subdistricts loaded: ${subdistrictMap.size}`
    );

    // --------------------------------------------------
    // 4. PREPARE VALID VILLAGE RECORDS
    // --------------------------------------------------

    let skipped = 0;

    const villages = [];

    for (const feature of geojson.features) {
      const properties = feature.properties || {};

      const districtCode = cleanCode(
        properties.Dist_LGD
      );

      const subdistrictCode = cleanCode(
        properties.Subdis_LGD
      );

      const villageCode = cleanCode(
        properties.Vill_LGD
      );

      const villageName = cleanName(
        properties.Vill_name
      );

      const villageCategory = cleanCategory(
        properties.Vill_Cat
      );

      const districtId = districtMap.get(
        districtCode
      );

      if (
        !districtId ||
        !subdistrictCode ||
        !villageCode ||
        !villageName
      ) {
        skipped++;
        continue;
      }

      const subdistrictKey = [
        String(districtId),
        subdistrictCode,
      ].join(':');

      const subdistrictId = subdistrictMap.get(
        subdistrictKey
      );

      if (!subdistrictId) {
        skipped++;
        continue;
      }

      villages.push({
        lgdCode: villageCode,
        districtId,
        subdistrictId,
        villageName,
        villageCategory,
      });
    }

    console.log(
      `Valid village records: ${villages.length}`
    );

    console.log(
      `Skipped invalid/unmatched records: ${skipped}`
    );

    // --------------------------------------------------
    // 5. REPORT REPEATED LGD CODES
    //
    // Repeated LGD codes are NOT automatically errors.
    // Different villages may share the same code.
    // --------------------------------------------------

    const codeGroups = new Map();

    for (const village of villages) {
      if (!codeGroups.has(village.lgdCode)) {
        codeGroups.set(village.lgdCode, []);
      }

      codeGroups.get(village.lgdCode).push(village);
    }

    const duplicateCodeReport = [];

    for (const [lgdCode, records] of codeGroups) {
      if (records.length > 1) {
        duplicateCodeReport.push({
          lgdCode,
          records: records.map(village => ({
            villageName: village.villageName,
            districtId: String(village.districtId),
            subdistrictId: String(village.subdistrictId),
            villageCategory: village.villageCategory,
          })),
        });
      }
    }

    fs.writeFileSync(
      path.join(
        __dirname,
        'duplicate-village-codes.json'
      ),
      JSON.stringify(
        duplicateCodeReport,
        null,
        2
      ),
      'utf8'
    );

    console.log(
      `Repeated LGD code groups: ${duplicateCodeReport.length}`
    );

    console.log(
      'Saved: duplicate-village-codes.json'
    );

    // --------------------------------------------------
    // 6. REMOVE EXACT DUPLICATES AND CHECK CONFLICTS
    //
    // Natural key:
    // district_id + subdistrict_id + lgd_code + village_name
    //
    // If the same location has different non-empty
    // categories, do not choose one automatically.
    // --------------------------------------------------

    const villageGroups = new Map();

    for (const village of villages) {
      const key = getVillageKey(village);

      if (!villageGroups.has(key)) {
        villageGroups.set(key, {
          village: { ...village },
          categories: new Set(
            village.villageCategory
              ? [getCategoryKey(village.villageCategory)]
              : []
          ),
          duplicateCount: 0,
        });

        continue;
      }

      const group = villageGroups.get(key);

      group.duplicateCount++;

      if (village.villageCategory) {
        group.categories.add(
          getCategoryKey(village.villageCategory)
        );
      }

      // If the first category is missing, use a
      // later non-empty category when available.
      if (
        !group.village.villageCategory &&
        village.villageCategory
      ) {
        group.village.villageCategory =
          village.villageCategory;
      }
    }

    const uniqueVillages = [];

    const duplicateRecordReport = [];

    const conflictingVillageReport = [];

    for (const group of villageGroups.values()) {
      const categoryValues = [
        ...group.categories,
      ];

      if (categoryValues.length > 1) {
        conflictingVillageReport.push({
          lgdCode: group.village.lgdCode,
          districtId: String(
            group.village.districtId
          ),
          subdistrictId: String(
            group.village.subdistrictId
          ),
          villageName: group.village.villageName,
          categories: categoryValues,
          action: 'Skipped for manual verification',
        });

        continue;
      }

      uniqueVillages.push(group.village);

      if (group.duplicateCount > 0) {
        duplicateRecordReport.push({
          lgdCode: group.village.lgdCode,
          districtId: String(
            group.village.districtId
          ),
          subdistrictId: String(
            group.village.subdistrictId
          ),
          villageName: group.village.villageName,
          duplicateOccurrences: group.duplicateCount,
          action: 'Imported once',
        });
      }
    }

    fs.writeFileSync(
      path.join(
        __dirname,
        'duplicate-village-records.json'
      ),
      JSON.stringify(
        duplicateRecordReport,
        null,
        2
      ),
      'utf8'
    );

    fs.writeFileSync(
      path.join(
        __dirname,
        'conflicting-village-records.json'
      ),
      JSON.stringify(
        conflictingVillageReport,
        null,
        2
      ),
      'utf8'
    );

    console.log(
      `Exact duplicate records consolidated: ${duplicateRecordReport.length}`
    );

    console.log(
      `Conflicting location records skipped: ${conflictingVillageReport.length}`
    );

    console.log(
      `Unique villages ready for import: ${uniqueVillages.length}`
    );

    console.log(
      'Saved duplicate and conflict reports.'
    );

    // --------------------------------------------------
    // 7. BEGIN DATABASE TRANSACTION
    // --------------------------------------------------

    await client.query('BEGIN');

    transactionStarted = true;

    // --------------------------------------------------
    // 8. REPLACE OLD UNIQUE CONSTRAINT
    //
    // The old constraint allowed only one record
    // per LGD code. That is too restrictive.
    //
    // The new constraint identifies a village by
    // its district, subdistrict, code and name.
    // --------------------------------------------------

    await client.query(`
      ALTER TABLE app.villages
      DROP CONSTRAINT IF EXISTS villages_lgd_code_key
    `);

    // Also remove the old index if it exists
    // independently of a table constraint.
    await client.query(`
      DROP INDEX IF EXISTS app.villages_lgd_code_key
    `);

    // Recreate the correct constraint on every run.
    await client.query(`
      ALTER TABLE app.villages
      DROP CONSTRAINT IF EXISTS villages_unique_location
    `);

    await client.query(`
      ALTER TABLE app.villages
      ADD CONSTRAINT villages_unique_location
      UNIQUE (
        district_id,
        subdistrict_id,
        lgd_code,
        village_name
      )
    `);

    console.log(
      'Village unique-location constraint updated.'
    );

    // --------------------------------------------------
    // 9. IMPORT VILLAGES IN BATCHES
    // --------------------------------------------------

    let processed = 0;

    let insertedOrUpdated = 0;

    for (
      let start = 0;
      start < uniqueVillages.length;
      start += BATCH_SIZE
    ) {
      const batch = uniqueVillages.slice(
        start,
        start + BATCH_SIZE
      );

      const values = [];

      const placeholders = [];

      batch.forEach((village, index) => {
        const offset = index * 5;

        placeholders.push(
          `(
            $${offset + 1},
            $${offset + 2},
            $${offset + 3},
            $${offset + 4},
            $${offset + 5},
            TRUE
          )`
        );

        values.push(
          village.lgdCode,
          village.districtId,
          village.subdistrictId,
          village.villageName,
          village.villageCategory
        );
      });

      const query = `
        INSERT INTO app.villages (
          lgd_code,
          district_id,
          subdistrict_id,
          village_name,
          village_category,
          is_active
        )
        VALUES ${placeholders.join(', ')}

        ON CONFLICT (
          district_id,
          subdistrict_id,
          lgd_code,
          village_name
        )
        DO UPDATE SET
          village_category = EXCLUDED.village_category,
          is_active = TRUE
      `;

      const result = await client.query(
        query,
        values
      );

      insertedOrUpdated += result.rowCount || 0;

      processed += batch.length;

      console.log(
        `Processed ${processed} / ${uniqueVillages.length} villages`
      );
    }

    // --------------------------------------------------
    // 10. COMMIT TRANSACTION
    // --------------------------------------------------

    await client.query('COMMIT');

    transactionStarted = false;

    // --------------------------------------------------
    // 11. VERIFY DATABASE COUNT
    // --------------------------------------------------

    const countResult = await client.query(`
      SELECT COUNT(*) AS total
      FROM app.villages
      WHERE is_active = TRUE
    `);

    console.log('');

    console.log('====================================');
    console.log('VILLAGE IMPORT COMPLETED');
    console.log('====================================');

    console.log(
      `GeoJSON features: ${geojson.features.length}`
    );

    console.log(
      `Valid source records: ${villages.length}`
    );

    console.log(
      `Skipped invalid/unmatched: ${skipped}`
    );

    console.log(
      `Repeated LGD code groups: ${duplicateCodeReport.length}`
    );

    console.log(
      `Exact duplicate groups consolidated: ${duplicateRecordReport.length}`
    );

    console.log(
      `Conflicting records skipped: ${conflictingVillageReport.length}`
    );

    console.log(
      `Unique villages processed: ${processed}`
    );

    console.log(
      `Inserted/updated rows: ${insertedOrUpdated}`
    );

    console.log(
      `Active villages in database: ${countResult.rows[0].total}`
    );

    console.log('====================================');

    console.log('');
    console.log('Reports created:');
    console.log('- duplicate-village-codes.json');
    console.log('- duplicate-village-records.json');
    console.log('- conflicting-village-records.json');

    console.log('');
    console.log(
      'Review conflicting-village-records.json before treating the village directory as complete.'
    );

  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error(
          'Rollback failed:',
          rollbackError.message
        );
      }
    }

    console.error('');
    console.error('====================================');
    console.error('VILLAGE IMPORT FAILED');
    console.error('====================================');
    console.error(error.message);
    console.error('====================================');

    process.exitCode = 1;

  } finally {
    client.release();
    await pool.end();
  }
}

seedVillages();
