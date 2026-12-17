// =====================================================
// WB POULTRY CARE
// MAIN ADMIN - SECONDARY ADMIN MANAGEMENT API
// =====================================================

const express = require('express');
const bcrypt = require('bcryptjs');

module.exports = function createAdminRoutes(pool, authenticateToken) {
  const router = express.Router();

  // ---------------------------------------------------
  // MAIN ADMIN AUTHORIZATION
  // ---------------------------------------------------

  async function requireMainAdmin(req, res, next) {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required.',
        });
      }

      const result = await pool.query(
        `SELECT id, role, account_status, is_active
         FROM app.users
         WHERE id = $1`,
        [req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'Administrator account not found.',
        });
      }

      const admin = result.rows[0];

      if (
        admin.role !== 'MAIN_ADMIN' ||
        admin.account_status !== 'APPROVED' ||
        admin.is_active !== true
      ) {
        return res.status(403).json({
          success: false,
          message: 'Only an active Main Admin can perform this operation.',
        });
      }

      req.mainAdmin = admin;
      next();
    } catch (error) {
      console.error('Main Admin authorization:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to verify Main Admin permissions.',
      });
    }
  }

  // ---------------------------------------------------
  // VALIDATE DISTRICT IDS
  // ---------------------------------------------------

  function parseDistrictIds(value) {
    if (!Array.isArray(value) || value.length === 0) {
      return null;
    }

    const ids = value.map(Number);

    if (ids.some(id => !Number.isSafeInteger(id) || id <= 0)) {
      return null;
    }

    return [...new Set(ids)];
  }

  async function validateDistricts(client, districtIds) {
    const result = await client.query(
      `SELECT id
       FROM app.districts
       WHERE id = ANY($1::bigint[])
       AND is_active = TRUE`,
      [districtIds]
    );

    return result.rowCount === districtIds.length;
  }

  // ---------------------------------------------------
  // GET ALL ACTIVE DISTRICTS
  // GET /api/admin/districts
  // ---------------------------------------------------

  router.get(
    '/districts',
    authenticateToken,
    requireMainAdmin,
    async (req, res) => {
      try {
        const result = await pool.query(
          `SELECT
             id,
             lgd_code AS "lgdCode",
             district_name AS name
           FROM app.districts
           WHERE is_active = TRUE
           ORDER BY district_name`
        );

        return res.json({
          success: true,
          count: result.rows.length,
          districts: result.rows,
        });
      } catch (error) {
        console.error('District list:', error.message);

        return res.status(500).json({
          success: false,
          message: 'Unable to load districts.',
        });
      }
    }
  );

  // ---------------------------------------------------
  // GET ALL SECONDARY ADMINS
  // GET /api/admin/secondary-admins
  // ---------------------------------------------------

  router.get(
    '/secondary-admins',
    authenticateToken,
    requireMainAdmin,
    async (req, res) => {
      try {
        const result = await pool.query(
          `SELECT
             u.id,
             u.full_name AS "fullName",
             u.mobile,
             u.email,
             u.account_status AS "accountStatus",
             u.is_active AS "isActive",
             u.created_at AS "createdAt",
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', d.id,
                   'lgdCode', d.lgd_code,
                   'name', d.district_name
                 )
                 ORDER BY d.district_name
               ) FILTER (WHERE d.id IS NOT NULL),
               '[]'::json
             ) AS districts
           FROM app.users u
           LEFT JOIN app.admin_district_assignments ada
             ON ada.admin_user_id = u.id
           LEFT JOIN app.districts d
             ON d.id = ada.district_id
           WHERE u.role = 'SECONDARY_ADMIN'
           GROUP BY u.id
           ORDER BY u.created_at DESC`
        );

        return res.json({
          success: true,
          count: result.rows.length,
          secondaryAdmins: result.rows,
        });
      } catch (error) {
        console.error('Secondary Admin list:', error.message);

        return res.status(500).json({
          success: false,
          message: 'Unable to load Secondary Admin accounts.',
        });
      }
    }
  );

  // ---------------------------------------------------
  // CREATE SECONDARY ADMIN
  // POST /api/admin/secondary-admins
  // ---------------------------------------------------

  router.post(
    '/secondary-admins',
    authenticateToken,
    requireMainAdmin,
    async (req, res) => {
      const fullName = String(req.body.fullName || '').trim();
      const mobile = String(req.body.mobile || '').trim();
      const emailValue = String(req.body.email || '').trim().toLowerCase();
      const email = emailValue || null;
      const password = String(req.body.password || '');
      const districtIds = parseDistrictIds(req.body.districtIds);

      if (!fullName || !mobile || !password || !districtIds) {
        return res.status(400).json({
          success: false,
          message: 'Name, mobile, password and at least one district are required.',
        });
      }

      if (fullName.length > 150) {
        return res.status(400).json({
          success: false,
          message: 'Name must not exceed 150 characters.',
        });
      }

      if (!/^[0-9+()\-\s]{7,20}$/.test(mobile)) {
        return res.status(400).json({
          success: false,
          message: 'Enter a valid mobile number.',
        });
      }

      if (password.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Password must contain at least 8 characters.',
        });
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
          success: false,
          message: 'Enter a valid email address.',
        });
      }

      let client;

      try {
        client = await pool.connect();
        await client.query('BEGIN');

        const valid = await validateDistricts(client, districtIds);

        if (!valid) {
          await client.query('ROLLBACK');

          return res.status(400).json({
            success: false,
            message: 'One or more selected districts are invalid.',
          });
        }

        const duplicate = await client.query(
          `SELECT id
           FROM app.users
           WHERE mobile = $1
              OR ($2::text IS NOT NULL AND LOWER(email) = LOWER($2))
           LIMIT 1`,
          [mobile, email]
        );

        if (duplicate.rowCount > 0) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            success: false,
            message: 'Mobile number or email is already registered.',
          });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const inserted = await client.query(
          `INSERT INTO app.users
             (
               full_name,
               mobile,
               email,
               password_hash,
               role,
               account_status,
               is_active
             )
           VALUES
             ($1, $2, $3, $4, 'SECONDARY_ADMIN', 'APPROVED', TRUE)
           RETURNING
             id,
             full_name AS "fullName",
             mobile,
             email,
             role,
             account_status AS "accountStatus",
             is_active AS "isActive"`,
          [fullName, mobile, email, passwordHash]
        );

        const newAdmin = inserted.rows[0];

        for (const districtId of districtIds) {
          await client.query(
            `INSERT INTO app.admin_district_assignments
               (admin_user_id, district_id, assigned_by)
             VALUES ($1, $2, $3)`,
            [newAdmin.id, districtId, req.mainAdmin.id]
          );
        }

        const assigned = await client.query(
          `SELECT
             d.id,
             d.lgd_code AS "lgdCode",
             d.district_name AS name
           FROM app.admin_district_assignments ada
           JOIN app.districts d ON d.id = ada.district_id
           WHERE ada.admin_user_id = $1
           ORDER BY d.district_name`,
          [newAdmin.id]
        );

        await client.query('COMMIT');

        return res.status(201).json({
          success: true,
          message: 'Secondary Admin created successfully.',
          secondaryAdmin: {
            ...newAdmin,
            districts: assigned.rows,
          },
        });
      } catch (error) {
        if (client) {
          try {
            await client.query('ROLLBACK');
          } catch (rollbackError) {
            console.error('Rollback:', rollbackError.message);
          }
        }

        console.error('Create Secondary Admin:', error.message);

        if (error.code === '23505') {
          return res.status(409).json({
            success: false,
            message: 'Duplicate mobile, email or district assignment.',
          });
        }

        return res.status(500).json({
          success: false,
          message: 'Unable to create Secondary Admin.',
        });
      } finally {
        if (client) {
          client.release();
        }
      }
    }
  );
    // ---------------------------------------------------
  // UPDATE SECONDARY ADMIN DISTRICT ASSIGNMENTS
  // PUT /api/admin/secondary-admins/:adminId/districts
  // ---------------------------------------------------

  router.put(
    '/secondary-admins/:adminId/districts',
    authenticateToken,
    requireMainAdmin,
    async (req, res) => {
      const adminId = Number(req.params.adminId);
      const districtIds = parseDistrictIds(req.body.districtIds);

      if (
        !Number.isSafeInteger(adminId) ||
        adminId <= 0 ||
        !districtIds
      ) {
        return res.status(400).json({
          success: false,
          message: 'Valid admin ID and at least one district are required.',
        });
      }

      let client;

      try {
        client = await pool.connect();
        await client.query('BEGIN');

        const target = await client.query(
          `SELECT id
           FROM app.users
           WHERE id = $1
             AND role = 'SECONDARY_ADMIN'
           FOR UPDATE`,
          [adminId]
        );

        if (target.rowCount === 0) {
          await client.query('ROLLBACK');

          return res.status(404).json({
            success: false,
            message: 'Secondary Admin not found.',
          });
        }

        const valid = await validateDistricts(client, districtIds);

        if (!valid) {
          await client.query('ROLLBACK');

          return res.status(400).json({
            success: false,
            message: 'One or more districts are invalid.',
          });
        }

        await client.query(
          `DELETE FROM app.admin_district_assignments
           WHERE admin_user_id = $1`,
          [adminId]
        );

        for (const districtId of districtIds) {
          await client.query(
            `INSERT INTO app.admin_district_assignments
               (admin_user_id, district_id, assigned_by)
             VALUES ($1, $2, $3)`,
            [adminId, districtId, req.mainAdmin.id]
          );
        }

        await client.query('COMMIT');

        return res.json({
          success: true,
          message: 'District assignments updated successfully.',
        });
      } catch (error) {
        if (client) {
          try {
            await client.query('ROLLBACK');
          } catch (rollbackError) {
            console.error('Rollback:', rollbackError.message);
          }
        }

        console.error('District update:', error.message);

        return res.status(500).json({
          success: false,
          message: 'Unable to update district assignments.',
        });
      } finally {
        if (client) {
          client.release();
        }
      }
    }
  );

  // ---------------------------------------------------
  // ACTIVATE OR SUSPEND SECONDARY ADMIN
  // PATCH /api/admin/secondary-admins/:adminId/status
  // ---------------------------------------------------

  router.patch(
    '/secondary-admins/:adminId/status',
    authenticateToken,
    requireMainAdmin,
    async (req, res) => {
      const adminId = Number(req.params.adminId);
      const accountStatus = String(
        req.body.accountStatus || ''
      ).toUpperCase();

      if (
        !Number.isSafeInteger(adminId) ||
        adminId <= 0 ||
        !['APPROVED', 'SUSPENDED'].includes(accountStatus)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Provide a valid ID and APPROVED or SUSPENDED status.',
        });
      }

      try {
        const result = await pool.query(
          `UPDATE app.users
           SET
             account_status = $1,
             is_active = $2,
             updated_at = NOW()
           WHERE id = $3
             AND role = 'SECONDARY_ADMIN'
           RETURNING
             id,
             full_name AS "fullName",
             mobile,
             role,
             account_status AS "accountStatus",
             is_active AS "isActive"`,
          [
            accountStatus,
            accountStatus === 'APPROVED',
            adminId,
          ]
        );

        if (result.rowCount === 0) {
          return res.status(404).json({
            success: false,
            message: 'Secondary Admin not found.',
          });
        }

        return res.json({
          success: true,
          message: 'Secondary Admin status updated.',
          secondaryAdmin: result.rows[0],
        });
      } catch (error) {
        console.error('Status update:', error.message);

        return res.status(500).json({
          success: false,
          message: 'Unable to update account status.',
        });
      }
    }
  );
    // ---------------------------------------------------
  // GET FARM OWNERS AND THEIR FARM DETAILS
  // GET /api/admin/farm-owners
  // ---------------------------------------------------

  router.get(
    '/farm-owners',
    authenticateToken,
    requireMainAdmin,
    async (req, res) => {
      try {
        const result = await pool.query(
          `SELECT
             u.id,
             u.full_name AS "fullName",
             u.mobile,
             u.email,
             u.account_status AS "accountStatus",
             u.is_active AS "isActive",
             u.created_at AS "createdAt",
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', f.id,
                   'farmName', f.farm_name,
                   'districtId', f.district_id,
                   'district', d.district_name,
                   'address', f.address,
                   'villageName', f.village_name,
                   'subdistrictName', f.subdistrict_name,
                   'blockName', f.block_name,
                   'latitude', f.latitude,
                   'longitude', f.longitude
                 )
                 ORDER BY f.farm_name
               ) FILTER (WHERE f.id IS NOT NULL),
               '[]'::json
             ) AS farms
           FROM app.users u
           LEFT JOIN app.farms f ON f.owner_user_id = u.id
           LEFT JOIN app.districts d ON d.id = f.district_id
           WHERE u.role = 'FARM_OWNER'
           GROUP BY u.id
           ORDER BY u.created_at DESC`
        );

        return res.json({
          success: true,
          count: result.rows.length,
          farmOwners: result.rows,
        });
      } catch (error) {
        console.error('Farm Owner list:', error.message);

        return res.status(500).json({
          success: false,
          message: 'Unable to load Farm Owners.',
        });
      }
    }
  );

  // ---------------------------------------------------
  // RETURN ROUTER
  // ---------------------------------------------------

  return router;
};
