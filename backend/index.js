// =====================================================
// WB POULTRY CARE - COMPLETE BACKEND SERVER
// =====================================================
// ADD THESE IMPORTS AT THE TOP OF index.js
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const pool = require('./db');

const app = express();

// =====================================================
// MIDDLEWARE
// =====================================================

app.use(cors());
app.use(express.json());

// =====================================================
// AUTHENTICATION MIDDLEWARE
// =====================================================

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token required.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }
}

// =====================================================
// MAIN ADMIN AUTHORIZATION
// =====================================================

async function requireMainAdmin(req, res, next) {
  try {
    const tokenUserId = req.user?.id;

    if (!tokenUserId) {
      return res.status(401).json({
        success: false,
        message: "User ID missing from authentication token.",
      });
    }

    const result = await pool.query(
      `SELECT id, role, account_status, is_active
       FROM app.users
       WHERE id = $1`,
      [tokenUserId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user not found.",
      });
    }

    const user = result.rows[0];

    if (
      user.role !== "MAIN_ADMIN" ||
      user.account_status !== "APPROVED" ||
      user.is_active !== true
    ) {
      return res.status(403).json({
        success: false,
        message: "Main Admin access denied.",
      });
    }

    req.mainAdmin = user;
    next();
  } catch (error) {
    console.error("Main Admin authorization error:", error);
    return res.status(500).json({
      success: false,
      message: "Main Admin authorization failed.",
    });
  }
}

// =====================================================
// HOME ROUTE
// =====================================================

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'WB POULTRY CARE Backend is running',
  });
});

// =====================================================
// HEALTH CHECK
// =====================================================

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Backend is healthy',
    application: 'WB POULTRY CARE',
  });
});

// =====================================================
// DATABASE CONNECTION TEST
// =====================================================

app.get('/api/db-test', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        current_database() AS database,
        NOW() AS server_time
    `);

    res.status(200).json({
      success: true,
      message: 'PostgreSQL connected successfully!',
      database: result.rows[0].database,
      serverTime: result.rows[0].server_time,
    });
  } catch (error) {
    console.error('Database connection failed:', error.message);

    res.status(500).json({
      success: false,
      message: 'Database connection failed.',
    });
  }
});

// =====================================================
// FARM OWNER REGISTRATION
// =====================================================

app.post('/api/auth/register', async (req, res) => {
  const {
    fullName,
    mobile,
    email,
    password,
    districtId,
    farmName,
    address,
    villageName,
    subdistrictName,
    blockName,
    latitude,
    longitude,
  } = req.body;

  if (
    !fullName ||
    !mobile ||
    !password ||
    !districtId ||
    !farmName ||
    !address
  ) {
    return res.status(400).json({
      success: false,
      message: 'Please provide all required registration details.',
    });
  }

  if (String(password).length < 8) {
    return res.status(400).json({
      success: false,
      message: 'Password must contain at least 8 characters.',
    });
  }

  const parsedDistrictId = Number(districtId);

  if (
    !Number.isInteger(parsedDistrictId) ||
    parsedDistrictId <= 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid district ID.',
    });
  }

  const parsedLatitude =
    latitude === undefined || latitude === null || latitude === ''
      ? null
      : Number(latitude);

  const parsedLongitude =
    longitude === undefined || longitude === null || longitude === ''
      ? null
      : Number(longitude);

  if (
    parsedLatitude !== null &&
    (!Number.isFinite(parsedLatitude) ||
      parsedLatitude < -90 ||
      parsedLatitude > 90)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid latitude.',
    });
  }

  if (
    parsedLongitude !== null &&
    (!Number.isFinite(parsedLongitude) ||
      parsedLongitude < -180 ||
      parsedLongitude > 180)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid longitude.',
    });
  }

  let client;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    const existingUser = await client.query(
      `SELECT id
       FROM app.users
       WHERE mobile = $1`,
      [String(mobile).trim()]
    );

    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');

      return res.status(409).json({
        success: false,
        message: 'This mobile number is already registered.',
      });
    }

    const districtResult = await client.query(
      `SELECT id
       FROM app.districts
       WHERE id = $1`,
      [parsedDistrictId]
    );

    if (districtResult.rows.length === 0) {
      await client.query('ROLLBACK');

      return res.status(400).json({
        success: false,
        message: 'Selected district was not found.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const userResult = await client.query(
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
       VALUES ($1, $2, $3, $4, 'FARM_OWNER', 'PENDING', TRUE)
       RETURNING id, full_name, mobile, email, role, account_status`,
      [
        String(fullName).trim(),
        String(mobile).trim(),
        email ? String(email).trim().toLowerCase() : null,
        passwordHash,
      ]
    );

    const user = userResult.rows[0];

    const farmResult = await client.query(
      `INSERT INTO app.farms
        (
          owner_user_id,
          district_id,
          farm_name,
          address,
          village_name,
          subdistrict_name,
          block_name,
          latitude,
          longitude,
          approval_status
        )
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING')
       RETURNING id, farm_name, district_id, approval_status`,
      [
        user.id,
        parsedDistrictId,
        String(farmName).trim(),
        String(address).trim(),
        villageName || null,
        subdistrictName || null,
        blockName || null,
        parsedLatitude,
        parsedLongitude,
      ]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Registration submitted successfully. Awaiting administrator approval.',
      user,
      farm: farmResult.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK');
    }

    console.error('Registration error:', error.message);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This mobile number or email is already registered.',
      });
    }

    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Invalid district or related database reference.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Registration failed. Please try again.',
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

// =====================================================
// USER LOGIN
// =====================================================

app.post('/api/auth/login', async (req, res) => {
  const identifier = String(
    req.body.identifier || req.body.mobile || req.body.email || ''
  ).trim();
  const password = req.body.password;

  if (!identifier || !password) {
    return res.status(400).json({
      success: false,
      message: 'Mobile number or email and password are required.',
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      success: false,
      message: 'Authentication configuration error.',
    });
  }

  try {
    const result = await pool.query(
      `SELECT
         id,
         full_name,
         mobile,
         email,
         password_hash,
         role,
         account_status,
         is_active
       FROM app.users
       WHERE mobile = $1 OR LOWER(email) = LOWER($1)
       LIMIT 1`,
      [identifier]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid mobile number/email or password.',
      });
    }

    const user = result.rows[0];

    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid mobile number/email or password.',
      });
    }

    if (!user.is_active || user.account_status === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive or suspended.',
      });
    }

    if (user.account_status === 'REJECTED') {
      return res.status(403).json({
        success: false,
        message: 'Your registration has been rejected.',
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d',
      }
    );

    return res.status(200).json({
      success: true,
      message:
        user.account_status === 'PENDING'
          ? 'Login successful. Your registration is awaiting approval.'
          : 'Login successful.',
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        mobile: user.mobile,
        email: user.email,
        role: user.role,
        status:
          user.account_status === 'APPROVED' && user.is_active
            ? 'ACTIVE'
            : user.account_status,
        accountStatus: user.account_status,
        isActive: user.is_active,
      },
    });
  } catch (error) {
    console.error('Login error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.',
    });
  }
});

