// =====================================================
// WB POULTRY CARE - ONE-TIME MAIN ADMIN SETUP
// Run from the backend folder:
// node createMainAdmin.js
// =====================================================

require('dotenv').config();

const bcrypt = require('bcryptjs');
const pool = require('./db');
const readline = require('readline');
const { spawnSync } = require('child_process');

// =====================================================
// NORMAL TERMINAL INPUT
// =====================================================

let rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer.trim());
    });
  });
}

// =====================================================
// HIDDEN PASSWORD INPUT FOR WINDOWS
// =====================================================

function askHiddenPasswords() {
  if (process.platform !== 'win32') {
    throw new Error(
      'This password input method requires Windows PowerShell.'
    );
  }

  // Close Node readline before handing terminal input
  // to the PowerShell password prompts.
  rl.close();

  const psScript = `
$p1 = Read-Host -Prompt 'Create a strong password (minimum 12 characters)' -AsSecureString
$p2 = Read-Host -Prompt 'Re-enter password' -AsSecureString

$b1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($p1)
$b2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($p2)

try {
    $s1 = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b1)
    $s2 = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b2)

    [Console]::Out.WriteLine($s1)
    [Console]::Out.WriteLine($s2)
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b1)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b2)
}
`;

  const result = spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      psScript,
    ],
    {
      encoding: 'utf8',
      stdio: ['inherit', 'pipe', 'inherit'],
      windowsHide: false,
    }
  );

  if (result.error) {
    throw new Error(
      'Unable to start PowerShell password input: ' +
      result.error.message
    );
  }

  if (result.status !== 0) {
    throw new Error(
      'PowerShell password input failed or was cancelled.'
    );
  }

  const lines = (result.stdout || '')
    .split(/\r?\n/)
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    throw new Error(
      'Password input was incomplete. Please run the setup again.'
    );
  }

  return {
    password: lines[0],
    confirmation: lines[1],
  };
}

// =====================================================
// VALIDATION
// =====================================================

function validateDetails(fullName, mobile, email) {
  if (!fullName || !mobile) {
    throw new Error(
      'Full name and mobile number are required.'
    );
  }

  if (!/^[0-9+\-\s()]{7,20}$/.test(mobile)) {
    throw new Error(
      'Please enter a valid mobile number.'
    );
  }

  if (
    email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error(
      'Please enter a valid email address or leave it blank.'
    );
  }
}

// =====================================================
// MAIN ADMIN SETUP
// =====================================================

