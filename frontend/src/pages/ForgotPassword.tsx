import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function requestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage(''); setLoading(true)
    try {
      const response = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to request OTP.')
      setMessage(result.message || 'OTP sent. Check your email.'); setStep(2)
    } catch (err) { setError(err instanceof Error ? err.message : 'Request failed.') }
    finally { setLoading(false) }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage('')
    if (newPassword.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (newPassword !== confirmPassword) { setError('Passwords do not match.'); return }
    setLoading(true)
    try {
      const response = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp, newPassword }),
      })
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.message || 'Password reset failed.')
      setMessage(result.message || 'Password reset successfully.'); setStep(3)
    } catch (err) { setError(err instanceof Error ? err.message : 'Password reset failed.') }
    finally { setLoading(false) }
  }

  const inputStyle: React.CSSProperties = { width: '100%', padding: '13px 14px', border: '1px solid #d6e2dc', borderRadius: '9px', fontSize: '14px', boxSizing: 'border-box' }
  const labelStyle: React.CSSProperties = { display: 'block', marginBottom: '8px', color: '#244b37', fontWeight: 600, fontSize: '13px' }
  const buttonStyle: React.CSSProperties = { width: '100%', padding: '14px', border: 'none', borderRadius: '9px', background: loading ? '#8eaa99' : '#167447', color: '#fff', fontWeight: 700, fontSize: '15px', cursor: loading ? 'not-allowed' : 'pointer' }

  return <main style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '24px', background: '#f3f8f4', fontFamily: 'Arial, sans-serif' }}>
    <section style={{ width: '100%', maxWidth: '440px', background: '#fff', padding: '36px', borderRadius: '18px', boxShadow: '0 8px 35px rgba(20,70,42,0.09)' }}>
      <div style={{ textAlign: 'center', marginBottom: '28px' }}><div style={{ color: '#16804d', fontSize: '13px', fontWeight: 700, letterSpacing: '2px' }}>WB POULTRY CARE</div><h1 style={{ color: '#173e2b' }}>Reset Password</h1><p style={{ color: '#718477', fontSize: '14px' }}>Recover access to your account</p></div>
      {error && <div role="alert" style={{ padding: '12px', background: '#fff0ef', color: '#b42318', borderRadius: '8px', marginBottom: '18px', fontSize: '14px' }}>{error}</div>}
      {message && <div role="status" style={{ padding: '12px', background: '#eaf8ef', color: '#17633e', borderRadius: '8px', marginBottom: '18px', fontSize: '14px' }}>{message}</div>}
      {step === 1 && <form onSubmit={requestOtp}><div style={{ marginBottom: '22px' }}><label htmlFor="email" style={labelStyle}>Registered Email</label><input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Enter your registered email" style={inputStyle} required /></div><button disabled={loading} style={buttonStyle}>{loading ? 'Sending OTP...' : 'Send OTP'}</button></form>}
      {step === 2 && <form onSubmit={resetPassword}><div style={{ marginBottom: '18px' }}><label htmlFor="otp" style={labelStyle}>6-digit OTP</label><input id="otp" inputMode="numeric" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter OTP" style={inputStyle} required /></div><div style={{ marginBottom: '18px' }}><label htmlFor="newPassword" style={labelStyle}>New Password</label><input id="newPassword" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 8 characters" style={inputStyle} required minLength={8} /></div><div style={{ marginBottom: '22px' }}><label htmlFor="confirmPassword" style={labelStyle}>Confirm New Password</label><input id="confirmPassword" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Confirm password" style={inputStyle} required /></div><button disabled={loading} style={buttonStyle}>{loading ? 'Resetting...' : 'Reset Password'}</button><button type="button" onClick={() => { setStep(1); setError(''); setMessage('') }} style={{ width: '100%', padding: '12px', marginTop: '10px', background: 'transparent', border: 'none', color: '#167447', cursor: 'pointer' }}>Request a new OTP</button></form>}
      {step === 3 && <div style={{ textAlign: 'center' }}><Link to="/login" style={{ display: 'inline-block', padding: '14px 24px', borderRadius: '9px', background: '#167447', color: '#fff', fontWeight: 700, textDecoration: 'none' }}>Back to Login</Link></div>}
      {step !== 3 && <p style={{ textAlign: 'center', marginTop: '22px', color: '#718477', fontSize: '14px' }}>Remember your password? <Link to="/login" style={{ color: '#167447', fontWeight: 700 }}>Login</Link></p>}
    </section>
  </main>
}