// GET CURRENT LOGGED-IN USER
// =====================================================

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         full_name,
         mobile,
         email,
         role,
         account_status,
         is_active
       FROM app.users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.json({
      success: true,
      user: result.rows[0],
    });
  } catch (error) {
    console.error('User lookup error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve user information.',
    });
  }
});

// =====================================================
// LOCATION API - DISTRICTS
// =====================================================

app.get('/api/locations/districts', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        lgd_code AS "lgdCode",
        district_name AS name
      FROM app.districts
      WHERE is_active = TRUE
      ORDER BY district_name ASC
    `);

    return res.json({
      success: true,
      count: result.rows.length,
      districts: result.rows,
    });
  } catch (error) {
    console.error('District list error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to load districts.',
    });
  }
});

// =====================================================
// LOCATION API - SUBDISTRICTS
// =====================================================

app.get(
  '/api/locations/districts/:districtId/subdistricts',
  async (req, res) => {
    const districtId = Number(req.params.districtId);

    if (!Number.isInteger(districtId) || districtId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid district ID.',
      });
    }

    try {
      const districtResult = await pool.query(
        `SELECT id
         FROM app.districts
         WHERE id = $1 AND is_active = TRUE`,
        [districtId]
      );

      if (districtResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'District not found.',
        });
      }

      const result = await pool.query(
        `SELECT
           id,
           lgd_code AS "lgdCode",
           district_id AS "districtId",
           subdistrict_name AS name
         FROM app.subdistricts
         WHERE district_id = $1
           AND is_active = TRUE
         ORDER BY subdistrict_name ASC`,
        [districtId]
      );

      return res.json({
        success: true,
        districtId,
        count: result.rows.length,
        subdistricts: result.rows,
      });
    } catch (error) {
      console.error('Subdistrict list error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load subdistricts.',
      });
    }
  }
);

// =====================================================
// LOCATION API - VILLAGES
// =====================================================

app.get(
  '/api/locations/subdistricts/:subdistrictId/villages',
  async (req, res) => {
    const subdistrictId = Number(req.params.subdistrictId);

    if (!Number.isInteger(subdistrictId) || subdistrictId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid subdistrict ID.',
      });
    }

    try {
      const subdistrictResult = await pool.query(
        `SELECT id, district_id
         FROM app.subdistricts
         WHERE id = $1
           AND is_active = TRUE`,
        [subdistrictId]
      );

      if (subdistrictResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Subdistrict not found.',
        });
      }

      const result = await pool.query(
        `SELECT
           id,
           lgd_code AS "lgdCode",
           district_id AS "districtId",
           subdistrict_id AS "subdistrictId",
           village_name AS name,
           village_category AS category
         FROM app.villages
         WHERE subdistrict_id = $1
           AND is_active = TRUE
         ORDER BY village_name ASC`,
        [subdistrictId]
      );

      return res.json({
        success: true,
        districtId: subdistrictResult.rows[0].district_id,
        subdistrictId,
        count: result.rows.length,
        villages: result.rows,
      });
    } catch (error) {
      console.error('Village list error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load villages.',
      });
    }
  }
);

// =====================================================
// SECONDARY ADMIN DISTRICT ASSIGNMENT TABLE
// =====================================================

async function ensureAdminAssignmentTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app.admin_district_assignments (
      id BIGSERIAL PRIMARY KEY,
      admin_user_id BIGINT NOT NULL
        REFERENCES app.users(id) ON DELETE CASCADE,
      district_id BIGINT NOT NULL
        REFERENCES app.districts(id),
      assigned_by BIGINT NOT NULL
        REFERENCES app.users(id),
      assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (admin_user_id, district_id)
    )
  `);
}

// =====================================================
// MAIN ADMIN - GET DISTRICTS
// GET /api/admin/districts
// =====================================================

app.get(
  '/api/admin/districts',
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
      console.error('Admin district list:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load districts.',
      });
    }
  }
);

// =====================================================
// MAIN ADMIN - CREATE SECONDARY ADMIN
// POST /api/admin/secondary-admins
// =====================================================