async function main() {
  let client;

  try {
    // -------------------------------------------------
    // CHECK ENVIRONMENT CONFIGURATION
    // -------------------------------------------------

    if (
      !process.env.DB_HOST ||
      !process.env.DB_NAME ||
      !process.env.DB_USER ||
      !process.env.DB_PASSWORD
    ) {
      throw new Error(
        'Database settings are missing. Check DB_HOST, DB_NAME, DB_USER and DB_PASSWORD in backend/.env.'
      );
    }

    if (!process.env.JWT_SECRET) {
      throw new Error(
        'JWT_SECRET is missing from backend/.env.'
      );
    }

    console.log('\n========================================');
    console.log(' WB POULTRY CARE - MAIN ADMIN SETUP');
    console.log('========================================\n');

    console.log(
      'This is a local, one-time setup.'
    );

    console.log(
      'It does not create a public registration route.\n'
    );

    // -------------------------------------------------
    // COLLECT ADMINISTRATOR DETAILS
    // -------------------------------------------------

    const fullName = await ask(
      'Main Admin full name: '
    );

    const mobile = await ask(
      'Main Admin mobile number: '
    );

    const emailInput = await ask(
      'Email address (optional, press Enter to skip): '
    );

    const email = emailInput || null;

    validateDetails(fullName, mobile, email);

    // -------------------------------------------------
    // COLLECT PASSWORDS SECURELY
    // -------------------------------------------------

    console.log('\nPassword entry will be hidden.');

    const passwords = askHiddenPasswords();

    const password = passwords.password;
    const confirmation = passwords.confirmation;

    if (password.length < 12) {
      throw new Error(
        'Password must contain at least 12 characters.'
      );
    }

    if (password !== confirmation) {
      throw new Error(
        'The passwords do not match.'
      );
    }

    // Reopen readline for final confirmation.
    rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    // -------------------------------------------------
    // FINAL CONFIRMATION
    // -------------------------------------------------

    console.log('\n----------------------------------------');

    console.log(
      'You are about to create the FIRST MAIN ADMIN account.'
    );

    console.log(
      'Role: MAIN_ADMIN'
    );

    console.log(
      'Status: APPROVED'
    );

    console.log(
      'Active: TRUE'
    );

    console.log('----------------------------------------\n');

    const confirm = await ask(
      'Create the first MAIN_ADMIN account now? Type YES to confirm: '
    );

    if (confirm !== 'YES') {
      console.log(
        '\nSetup cancelled. No account was created.'
      );

      return;
    }

    // -------------------------------------------------
    // CONNECT TO POSTGRESQL
    // -------------------------------------------------

    console.log('\nConnecting to PostgreSQL...');

    client = await pool.connect();

    await client.query('BEGIN');

    // Prevent simultaneous attempts to create
    // multiple first Main Admin accounts.

    await client.query(
      'SELECT pg_advisory_xact_lock($1)',
      [741923581]
    );

    // -------------------------------------------------
    // CHECK EXISTING MAIN ADMIN
    // -------------------------------------------------

    const existingMainAdmin = await client.query(
      `SELECT id
       FROM app.users
       WHERE role = 'MAIN_ADMIN'
       LIMIT 1`
    );

    if (existingMainAdmin.rowCount > 0) {
      throw new Error(
        'A MAIN_ADMIN account already exists. This one-time setup will not create another.'
      );
    }

    // -------------------------------------------------
    // CHECK DUPLICATE MOBILE
    // -------------------------------------------------

    const existingMobile = await client.query(
      `SELECT id
       FROM app.users
       WHERE mobile = $1
       LIMIT 1`,
      [mobile]
    );

    if (existingMobile.rowCount > 0) {
      throw new Error(
        'This mobile number is already registered.'
      );
    }

    // -------------------------------------------------
    // CHECK DUPLICATE EMAIL
    // -------------------------------------------------

    if (email) {
      const existingEmail = await client.query(
        `SELECT id
         FROM app.users
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1`,
        [email]
      );

      if (existingEmail.rowCount > 0) {
        throw new Error(
          'This email address is already registered.'
        );
      }
    }

    // -------------------------------------------------
    // HASH PASSWORD
    // -------------------------------------------------

    console.log('Securing administrator password...');

    const passwordHash = await bcrypt.hash(
      password,
      12
    );

    // -------------------------------------------------
    // CREATE MAIN ADMIN ACCOUNT
    // -------------------------------------------------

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
        (
          $1,
          $2,
          $3,
          $4,
          'MAIN_ADMIN',
          'APPROVED',
          TRUE
        )
       RETURNING
          id,
          full_name,
          mobile,
          email,
          role,
          account_status,
          is_active`,
      [
        fullName,
        mobile,
        email,
        passwordHash,
      ]
    );

    // -------------------------------------------------
    // COMMIT TRANSACTION
    // -------------------------------------------------

    await client.query('COMMIT');

    const admin = inserted.rows[0];

    // -------------------------------------------------
    // SUCCESS MESSAGE
    // -------------------------------------------------

    console.log('\n========================================');
    console.log(' MAIN ADMIN ACCOUNT CREATED SUCCESSFULLY');
    console.log('========================================');

    console.log(`Account ID: ${admin.id}`);
    console.log(`Name: ${admin.full_name}`);
    console.log(`Mobile: ${admin.mobile}`);
    console.log(`Role: ${admin.role}`);
    console.log(`Status: ${admin.account_status}`);
    console.log(`Active: ${admin.is_active}`);

    console.log('\n========================================');

    console.log(
      'Keep your password private.'
    );

    console.log(
      'Do not share your password or .env file.'
    );

    console.log('\nNext step: Test Main Admin login.');

    console.log('========================================\n');

  } catch (error) {
    // -------------------------------------------------
    // ROLLBACK TRANSACTION
    // -------------------------------------------------

    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error(
          'Database rollback failed:',
          rollbackError.message
        );
      }
    }

    console.error('\n========================================');

    console.error(
      ' MAIN ADMIN SETUP FAILED'
    );

    console.error('========================================');

    console.error(error.message);

    if (error.code === '23505') {
      console.error(
        'The database rejected a duplicate value. Check the mobile number or email.'
      );
    }

    console.error('========================================\n');

    process.exitCode = 1;

  } finally {
    // -------------------------------------------------
    // CLEANUP
    // -------------------------------------------------

    if (rl) {
      rl.close();
    }

    if (client) {
      client.release();
    }

    await pool.end();
  }
}

// =====================================================
// START SETUP
// =====================================================

main();