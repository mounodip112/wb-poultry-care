
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

const router = express.Router();

// ==========================================
// USER LOGIN
// POST /api/auth/login
// ==========================================

router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;

    // Validate input
    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Mobile/email and password are required.',
      });
    }

    // Check JWT secret
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is missing from backend .env');

      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error.',
      });
    }

    // Find user by mobile number or email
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
       WHERE mobile = $1
          OR LOWER(email) = LOWER($1)
       LIMIT 1`,
      [identifier.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid login credentials.',
      });
    }

    const user = result.rows[0];

    // Verify password
    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid login credentials.',
      });
    }

    // Check account status
    if (user.account_status !== 'APPROVED') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.account_status}. Please contact the administrator.`,
        accountStatus: user.account_status,
      });
    }

    // Check whether account is active
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact the administrator.',
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '8h',
        issuer: 'WB_POULTRY_CARE',
      }
    );

    // Successful login
    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        mobile: user.mobile,
        email: user.email,
        role: user.role,
        accountStatus: user.account_status,
      },
    });

  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      success: false,
      message: 'An internal server error occurred during login.',
    });
  }
});

module.exports = router;