app.post(
  '/api/admin/secondary-admins',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {
    const fullName = String(req.body.fullName || '').trim();
    const mobile = String(req.body.mobile || '').trim();
    const emailInput = String(req.body.email || '').trim().toLowerCase();
    const email = emailInput || null;
    const password = String(req.body.password || '');

    const rawDistrictIds = req.body.districtIds;

    if (
      !fullName ||
      !mobile ||
      !password ||
      !Array.isArray(rawDistrictIds) ||
      rawDistrictIds.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Name, mobile, password and at least one district are required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters.',
      });
    }

    if (!/^[0-9+()\-\s]{7,20}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid mobile number.',
      });
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid email address.',
      });
    }

    const districtIds = [...new Set(rawDistrictIds.map(Number))];

    if (
      districtIds.some(
        id => !Number.isSafeInteger(id) || id <= 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid district selection.',
      });
    }

    let client;

    try {
      await ensureAdminAssignmentTable();

      client = await pool.connect();
      await client.query('BEGIN');

      const districtResult = await client.query(
        `SELECT id
         FROM app.districts
         WHERE id = ANY($1::bigint[])
           AND is_active = TRUE`,
        [districtIds]
      );

      if (districtResult.rowCount !== districtIds.length) {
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

      await client.query('COMMIT');

      return res.status(201).json({
        success: true,
        message: 'Secondary Admin created successfully.',
        secondaryAdmin: {
          ...newAdmin,
          districtIds,
        },
      });
    } catch (error) {
      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error('Rollback error:', rollbackError.message);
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

// =====================================================
// MAIN ADMIN - LIST SECONDARY ADMINS
// GET /api/admin/secondary-admins
// =====================================================

app.get(
  '/api/admin/secondary-admins',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {
    try {
      await ensureAdminAssignmentTable();

      const result = await pool.query(
        `SELECT
           u.id,
           u.full_name AS "fullName",
           u.mobile,
           u.email,
           u.role,
           u.account_status AS "accountStatus",
           u.is_active AS "isActive",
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
         ORDER BY u.full_name`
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

// =====================================================
// MAIN ADMIN - UPDATE DISTRICT ASSIGNMENTS
// PUT /api/admin/secondary-admins/:adminId/districts
// =====================================================

app.put(
  '/api/admin/secondary-admins/:adminId/districts',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {
    const adminId = Number(req.params.adminId);
    const rawDistrictIds = req.body.districtIds;

    if (
      !Number.isSafeInteger(adminId) ||
      adminId <= 0 ||
      !Array.isArray(rawDistrictIds) ||
      rawDistrictIds.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid admin ID and at least one district are required.',
      });
    }

    const districtIds = [...new Set(rawDistrictIds.map(Number))];

    if (
      districtIds.some(
        id => !Number.isSafeInteger(id) || id <= 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid district selection.',
      });
    }

    let client;

    try {
      await ensureAdminAssignmentTable();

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

      const validDistricts = await client.query(
        `SELECT id
         FROM app.districts
         WHERE id = ANY($1::bigint[])
           AND is_active = TRUE`,
        [districtIds]
      );

      if (validDistricts.rowCount !== districtIds.length) {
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
          console.error('Rollback error:', rollbackError.message);
        }
      }

      console.error('District assignment update:', error.message);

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

// =====================================================
// MAIN ADMIN - ACTIVATE OR SUSPEND SECONDARY ADMIN
// PATCH /api/admin/secondary-admins/:adminId/status
// =====================================================

app.patch(
  '/api/admin/secondary-admins/:adminId/status',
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
           is_active = $2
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
        message: 'Secondary Admin status updated successfully.',
        secondaryAdmin: result.rows[0],
      });
    } catch (error) {
      console.error('Secondary Admin status update:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to update Secondary Admin status.',
      });
    }
  }
);

// =====================================================
// MAIN ADMIN - VIEW PENDING FARM REGISTRATIONS
// GET /api/admin/pending-registrations
// =====================================================

app.get(
  '/api/admin/pending-registrations',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          f.id AS "farmId",
          f.owner_user_id AS "ownerUserId",
          u.full_name AS "ownerName",
          u.mobile AS "ownerMobile",
          u.email AS "ownerEmail",
          f.farm_name AS "farmName",
          f.address,
          f.district_id AS "districtId",
          d.district_name AS "districtName",
          f.subdistrict_name AS "subdistrictName",
          f.village_name AS "villageName",
          f.block_name AS "blockName",
          f.latitude,
          f.longitude,
          f.approval_status AS "approvalStatus",
          u.account_status AS "accountStatus"
        FROM app.farms f
        INNER JOIN app.users u
          ON u.id = f.owner_user_id
        LEFT JOIN app.districts d
          ON d.id = f.district_id
        WHERE f.approval_status = 'PENDING'
        ORDER BY f.id DESC
      `);

      return res.json({
        success: true,
        count: result.rows.length,
        registrations: result.rows
      });

    } catch (error) {
      console.error('Pending registrations error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load pending registrations.'
      });
    }
  }
);



// =====================================================
// MAIN ADMIN - APPROVE OR REJECT FARM REGISTRATION
// PATCH /api/admin/farms/:farmId/approval
// =====================================================

app.patch(
  '/api/admin/farms/:farmId/approval',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {

    const farmId = Number(req.params.farmId);

    const decision = String(
      req.body.decision || ''
    ).toUpperCase();

    if (
      !Number.isSafeInteger(farmId) ||
      farmId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid farm ID.'
      });
    }

    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be APPROVED or REJECTED.'
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query('BEGIN');

      // Find and lock the farm record.
      const farmResult = await client.query(
        `
          SELECT
            id,
            owner_user_id,
            approval_status
          FROM app.farms
          WHERE id = $1
          FOR UPDATE
        `,
        [farmId]
      );

      if (farmResult.rowCount === 0) {
        await client.query('ROLLBACK');

        return res.status(404).json({
          success: false,
          message: 'Farm registration not found.'
        });
      }

      const farm = farmResult.rows[0];

      // Only pending registrations can be reviewed.
      if (farm.approval_status !== 'PENDING') {
        await client.query('ROLLBACK');

        return res.status(409).json({
          success: false,
          message: 'This farm registration has already been reviewed.'
        });
      }

      // Lock the associated owner account.
      const ownerResult = await client.query(
        `
          SELECT id, role
          FROM app.users
          WHERE id = $1
          FOR UPDATE
        `,
        [farm.owner_user_id]
      );

      if (
        ownerResult.rowCount === 0 ||
        ownerResult.rows[0].role !== 'FARM_OWNER'
      ) {
        await client.query('ROLLBACK');

        return res.status(409).json({
          success: false,
          message: 'Associated farm-owner account was not found.'
        });
      }

      // Update farm approval status.
      await client.query(
        `
          UPDATE app.farms
          SET approval_status = $1
          WHERE id = $2
        `,
        [decision, farmId]
      );

      // Update corresponding owner account status.
      await client.query(
        `
          UPDATE app.users
          SET account_status = $1
          WHERE id = $2
        `,
        [decision, farm.owner_user_id]
      );

      await client.query('COMMIT');

      return res.json({
        success: true,
        message:
          decision === 'APPROVED'
            ? 'Farm registration approved successfully.'
            : 'Farm registration rejected successfully.',
        farmId,
        ownerUserId: farm.owner_user_id,
        approvalStatus: decision,
        accountStatus: decision
      });

    } catch (error) {

      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error('Rollback error:', rollbackError.message);
        }
      }

      console.error('Farm approval error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to update farm registration.'
      });

    } finally {
      if (client) {
        client.release();
      }
    }
  }
);

// =====================================================
// SECONDARY ADMIN AUTHORIZATION
// =====================================================

async function requireSecondaryAdmin(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, full_name, mobile, role, account_status, is_active
       FROM app.users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Secondary Admin account not found.',
      });
    }

    const admin = result.rows[0];

    if (
      admin.role !== 'SECONDARY_ADMIN' ||
      admin.account_status !== 'APPROVED' ||
      admin.is_active !== true
    ) {
      return res.status(403).json({
        success: false,
        message: 'Your Secondary Admin account is not active.',
      });
    }

    req.secondaryAdmin = admin;
    next();

  } catch (error) {
    console.error('Secondary Admin authorization:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify Secondary Admin permissions.',
    });
  }
}


// =====================================================
// GET SECONDARY ADMIN ASSIGNED DISTRICTS
// GET /api/secondary-admin/assigned-districts
// =====================================================

app.get(
  '/api/secondary-admin/assigned-districts',
  authenticateToken,
  requireSecondaryAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           d.id,
           d.lgd_code AS "lgdCode",
           d.district_name AS name,
           ada.assigned_at AS "assignedAt"
         FROM app.admin_district_assignments ada
         INNER JOIN app.districts d
           ON d.id = ada.district_id
         WHERE ada.admin_user_id = $1
           AND d.is_active = TRUE
         ORDER BY d.district_name`,
        [req.secondaryAdmin.id]
      );

      return res.json({
        success: true,
        count: result.rows.length,
        districts: result.rows,
      });

    } catch (error) {
      console.error('Assigned districts:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load assigned districts.',
      });
    }
  }
);


