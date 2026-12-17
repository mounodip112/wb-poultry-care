import { useState, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'

const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function Login() {
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const trimmedIdentifier = identifier.trim()

      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          identifier: trimmedIdentifier,
          mobile: trimmedIdentifier,
          email: trimmedIdentifier,
          password,
        }),
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Login failed. Check your details.')
      }

      if (result.token) {
        localStorage.setItem('wbpc_token', result.token)
      }

      if (result.user?.status === 'PENDING') {
        setMessage(
          'Your registration is awaiting administrator approval. You cannot access the farm dashboard until it is approved.',
        )
        localStorage.removeItem('wbpc_token')
        return
      }

      if (result.user?.status === 'REJECTED') {
        throw new Error(
          'Your registration was rejected. Please contact the administrator.',
        )
      }

      if (
        result.user?.status === 'SUSPENDED' ||
        result.user?.status === 'INACTIVE'
      ) {
        throw new Error(
          'Your account is currently inactive. Please contact the administrator.',
        )
      }

      if (result.user?.role === 'FARM_OWNER') {
        navigate('/owner-dashboard')
      } else if (result.user?.role === 'SECONDARY_ADMIN') {
        navigate('/secondary-admin')
      } else if (result.user?.role === 'MAIN_ADMIN') {
        navigate('/admin')
      } else {
        setMessage(
          'Login successful, but your dashboard route has not been configured yet.',
        )
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to log in. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '13px 14px',
    border: '1px solid #d6e2dc',
    borderRadius: '9px',
    fontSize: '14px',
    boxSizing: 'border-box',
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px',
        background: '#f3f8f4',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: '440px',
          background: '#fff',
          padding: '36px',
          borderRadius: '18px',
          boxShadow: '0 8px 35px rgba(20,70,42,0.09)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div
            style={{
              color: '#16804d',
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '2px',
            }}
          >
            WB POULTRY CARE
          </div>

          <h1 style={{ color: '#173e2b', marginBottom: '8px' }}>
            Welcome Back
          </h1>

          <p style={{ color: '#718477', fontSize: '14px' }}>
            Sign in to your account
          </p>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: '12px',
              background: '#fff0ef',
              color: '#b42318',
              borderRadius: '8px',
              marginBottom: '18px',
              fontSize: '14px',
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              padding: '12px',
              background: '#eaf8ef',
              color: '#17633e',
              borderRadius: '8px',
              marginBottom: '18px',
              fontSize: '14px',
            }}
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '18px' }}>
            <label
              htmlFor="identifier"
              style={{
                display: 'block',
                marginBottom: '8px',
                color: '#244b37',
                fontWeight: 600,
                fontSize: '13px',
              }}
            >
              Mobile Number or Email
            </label>

            <input
              id="identifier"
              type="text"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="Enter registered mobile or email"
              style={inputStyle}
              autoComplete="username"
              required
            />
          </div>

          <div style={{ marginBottom: '8px' }}>
            <label
              htmlFor="password"
              style={{
                display: 'block',
                marginBottom: '8px',
                color: '#244b37',
                fontWeight: 600,
                fontSize: '13px',
              }}
            >
              Password
            </label>

            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              style={inputStyle}
              autoComplete="current-password"
              required
            />
          </div>

          <div
            style={{
              textAlign: 'right',
              marginBottom: '22px',
            }}
          >
            <Link
              to="/forgot-password"
              style={{
                color: '#167447',
                fontSize: '13px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px',
              border: 'none',
              borderRadius: '9px',
              background: loading ? '#8eaa99' : '#167447',
              color: '#fff',
              fontWeight: 700,
              fontSize: '15px',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Signing In...' : 'Login'}
          </button>
        </form>

        <p
          style={{
            textAlign: 'center',
            marginTop: '22px',
            color: '#718477',
            fontSize: '14px',
          }}
        >
          Don't have an account?{' '}
          <Link
            to="/register"
            style={{ color: '#167447', fontWeight: 700 }}
          >
            Register your farm
          </Link>
        </p>
      </section>
    </main>
  )
}