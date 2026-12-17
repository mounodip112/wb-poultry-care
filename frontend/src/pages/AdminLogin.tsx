import { useState, type FormEvent, type CSSProperties } from 'react'
import { useNavigate, Link } from 'react-router-dom'

type AdminRole = 'MAIN_ADMIN' | 'SECONDARY_ADMIN'

interface LoginResponse {
  success: boolean
  message?: string
  token?: string
  user?: {
    id: number
    fullName: string
    mobile: string
    email: string | null
    role: string
    accountStatus: string
    isActive: boolean
  }
}

const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function AdminLogin() {
  const navigate = useNavigate()

  const [selectedRole, setSelectedRole] = useState<AdminRole | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!selectedRole) {
      setError('Please select your administrator account type.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mobile: identifier.trim(),
          password,
        }),
      })

      const result: LoginResponse = await response.json()

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Invalid login details.')
      }

      if (!result.user || !result.token) {
        throw new Error(
          'The server did not return the required login information.',
        )
      }

      // Verify the selected administrator role.
      if (result.user.role !== selectedRole) {
        throw new Error(
          'This account does not have the selected administrator role.',
        )
      }

      // Verify the actual database account status.
      if (result.user.accountStatus !== 'APPROVED') {
        throw new Error(
          'Your administrator account has not been approved.',
        )
      }

      // Verify that the account is active.
      if (result.user.isActive !== true) {
        throw new Error(
          'This administrator account is inactive or suspended.',
        )
      }

      // Store authentication information only after all checks pass.
      localStorage.setItem('wbpc_token', result.token)

      localStorage.setItem(
        'wbpc_user',
        JSON.stringify({
          id: result.user.id,
          fullName: result.user.fullName,
          mobile: result.user.mobile,
          role: result.user.role,
          accountStatus: result.user.accountStatus,
          isActive: result.user.isActive,
        }),
      )

      // Navigate according to administrator role.
      if (result.user.role === 'MAIN_ADMIN') {
        navigate('/admin')
      } else {
        navigate('/secondary-admin')
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to log in. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  const cardStyle = (active: boolean): CSSProperties => ({
    flex: 1,
    padding: '24px 14px',
    border: active ? '2px solid #16804d' : '1px solid #d8e5dc',
    borderRadius: '12px',
    background: active ? '#edf8f1' : '#ffffff',
    cursor: 'pointer',
    textAlign: 'center',
  })

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px',
        background: '#f2f7f3',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: '36px',
          background: '#ffffff',
          borderRadius: '18px',
          boxShadow: '0 8px 35px rgba(20,70,42,0.09)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div
            style={{
              color: '#16804d',
              fontWeight: 700,
              letterSpacing: '2px',
              fontSize: '13px',
            }}
          >
            WB POULTRY CARE
          </div>

          <h1 style={{ color: '#173e2b', marginBottom: '8px' }}>
            Administrator Portal
          </h1>

          <p style={{ color: '#718477', fontSize: '14px' }}>
            Select your administrator account type
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '12px',
            marginBottom: '24px',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setSelectedRole('MAIN_ADMIN')
              setError('')
            }}
            style={cardStyle(selectedRole === 'MAIN_ADMIN')}
          >
            <div style={{ fontSize: '30px', marginBottom: '10px' }}>
              🛡️
            </div>

            <strong style={{ color: '#173e2b' }}>
              Main Admin
            </strong>

            <p
              style={{
                color: '#718477',
                fontSize: '12px',
                marginBottom: 0,
              }}
            >
              Statewide management
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole('SECONDARY_ADMIN')
              setError('')
            }}
            style={cardStyle(selectedRole === 'SECONDARY_ADMIN')}
          >
            <div style={{ fontSize: '30px', marginBottom: '10px' }}>
              👥
            </div>

            <strong style={{ color: '#173e2b' }}>
              Secondary Admin
            </strong>

            <p
              style={{
                color: '#718477',
                fontSize: '12px',
                marginBottom: 0,
              }}
            >
              Assigned district management
            </p>
          </button>
        </div>

        {selectedRole && (
          <form onSubmit={handleSubmit}>
            <h2
              style={{
                color: '#244b37',
                fontSize: '18px',
                marginBottom: '18px',
              }}
            >
              {selectedRole === 'MAIN_ADMIN'
                ? 'Main Admin Login'
                : 'Secondary Admin Login'}
            </h2>

            {error && (
              <div
                role="alert"
                style={{
                  padding: '12px',
                  background: '#fff0ef',
                  color: '#b42318',
                  borderRadius: '8px',
                  marginBottom: '18px',
                  fontSize: '13px',
                }}
              >
                {error}
              </div>
            )}

            <label
              htmlFor="admin-identifier"
              style={{
                display: 'block',
                marginBottom: '8px',
                fontSize: '13px',
              }}
            >
              Registered Mobile Number
            </label>

            <input
              id="admin-identifier"
              type="tel"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="Enter registered mobile number"
              autoComplete="username"
              required
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '13px',
                border: '1px solid #d6e2dc',
                borderRadius: '9px',
                marginBottom: '18px',
              }}
            />

            <label
              htmlFor="admin-password"
              style={{
                display: 'block',
                marginBottom: '8px',
                fontSize: '13px',
              }}
            >
              Password
            </label>

            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '13px',
                border: '1px solid #d6e2dc',
                borderRadius: '9px',
                marginBottom: '22px',
              }}
            />

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '14px',
                border: 'none',
                borderRadius: '9px',
                background: '#167447',
                color: '#ffffff',
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? 'Verifying...' : 'Administrator Login'}
            </button>
          </form>
        )}

        <p
          style={{
            textAlign: 'center',
            marginTop: '24px',
            fontSize: '14px',
          }}
        >
          <Link
            to="/"
            style={{
              color: '#167447',
              textDecoration: 'none',
            }}
          >
            Back to Home
          </Link>
        </p>
      </section>
    </main>
  )
}