// =====================================================
// GET PENDING FARM REGISTRATIONS
// GET /api/secondary-admin/pending-registrations
// Only assigned districts are visible.
// =====================================================

app.get(
  '/api/secondary-admin/pending-registrations',
  authenticateToken,
  requireSecondaryAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           f.id AS "farmId",
           f.owner_user_id AS "ownerUserId",
           u.full_name AS "ownerName",
           u.mobile AS "ownerMobile",
           u.email AS "ownerEmail",
           f.farm_name AS "farmName",
           f.address,
           f.district_id AS "districtId",
           d.district_name AS "districtName",
           f.subdistrict_name AS "subdistrictName",
           f.village_name AS "villageName",
           f.block_name AS "blockName",
           f.latitude,
           f.longitude,
           f.approval_status AS "approvalStatus",
           u.account_status AS "accountStatus"
         FROM app.farms f
         INNER JOIN app.users u
           ON u.id = f.owner_user_id
         INNER JOIN app.districts d
           ON d.id = f.district_id
         INNER JOIN app.admin_district_assignments ada
           ON ada.district_id = f.district_id
          AND ada.admin_user_id = $1
         WHERE f.approval_status = 'PENDING'
         ORDER BY f.id DESC`,
        [req.secondaryAdmin.id]
      );

      return res.json({
        success: true,
        count: result.rows.length,
        registrations: result.rows,
      });

    } catch (error) {
      console.error('Secondary Admin pending registrations:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load pending farm registrations.',
      });
    }
  }
);


// =====================================================
// GET APPROVED FARMS IN ASSIGNED DISTRICTS
// GET /api/secondary-admin/farms
// =====================================================

app.get(
  '/api/secondary-admin/farms',
  authenticateToken,
  requireSecondaryAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           f.id AS "farmId",
           f.owner_user_id AS "ownerUserId",
           u.full_name AS "ownerName",
           u.mobile AS "ownerMobile",
           f.farm_name AS "farmName",
           f.address,
           f.district_id AS "districtId",
           d.district_name AS "districtName",
           f.subdistrict_name AS "subdistrictName",
           f.village_name AS "villageName",
           f.block_name AS "blockName",
           f.latitude,
           f.longitude,
           f.approval_status AS "approvalStatus"
         FROM app.farms f
         INNER JOIN app.users u
           ON u.id = f.owner_user_id
         INNER JOIN app.districts d
           ON d.id = f.district_id
         INNER JOIN app.admin_district_assignments ada
           ON ada.district_id = f.district_id
          AND ada.admin_user_id = $1
         WHERE f.approval_status = 'APPROVED'
         ORDER BY f.id DESC`,
        [req.secondaryAdmin.id]
      );

      return res.json({
        success: true,
        count: result.rows.length,
        farms: result.rows,
      });

    } catch (error) {
      console.error('Secondary Admin farm monitoring:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load farms.',
      });
    }
  }
);


// =====================================================
// SECONDARY ADMIN APPROVE OR REJECT FARM REGISTRATION
// PATCH /api/secondary-admin/farms/:farmId/approval
// Only farms in assigned districts can be reviewed.
// =====================================================

app.patch(
  '/api/secondary-admin/farms/:farmId/approval',
  authenticateToken,
  requireSecondaryAdmin,
  async (req, res) => {
    const farmId = Number(req.params.farmId);

    const decision = String(
      req.body.decision || ''
    ).toUpperCase();

    if (!Number.isSafeInteger(farmId) || farmId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid farm ID.',
      });
    }

    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be APPROVED or REJECTED.',
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query('BEGIN');

      // Verify that the farm belongs to an assigned district.
      const farmResult = await client.query(
        `SELECT
           f.id,
           f.owner_user_id,
           f.approval_status
         FROM app.farms f
         INNER JOIN app.admin_district_assignments ada
           ON ada.district_id = f.district_id
         WHERE f.id = $1
           AND ada.admin_user_id = $2
         FOR UPDATE OF f`,
        [farmId, req.secondaryAdmin.id]
      );

      if (farmResult.rowCount === 0) {
        await client.query('ROLLBACK');

        return res.status(404).json({
          success: false,
          message: 'Farm not found in your assigned districts.',
        });
      }

      const farm = farmResult.rows[0];

      if (farm.approval_status !== 'PENDING') {
        await client.query('ROLLBACK');

        return res.status(409).json({
          success: false,
          message: 'This registration has already been reviewed.',
        });
      }

      // Verify the farm owner.
      const ownerResult = await client.query(
        `SELECT id, role
         FROM app.users
         WHERE id = $1
         FOR UPDATE`,
        [farm.owner_user_id]
      );

      if (
        ownerResult.rowCount === 0 ||
        ownerResult.rows[0].role !== 'FARM_OWNER'
      ) {
        await client.query('ROLLBACK');

        return res.status(409).json({
          success: false,
          message: 'Associated farm-owner account was not found.',
        });
      }

      // Update farm approval.
      await client.query(
        `UPDATE app.farms
         SET approval_status = $1
         WHERE id = $2`,
        [decision, farmId]
      );

      // Update the owner's account status.
      await client.query(
        `UPDATE app.users
         SET account_status = $1
         WHERE id = $2`,
        [decision, farm.owner_user_id]
      );

      await client.query('COMMIT');

      return res.json({
        success: true,
        message:
          decision === 'APPROVED'
            ? 'Farm registration approved successfully.'
            : 'Farm registration rejected successfully.',
        farmId,
        approvalStatus: decision,
        accountStatus: decision,
      });

    } catch (error) {
      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error('Rollback error:', rollbackError.message);
        }
      }

      console.error('Secondary Admin farm approval:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to update farm registration.',
      });

    } finally {
      if (client) {
        client.release();
      }
    }
  }
);
// =====================================================
// FARM OWNER DASHBOARD API
// GET /api/farm-owner/dashboard
// =====================================================

app.get(
  '/api/farm-owner/dashboard',
  authenticateToken,
  async (req, res) => {
    try {
      // Verify that the logged-in user is a Farm Owner.
      const userResult = await pool.query(
        `SELECT id, role, account_status, is_active
         FROM app.users
         WHERE id = $1`,
        [req.user.id]
      );

      if (userResult.rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'User account not found.',
        });
      }

      const user = userResult.rows[0];

      if (
        user.role !== 'FARM_OWNER' ||
        user.account_status !== 'APPROVED' ||
        user.is_active !== true
      ) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. An active approved Farm Owner is required.',
        });
      }

      // Get farms belonging ONLY to the authenticated owner.
      const farmsResult = await pool.query(
        `SELECT
            id,
            farm_name,
            address,
            village_name,
            subdistrict_name,
            block_name,
            approval_status
         FROM app.farms
         WHERE owner_user_id = $1
         ORDER BY id`,
        [req.user.id]
      );

      const farms = farmsResult.rows;

      if (farms.length === 0) {
        return res.json({
          success: true,
          data: {
            farms: [],
            overview: {
              totalBirds: 0,
              activeBatches: 0,
              todayMortality: 0,
              todayEggProduction: 0,
            },
            monitoring: null,
            safety: null,
          },
        });
      }

      const farmIds = farms.map(farm => farm.id);

      // Farm overview.
      const overviewResult = await pool.query(
        `
        SELECT
          COALESCE(
            SUM(
              CASE
                WHEN UPPER(COALESCE(b.batch_status, '')) = 'ACTIVE'
                THEN COALESCE(b.bird_count, 0)
                ELSE 0
              END
            ),
            0
          ) AS total_birds,

          COUNT(b.id) FILTER (
            WHERE UPPER(COALESCE(b.batch_status, '')) = 'ACTIVE'
          ) AS active_batches

        FROM app.poultry_batches b
        WHERE b.farm_id = ANY($1)
        `,
        [farmIds]
      );

      // Today's reports.
      const dailyResult = await pool.query(
        `
        SELECT
          COALESCE(SUM(mortality_count), 0) AS today_mortality,
          COALESCE(SUM(egg_production_count), 0) AS today_egg_production
        FROM app.daily_farm_reports
        WHERE farm_id = ANY($1)
          AND report_date = CURRENT_DATE
        `,
        [farmIds]
      );

      // Latest environmental reading across the owner's farms.
      const monitoringResult = await pool.query(
        `
        SELECT
          farm_id,
          temperature_c,
          humidity_percent,
          ammonia_ppm,
          carbon_dioxide_ppm,
          methane_ppm,
          average_weight_kg,
          mortality_count,
          feed_consumption_kg,
          water_consumption_litres,
          egg_production_count,
          recorded_at
        FROM app.environmental_readings
        WHERE farm_id = ANY($1)
        ORDER BY recorded_at DESC
        LIMIT 1
        `,
        [farmIds]
      );

      // Latest safety-zone assessment.
      const safetyResult = await pool.query(
        `
        SELECT
          farm_id,
          zone,
          risk_score,
          explanation,
          assessed_at
        FROM app.safety_zone_assessments
        WHERE farm_id = ANY($1)
        ORDER BY assessed_at DESC
        LIMIT 1
        `,
        [farmIds]
      );

      const overview = overviewResult.rows[0];
      const daily = dailyResult.rows[0];

      return res.json({
        success: true,
        data: {
          farms,

          overview: {
            totalBirds: Number(overview.total_birds || 0),
            activeBatches: Number(overview.active_batches || 0),
            todayMortality: Number(daily.today_mortality || 0),
            todayEggProduction: Number(
              daily.today_egg_production || 0
            ),
          },

          monitoring: monitoringResult.rows[0] || null,

          safety: safetyResult.rows[0] || null,
        },
      });

    } catch (error) {
      console.error('Farm Owner Dashboard error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to load Farm Owner Dashboard data.',
      });
    }
  }
);
// =====================================================
// FARM OWNER - POULTRY BATCH MANAGEMENT API
// =====================================================

// GET: List farms and batches belonging to logged-in owner
app.get(
  "/api/farm-owner/batches",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = req.user.id;

      const ownerCheck = await pool.query(
        `SELECT id, role, account_status, is_active
         FROM app.users
         WHERE id = $1`,
        [ownerId]
      );

      if (
        ownerCheck.rows.length === 0 ||
        ownerCheck.rows[0].role !== "FARM_OWNER" ||
        ownerCheck.rows[0].account_status !== "APPROVED" ||
        ownerCheck.rows[0].is_active !== true
      ) {
        return res.status(403).json({
          success: false,
          message: "Farm Owner access denied."
        });
      }

      const farmsResult = await pool.query(
        `SELECT id, farm_name
         FROM app.farms
         WHERE owner_user_id = $1
         ORDER BY id`,
        [ownerId]
      );

      const batchesResult = await pool.query(
        `SELECT
            b.id,
            b.farm_id,
            f.farm_name,
            b.batch_name,
            b.bird_type,
            b.bird_count,
            b.placement_date,
            b.bird_age_days,
            b.housing_type,
            b.batch_status,
            b.created_at
         FROM app.poultry_batches b
         INNER JOIN app.farms f ON f.id = b.farm_id
         WHERE f.owner_user_id = $1
         ORDER BY b.created_at DESC`,
        [ownerId]
      );

      return res.json({
        success: true,
        data: {
          farms: farmsResult.rows,
          batches: batchesResult.rows
        }
      });
    } catch (error) {
      console.error("Owner batches fetch error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to load poultry batches."
      });
    }
  }
);

// POST: Add a new poultry batch
app.post(
  "/api/farm-owner/batches",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = req.user.id;

      const {
        farm_id,
        batch_name,
        bird_type,
        bird_count,
        placement_date,
        housing_type
      } = req.body;

      const ownerCheck = await pool.query(
        `SELECT id, role, account_status, is_active
         FROM app.users
         WHERE id = $1`,
        [ownerId]
      );

      if (
        ownerCheck.rows.length === 0 ||
        ownerCheck.rows[0].role !== "FARM_OWNER" ||
        ownerCheck.rows[0].account_status !== "APPROVED" ||
        ownerCheck.rows[0].is_active !== true
      ) {
        return res.status(403).json({
          success: false,
          message: "Farm Owner access denied."
        });
      }

      if (
        !farm_id ||
        !batch_name?.trim() ||
        !bird_type?.trim() ||
        !bird_count ||
        !placement_date
      ) {
        return res.status(400).json({
          success: false,
          message: "Please fill all required fields."
        });
      }

      const count = Number(bird_count);

      if (!Number.isInteger(count) || count <= 0) {
        return res.status(400).json({
          success: false,
          message: "Bird count must be a positive whole number."
        });
      }

      // Verify the farm belongs to this authenticated owner.
      const farmCheck = await pool.query(
        `SELECT id
         FROM app.farms
         WHERE id = $1 AND owner_user_id = $2`,
        [farm_id, ownerId]
      );

      if (farmCheck.rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: "You do not have access to this farm."
        });
      }

      const result = await pool.query(
        `INSERT INTO app.poultry_batches
          (
            farm_id,
            batch_name,
            bird_type,
            bird_count,
            placement_date,
            housing_type,
            batch_status
          )
         VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
         RETURNING *`,
        [
          farm_id,
          batch_name.trim(),
          bird_type.trim(),
          count,
          placement_date,
          housing_type || null
        ]
      );

      return res.status(201).json({
        success: true,
        message: "Poultry batch added successfully.",
        data: result.rows[0]
      });
    } catch (error) {
      console.error("Owner batch creation error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create poultry batch."
      });
    }
  }
);

/* =====================================================
   DAILY FARM REPORT API
   POST /api/farm-owner/daily-report
===================================================== */

app.post(
  '/api/farm-owner/daily-report',
  authenticateToken,
  async (req, res) => {
    try {
      const userResult = await pool.query(
        `SELECT id, role, account_status, is_active
         FROM app.users
         WHERE id = $1`,
        [req.user.id]
      );

      const user = userResult.rows[0];

      if (
        !user ||
        user.role !== 'FARM_OWNER' ||
        user.account_status !== 'APPROVED' ||
        user.is_active !== true
      ) {
        return res.status(403).json({
          success: false,
          message: 'Approved Farm Owner access required.',
        });
      }

      const {
        farm_id,
        batch_id,
        report_date,
        mortality_count,
        feed_consumption_kg,
        water_consumption_litres,
        average_weight_kg,
        egg_production_count,
      } = req.body;

      if (!farm_id || !batch_id || !report_date) {
        return res.status(400).json({
          success: false,
          message: 'Farm, batch and report date are required.',
        });
      }

      // Verify farm ownership and batch membership.
      const batchResult = await pool.query(
        `SELECT b.id, b.farm_id
         FROM app.poultry_batches b
         INNER JOIN app.farms f ON f.id = b.farm_id
         WHERE b.id = $1
           AND b.farm_id = $2
           AND f.owner_user_id = $3`,
        [batch_id, farm_id, req.user.id]
      );

      if (batchResult.rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'Invalid farm or batch access.',
        });
      }

      const result = await pool.query(
        `INSERT INTO app.daily_farm_reports
        (
          farm_id,
          batch_id,
          report_date,
          mortality_count,
          feed_consumption_kg,
          water_consumption_litres,
          average_weight_kg,
          egg_production_count
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        RETURNING *`,
        [
          farm_id,
          batch_id,
          report_date,
          mortality_count || 0,
          feed_consumption_kg || 0,
          water_consumption_litres || 0,
          average_weight_kg || null,
          egg_production_count || 0,
        ]
      );

      return res.status(201).json({
        success: true,
        message: 'Daily farm report saved successfully.',
        data: result.rows[0],
      });

    } catch (error) {
      console.error('Daily report error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to save daily farm report.',
      });
    }
  }
);


/* =====================================================
   FARM MONITORING API

   POST /api/farm-owner/farm-monitoring
===================================================== */

app.post(
  '/api/farm-owner/farm-monitoring',
  authenticateToken,
  async (req, res) => {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const userResult = await client.query(
        `SELECT id, role, account_status, is_active
         FROM app.users
         WHERE id = $1`,
        [req.user.id]
      );

      const user = userResult.rows[0];

      if (
        !user ||
        user.role !== 'FARM_OWNER' ||
        user.account_status !== 'APPROVED' ||
        user.is_active !== true
      ) {
        await client.query('ROLLBACK');

        return res.status(403).json({
          success: false,
          message: 'Approved Farm Owner access required.',
        });
      }

      const {
        farm_id,
        batch_id,
        zone_name,
        report_date,
        placement_date,
        bird_age_days,
        temperature_c,
        humidity_percent,
        ammonia_ppm,
        carbon_dioxide_ppm,
        methane_ppm,
        average_weight_kg,
        mortality_count,
        mortality_rate,
        expected_weight_kg,
        growth_score,
        condition_score,
        zone_score,
        notes,
      } = req.body;

      if (!farm_id) {
        await client.query('ROLLBACK');

        return res.status(400).json({
          success: false,
          message: 'Farm ID is required.',
        });
      }

      const farmResult = await client.query(
        `SELECT id
         FROM app.farms
         WHERE id = $1
           AND owner_user_id = $2`,
        [farm_id, req.user.id]
      );

      if (farmResult.rows.length === 0) {
        await client.query('ROLLBACK');

        return res.status(403).json({
          success: false,
          message: 'Farm access denied.',
        });
      }

      if (batch_id) {
        const batchResult = await client.query(
          `SELECT id
           FROM app.poultry_batches
           WHERE id = $1
             AND farm_id = $2`,
          [batch_id, farm_id]
        );

        if (batchResult.rows.length === 0) {
          await client.query('ROLLBACK');

          return res.status(400).json({
            success: false,
            message: 'Invalid batch for selected farm.',
          });
        }
      }

      /* -----------------------------------------
         1. SAVE SENSOR DATA
      ----------------------------------------- */

      await client.query(
        `INSERT INTO app.environmental_readings
        (
          farm_id,
          batch_id,
          temperature_c,
          humidity_percent,
          ammonia_ppm,
          carbon_dioxide_ppm,
          methane_ppm,
          average_weight_kg,
          notes,
          reading_source,
          recorded_at
        )
        VALUES
        (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,
          'OWNER_ENTERED',
          NOW()
        )`,
        [
          farm_id,
          batch_id || null,
          temperature_c ?? null,
          humidity_percent ?? null,
          ammonia_ppm ?? null,
          carbon_dioxide_ppm ?? null,
          methane_ppm ?? null,
          average_weight_kg ?? null,
          notes || null,
        ]
      );

      /* -----------------------------------------
         2. SAVE FULL FARM MONITORING REPORT
      ----------------------------------------- */

      const reportResult = await client.query(
        `INSERT INTO app.farm_monitoring_reports
        (
          farm_id,
          batch_id,
          zone_name,
          report_date,
          placement_date,
          bird_age_days,
          dead_birds,
          expected_weight_kg,
          average_weight_kg,
          growth_score,
          condition_score,
          zone_score,
          notes
        )
        VALUES
        (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13
        )
        RETURNING *`,
        [
          farm_id,
          batch_id || null,
          zone_name || 'Unnamed Zone',
          report_date || null,
          placement_date || null,
          bird_age_days ?? null,
          mortality_count ?? 0,
          expected_weight_kg ?? null,
          average_weight_kg ?? null,
          growth_score ?? null,
          condition_score ?? null,
          zone_score ?? null,
          notes || null,
        ]
      );

      await client.query('COMMIT');

      return res.status(201).json({
        success: true,
        message: 'Farm monitoring report saved successfully.',
        data: reportResult.rows[0],
      });

    } catch (error) {
      await client.query('ROLLBACK');

      console.error('Farm monitoring error:', error);

      return res.status(500).json({
        success: false,
        message: error.message || 'Unable to save farm monitoring data.',
      });

    } finally {
      client.release();
    }
  }
);
    

/* =====================================================
   FARM ALERTS & INSTRUCTIONS API
   GET /api/farm-owner/alerts
===================================================== */

app.get(
  '/api/farm-owner/alerts',
  authenticateToken,
  async (req, res) => {
    try {
      const userResult = await pool.query(
        `SELECT id, role, account_status, is_active
         FROM app.users
         WHERE id = $1`,
        [req.user.id]
      );

      const user = userResult.rows[0];

      if (
        !user ||
        user.role !== 'FARM_OWNER' ||
        user.account_status !== 'APPROVED' ||
        user.is_active !== true
      ) {
        return res.status(403).json({
          success: false,
          message: 'Approved Farm Owner access required.',
        });
      }

      const farmsResult = await pool.query(
        `SELECT id, farm_name
         FROM app.farms
         WHERE owner_user_id = $1`,
        [req.user.id]
      );

      return res.status(200).json({
        success: true,
        data: {
          farms: farmsResult.rows,
          alerts: [],
          instructions: [],
          message: 'Alerts API connected. Database alert records will be displayed once the communication table is connected.',
        },
      });

    } catch (error) {
      console.error('Farm alerts error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to load farm alerts.',
      });
    }
  }
);


 // =====================================================
// MAIN ADMIN - VIEW FARM OWNERS
// GET /api/admin/farm-owners
// =====================================================

app.get(
  '/api/admin/farm-owners',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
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
        LEFT JOIN app.farms f
          ON f.owner_user_id = u.id
        LEFT JOIN app.districts d
          ON d.id = f.district_id
        WHERE u.role = 'FARM_OWNER'
        GROUP BY u.id
        ORDER BY u.created_at DESC
      `);

      return res.json({
        success: true,
        count: result.rows.length,
        farmOwners: result.rows
      });

    } catch (error) {
      console.error('Farm Owners error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load Farm Owners.'
      });
    }
  }
);
// =====================================================
// MAIN ADMIN - REAL FARM MAP DATA
// GET /api/admin/map-farms
// =====================================================
app.get(
  '/api/admin/map-farms',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          f.id,
          f.farm_name AS "farmName",
          d.district_name AS district,
          f.address,
          f.village_name AS "villageName",
          f.subdistrict_name AS "subdistrictName",
          f.block_name AS "blockName",
          f.latitude,
          f.longitude,
          u.full_name AS "ownerName",
          u.mobile,
          er.temperature_c,
          er.humidity_percent,
          er.ammonia_ppm,
          er.carbon_dioxide_ppm,
          er.methane_ppm,
          er.average_weight_kg,
          er.recorded_at AS "readingDate",
          mr.zone_name AS "zoneName",
          mr.report_date AS "reportDate",
          mr.bird_age_days AS "birdAgeDays",
          mr.dead_birds AS "deadBirds",
          mr.expected_weight_kg AS "expectedWeightKg",
          mr.average_weight_kg AS "reportAverageWeightKg",
          mr.growth_score AS "growthScore",
          mr.condition_score AS "conditionScore",
          mr.zone_score AS "zoneScore",
          mr.notes AS "reportNotes"
        FROM app.farms f
        JOIN app.users u ON u.id = f.owner_user_id
        LEFT JOIN app.districts d ON d.id = f.district_id
        LEFT JOIN LATERAL (
          SELECT *
          FROM app.environmental_readings er
          WHERE er.farm_id = f.id
          ORDER BY er.recorded_at DESC
          LIMIT 1
        ) er ON true
        LEFT JOIN LATERAL (
          SELECT *
          FROM app.farm_monitoring_reports mr
          WHERE mr.farm_id = f.id
          ORDER BY mr.report_date DESC NULLS LAST, mr.created_at DESC
          LIMIT 1
        ) mr ON true
        WHERE f.latitude IS NOT NULL
          AND f.longitude IS NOT NULL
          AND u.role = 'FARM_OWNER'
          AND u.account_status = 'APPROVED'
          AND u.is_active = true
        ORDER BY f.farm_name
      `);

      const farms = result.rows.map((row) => {
        const score = Number(row.zoneScore ?? row.conditionScore ?? 0);

        let zone = 'yellow';

        if (score >= 80) zone = 'green';
        else if (score >= 60) zone = 'yellow';
        else if (score >= 40) zone = 'orange';
        else if (score > 0) zone = 'red';

        return {
          ...row,
          zone,

          latestReading:
            row.temperature_c != null || row.humidity_percent != null
              ? {
                  temperature_c: row.temperature_c,
                  humidity_percent: row.humidity_percent,
                  ammonia_ppm: row.ammonia_ppm,
                  carbon_dioxide_ppm: row.carbon_dioxide_ppm,
                  methane_ppm: row.methane_ppm,
                  average_weight_kg: row.average_weight_kg,
                  recorded_at: row.readingDate,
                }
              : null,

          latestReport:
            row.reportDate != null
              ? {
                  report_date: row.reportDate,
                  bird_age_days: row.birdAgeDays,
                  dead_birds: row.deadBirds,
                  expected_weight_kg: row.expectedWeightKg,
                  average_weight_kg: row.reportAverageWeightKg,
                  growth_score: row.growthScore,
                  condition_score: row.conditionScore,
                  zone_score: row.zoneScore,
                  notes: row.reportNotes,
                  zone_name: row.zoneName,
                }
              : null,
        };
      });

      return res.json({ success: true, farms });
    } catch (error) {
      console.error('Admin map farms error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to load farm map data.',
      });
    }
  }
);

// =====================================================
// MAIN ADMIN - DELETE FARM OWNER (DEACTIVATE)
// DELETE /api/admin/farm-owners/:ownerId
// =====================================================

app.delete(
  '/api/admin/farm-owners/:ownerId',
  authenticateToken,
  requireMainAdmin,
  async (req, res) => {
    try {
      const ownerId = parseInt(req.params.ownerId, 10);

      if (!Number.isInteger(ownerId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid Farm Owner ID.',
        });
      }

      const result = await pool.query(
        `UPDATE app.users
         SET is_active = false
         WHERE id = $1
           AND role = 'FARM_OWNER'
         RETURNING id`,
        [ownerId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          success: false,
          message: 'Farm Owner not found.',
        });
      }

      return res.json({
        success: true,
        message: 'Farm Owner deactivated successfully.',
      });

    } catch (error) {
      console.error('Delete Farm Owner error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to deactivate Farm Owner.',
      });
    }
  }
);

// =====================================================
// FORGOT PASSWORD - EMAIL OTP
// =====================================================

async function ensurePasswordOtpTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app.password_reset_otps (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
      otp_hash TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      used_at TIMESTAMPTZ
    )
  `);
}

function createMailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP configuration is missing');
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// REQUEST OTP
app.post('/api/auth/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Enter a valid email address.',
    });
  }

  try {
    await ensurePasswordOtpTable();

    const found = await pool.query(
      `SELECT id, email FROM app.users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email]
    );

    if (!found.rows.length) {
      return res.json({
        success: true,
        message: 'If that email is registered, an OTP has been sent.',
      });
    }

    const user = found.rows[0];

    const recent = await pool.query(
      `SELECT created_at FROM app.password_reset_otps
       WHERE user_id=$1 AND created_at > NOW() - INTERVAL '60 seconds'
       ORDER BY created_at DESC LIMIT 1`,
      [user.id]
    );

    if (recent.rows.length) {
      return res.status(429).json({
        success: false,
        message: 'Please wait 60 seconds before requesting another OTP.',
      });
    }

    const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const otpHash = await bcrypt.hash(otp, 10);

    await pool.query(
      `UPDATE app.password_reset_otps
       SET used_at=NOW()
       WHERE user_id=$1 AND used_at IS NULL`,
      [user.id]
    );

    await pool.query(
      `INSERT INTO app.password_reset_otps
       (user_id, otp_hash, expires_at)
       VALUES ($1,$2,NOW() + INTERVAL '10 minutes')`,
      [user.id, otpHash]
    );

    const mailer = createMailer();

    await mailer.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: 'WB Poultry Care - Password Reset OTP',
      text: `Your WB Poultry Care password reset OTP is ${otp}. It expires in 10 minutes.`,
      html: `<p>Your WB Poultry Care password reset OTP is:</p>
             <h2>${otp}</h2>
             <p>It expires in 10 minutes.</p>`,
    });

    return res.json({
      success: true,
      message: 'If that email is registered, an OTP has been sent.',
    });

  } catch (error) {
    console.error('Forgot password request:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to send OTP. Please try again later.',
    });
  }
});

// RESET PASSWORD
app.post('/api/auth/reset-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();
  const newPassword = String(req.body.newPassword || '');

  if (
    !email ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    !/^\d{6}$/.test(otp) ||
    newPassword.length < 8
  ) {
    return res.status(400).json({
      success: false,
      message: 'Enter a valid email, 6-digit OTP, and password of at least 8 characters.',
    });
  }

  try {
    await ensurePasswordOtpTable();

    const userResult = await pool.query(
      `SELECT id FROM app.users WHERE LOWER(email)=LOWER($1) LIMIT 1`,
      [email]
    );

    if (!userResult.rows.length) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP.',
      });
    }

    const userId = userResult.rows[0].id;

    const otpResult = await pool.query(
      `SELECT id, otp_hash FROM app.password_reset_otps
       WHERE user_id=$1 AND used_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [userId]
    );

    if (
      !otpResult.rows.length ||
      !(await bcrypt.compare(otp, otpResult.rows[0].otp_hash))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP.',
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE app.users SET password_hash=$1 WHERE id=$2`,
        [passwordHash, userId]
      );

      await client.query(
        `UPDATE app.password_reset_otps SET used_at=NOW() WHERE id=$1`,
        [otpResult.rows[0].id]
      );

      await client.query(
        `UPDATE app.password_reset_otps
         SET used_at=NOW()
         WHERE user_id=$1 AND used_at IS NULL`,
        [userId]
      );

      await client.query('COMMIT');

    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    return res.json({
      success: true,
      message: 'Password reset successfully. You can now log in.',
    });

  } catch (error) {
    console.error('Password reset:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to reset password. Please try again.',
    });
  }
});

// =====================================================
// SERVER CONFIGURATION
// =====================================================

const PORT = process.env.PORT || 5000;

// =====================================================
// START SERVER
// =====================================================

app.listen(PORT, () => {
  console.log('==========================================');
  console.log('       WB POULTRY CARE BACKEND');
  console.log('==========================================');
  console.log(`Server running at: http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  console.log(`Database test: http://localhost:${PORT}/api/db-test`);
  console.log(`Registration: http://localhost:${PORT}/api/auth/register`);
  console.log(`Login: http://localhost:${PORT}/api/auth/login`);
  console.log('Main Admin API: http://localhost:' + PORT + '/api/admin');
  console.log('==========================================');
});