import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  MapPin,
  Users,
  ClipboardList,
  LogOut,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Clock,
  Activity,
  XCircle,
  Phone,
  Mail,
  Home,
  
} from 'lucide-react'

type StoredUser = {
  id?: number
  fullName?: string
  mobile?: string
  email?: string
  role?: string
  accountStatus?: string
  isActive?: boolean
}

type District = {
  id: number
  name: string
  lgdCode?: string
  assignedAt?: string
}

type FarmRegistration = {
  farmId: number
  ownerUserId?: number
  ownerName?: string
  ownerMobile?: string
  ownerEmail?: string
  farmName?: string
  address?: string
  districtId?: number
  districtName?: string
  subdistrictName?: string
  villageName?: string
  blockName?: string
  latitude?: number | null
  longitude?: number | null
  approvalStatus?: string
  accountStatus?: string
}

type Farm = FarmRegistration

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'

export default function SecondaryAdminDashboard() {
  const navigate = useNavigate()

  const [user, setUser] = useState<StoredUser | null>(null)
  const [token, setToken] = useState<string | null>(null)

  const [districts, setDistricts] = useState<District[]>([])
  const [registrations, setRegistrations] = useState<FarmRegistration[]>([])
  const [farms, setFarms] = useState<Farm[]>([])

  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // --------------------------------------------------
  // LOAD SAVED USER AND TOKEN
  // --------------------------------------------------

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('wbpc_user')
      const savedToken = localStorage.getItem('wbpc_token')

      const parsedUser: StoredUser | null = savedUser
        ? JSON.parse(savedUser)
        : null

      if (
        !savedToken ||
        parsedUser?.role !== 'SECONDARY_ADMIN' ||
        parsedUser?.isActive !== true
      ) {
        navigate('/admin-login', { replace: true })
        return
      }

      setUser(parsedUser)
      setToken(savedToken)
      setChecking(false)
    } catch {
      navigate('/admin-login', { replace: true })
    }
  }, [navigate])

  // --------------------------------------------------
  // COMMON API REQUEST
  // --------------------------------------------------

  async function apiRequest(
    endpoint: string,
    options: RequestInit = {}
  ) {
    if (!token) {
      throw new Error('Your login session has expired. Please log in again.')
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    })

    const result = await response.json()

    if (response.status === 401) {
      localStorage.removeItem('wbpc_token')
      localStorage.removeItem('wbpc_user')
      navigate('/admin-login', { replace: true })
      throw new Error('Your session has expired. Please log in again.')
    }

    if (!response.ok || result.success === false) {
      throw new Error(result.message || 'Unable to complete the request.')
    }

    return result
  }

  // --------------------------------------------------
  // LOAD ALL SECONDARY ADMIN DATA
  // --------------------------------------------------

  const loadDashboard = useCallback(async () => {
    if (!token) return

    setLoading(true)
    setError('')

    try {
      const [
        districtResult,
        registrationResult,
        farmResult,
      ] = await Promise.all([
        apiRequest('/api/secondary-admin/assigned-districts'),
        apiRequest('/api/secondary-admin/pending-registrations'),
        apiRequest('/api/secondary-admin/farms'),
      ])

      setDistricts(districtResult.districts || [])
      setRegistrations(registrationResult.registrations || [])
      setFarms(farmResult.farms || [])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load dashboard information.'
      )
    } finally {
      setLoading(false)
    }
  }, [token, navigate])

  useEffect(() => {
    if (token) {
      loadDashboard()
    }
  }, [token, loadDashboard])

  // --------------------------------------------------
  // APPROVE OR REJECT FARM REGISTRATION
  // --------------------------------------------------

  async function handleDecision(
    farmId: number,
    decision: 'APPROVED' | 'REJECTED'
  ) {
    const actionName = decision === 'APPROVED' ? 'approve' : 'reject'

    const confirmed = window.confirm(
      `Are you sure you want to ${actionName} this farm registration?`
    )

    if (!confirmed) return

    setActionLoading(farmId)
    setError('')
    setMessage('')

    try {
      const result = await apiRequest(
        `/api/secondary-admin/farms/${farmId}/approval`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        }
      )

      setMessage(
        result.message ||
        `Farm registration ${actionName}d successfully.`
      )

      await loadDashboard()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update farm registration.'
      )
    } finally {
      setActionLoading(null)
    }
  }

  // --------------------------------------------------
  // VERIFY ACCOUNT
  // --------------------------------------------------

  async function verifySession() {
    setError('')
    setMessage('')

    try {
      const result = await apiRequest('/api/auth/me')

      if (
        result.user?.role !== 'SECONDARY_ADMIN' ||
        result.user?.is_active === false
      ) {
        throw new Error('Your Secondary Admin account is not active.')
      }

      setMessage('Your Secondary Admin account is verified.')
      await loadDashboard()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to verify your account.'
      )
    }
  }

  // --------------------------------------------------
  // LOGOUT
  // --------------------------------------------------

  function handleLogout() {
    localStorage.removeItem('wbpc_token')
    localStorage.removeItem('wbpc_user')

    navigate('/admin-login', { replace: true })
  }

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (checking) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#f2f7f3',
          color: '#167447',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        Checking Secondary Admin access...
      </div>
    )
  }

  if (!token || user?.role !== 'SECONDARY_ADMIN' || user?.isActive !== true) {
    return null
  }

  const displayName = user.fullName || 'Secondary Administrator'

  // --------------------------------------------------
  // SHARED CARD DESIGN
  // --------------------------------------------------

  const cardStyle = {
    background: '#ffffff',
    border: '1px solid #e1ebe4',
    borderRadius: '16px',
    padding: '22px',
    boxShadow: '0 5px 20px rgba(20,70,42,0.05)',
  } as const

  const buttonStyle = {
    border: 'none',
    background: '#167447',
    color: '#ffffff',
    borderRadius: '8px',
    padding: '10px 14px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '7px',
    cursor: 'pointer',
    fontWeight: 700,
  } as const

  // --------------------------------------------------
  // DASHBOARD
  // --------------------------------------------------

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#f2f7f3',
        color: '#173e2b',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      {/* HEADER */}

      <header
        style={{
          minHeight: '76px',
          background: '#ffffff',
          borderBottom: '1px solid #e1ebe4',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '14px 5%',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ShieldCheck size={34} color="#167447" />

          <div>
            <strong style={{ fontSize: '18px' }}>
              WB POULTRY CARE
            </strong>

            <div
              style={{
                color: '#718477',
                fontSize: '12px',
                marginTop: '3px',
              }}
            >
              SECONDARY ADMINISTRATION
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          style={{
            border: '1px solid #d6e2dc',
            background: '#ffffff',
            color: '#244b37',
            borderRadius: '9px',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
          }}
        >
          <LogOut size={17} />
          Logout
        </button>
      </header>

      <div
        style={{
          maxWidth: '1180px',
          margin: '0 auto',
          padding: '36px 22px 60px',
        }}
      >

        {/* WELCOME */}

        <section
          style={{
            background: 'linear-gradient(120deg, #105d3c, #167447)',
            color: '#ffffff',
            borderRadius: '18px',
            padding: '30px',
            marginBottom: '26px',
          }}
        >
          <div
            style={{
              fontSize: '12px',
              letterSpacing: '1.5px',
              opacity: 0.85,
            }}
          >
            DISTRICT ADMINISTRATION PANEL
          </div>

          <h1
            style={{
              fontSize: 'clamp(26px, 4vw, 36px)',
              margin: '12px 0 8px',
            }}
          >
            Welcome, {displayName}
          </h1>

          <p style={{ margin: 0, lineHeight: 1.6, opacity: 0.9 }}>
            Manage poultry farm activities and registrations within
            the districts assigned to your administrator account.
          </p>
        </section>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            style={{
              background: '#fff0ef',
              border: '1px solid #f2c4c0',
              color: '#a12b22',
              padding: '14px',
              borderRadius: '10px',
              marginBottom: '18px',
            }}
          >
            <AlertCircle
              size={17}
              style={{
                verticalAlign: 'middle',
                marginRight: '8px',
              }}
            />
            {error}
          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {message && (
          <div
            style={{
              background: '#eaf7ee',
              border: '1px solid #c6e7d0',
              color: '#176b39',
              padding: '14px',
              borderRadius: '10px',
              marginBottom: '18px',
            }}
          >
            <CheckCircle
              size={17}
              style={{
                verticalAlign: 'middle',
                marginRight: '8px',
              }}
            />
            {message}
          </div>
        )}

        {/* SUMMARY CARDS */}

        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '18px',
            marginBottom: '28px',
          }}
        >
          <div style={cardStyle}>
            <Clock size={27} color="#c18a32" />

            <h2 style={{ fontSize: '30px', margin: '12px 0 5px' }}>
              {registrations.length}
            </h2>

            <p style={{ color: '#718477', fontSize: '13px', margin: 0 }}>
              Pending Registrations
            </p>
          </div>

          <div style={cardStyle}>
            <MapPin size={27} color="#167447" />

            <h2 style={{ fontSize: '30px', margin: '12px 0 5px' }}>
              {districts.length}
            </h2>

            <p style={{ color: '#718477', fontSize: '13px', margin: 0 }}>
              Assigned Districts
            </p>
          </div>

          <div style={cardStyle}>
            <Activity size={27} color="#167447" />

            <h2 style={{ fontSize: '30px', margin: '12px 0 5px' }}>
              {farms.length}
            </h2>

            <p style={{ color: '#718477', fontSize: '13px', margin: 0 }}>
              Approved Farms
            </p>
          </div>
        </section>

        {/* ASSIGNED DISTRICTS */}

        <section style={{ ...cardStyle, marginBottom: '25px' }}>
          <h2 style={{ fontSize: '21px', marginTop: 0 }}>
            <MapPin
              size={22}
              color="#167447"
              style={{
                verticalAlign: 'middle',
                marginRight: '9px',
              }}
            />
            My Assigned Districts
          </h2>

          {districts.length === 0 ? (
            <p style={{ color: '#718477', lineHeight: 1.7 }}>
              No active districts are currently assigned to your account.
              Please contact the Main Admin.
            </p>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
              }}
            >
              {districts.map((district) => (
                <div
                  key={district.id}
                  style={{
                    background: '#f2f7f3',
                    border: '1px solid #dce9df',
                    borderRadius: '10px',
                    padding: '13px',
                    fontWeight: 700,
                    color: '#24543a',
                  }}
                >
                  <MapPin
                    size={15}
                    style={{
                      verticalAlign: 'middle',
                      marginRight: '6px',
                    }}
                  />
                  {district.name}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* PENDING REGISTRATIONS */}

        <section style={{ ...cardStyle, marginBottom: '25px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
              marginBottom: '16px',
            }}
          >
            <h2 style={{ fontSize: '21px', margin: 0 }}>
              <ClipboardList
                size={22}
                color="#167447"
                style={{
                  verticalAlign: 'middle',
                  marginRight: '9px',
                }}
              />
              Pending Farm Registrations
            </h2>

            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              style={{
                border: '1px solid #d6e2dc',
                background: '#ffffff',
                color: '#244b37',
                borderRadius: '9px',
                padding: '9px 13px',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              <RefreshCw size={16} />
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {loading && (
            <p style={{ color: '#718477' }}>
              Loading registration information...
            </p>
          )}

          {!loading && registrations.length === 0 && (
            <div
              style={{
                textAlign: 'center',
                padding: '35px 10px',
                color: '#718477',
              }}
            >
              <CheckCircle
                size={34}
                color="#167447"
                style={{ marginBottom: '8px' }}
              />

              <h3 style={{ margin: '5px 0' }}>
                No Pending Registrations
              </h3>

              <p style={{ fontSize: '13px' }}>
                There are no pending farm applications in your assigned districts.
              </p>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '17px',
            }}
          >
            {registrations.map((farm) => (
              <div
                key={farm.farmId}
                style={{
                  border: '1px solid #e1ebe4',
                  borderRadius: '12px',
                  padding: '18px',
                  background: '#ffffff',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '12px',
                  }}
                >
                  <strong style={{ fontSize: '17px' }}>
                    {farm.farmName || 'Unnamed Farm'}
                  </strong>

                  <span
                    style={{
                      background: '#fff7e6',
                      color: '#8a5a00',
                      padding: '5px 9px',
                      borderRadius: '20px',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    PENDING
                  </span>
                </div>

                <p style={{ fontSize: '13px', color: '#64766b' }}>
                  <Users
                    size={15}
                    style={{
                      verticalAlign: 'middle',
                      marginRight: '7px',
                    }}
                  />
                  {farm.ownerName || 'Owner name unavailable'}
                </p>

                {farm.ownerMobile && (
                  <p style={{ fontSize: '13px', color: '#64766b' }}>
                    <Phone
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: '7px',
                      }}
                    />
                    {farm.ownerMobile}
                  </p>
                )}

                {farm.ownerEmail && (
                  <p style={{ fontSize: '13px', color: '#64766b' }}>
                    <Mail
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: '7px',
                      }}
                    />
                    {farm.ownerEmail}
                  </p>
                )}

                <p style={{ fontSize: '13px', color: '#64766b' }}>
                  <MapPin
                    size={15}
                    style={{
                      verticalAlign: 'middle',
                      marginRight: '7px',
                    }}
                  />
                  {[
                    farm.villageName,
                    farm.subdistrictName,
                    farm.districtName,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Location unavailable'}
                </p>

                {farm.blockName && (
                  <p style={{ fontSize: '13px', color: '#64766b' }}>
                    Block: {farm.blockName}
                  </p>
                )}

                {farm.address && (
                  <p style={{ fontSize: '13px', color: '#64766b' }}>
                    <Home
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: '7px',
                      }}
                    />
                    {farm.address}
                  </p>
                )}

                {farm.latitude != null && farm.longitude != null && (
                  <p style={{ fontSize: '12px', color: '#718477' }}>
                    GPS: {farm.latitude}, {farm.longitude}
                  </p>
                )}

                <div
                  style={{
                    display: 'flex',
                    gap: '9px',
                    marginTop: '18px',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    disabled={actionLoading === farm.farmId}
                    onClick={() =>
                      handleDecision(farm.farmId, 'APPROVED')
                    }
                    style={{
                      ...buttonStyle,
                      background: '#167447',
                      opacity: actionLoading === farm.farmId ? 0.6 : 1,
                    }}
                  >
                    <CheckCircle size={16} />
                    {actionLoading === farm.farmId ? 'Please wait...' : 'Approve'}
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading === farm.farmId}
                    onClick={() =>
                      handleDecision(farm.farmId, 'REJECTED')
                    }
                    style={{
                      ...buttonStyle,
                      background: '#b83b35',
                      opacity: actionLoading === farm.farmId ? 0.6 : 1,
                    }}
                  >
                    <XCircle size={16} />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* APPROVED FARM MONITORING */}

        <section style={cardStyle}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
              marginBottom: '16px',
            }}
          >
            <h2 style={{ fontSize: '21px', margin: 0 }}>
              <Activity
                size={22}
                color="#167447"
                style={{
                  verticalAlign: 'middle',
                  marginRight: '9px',
                }}
              />
              Approved Farm Monitoring
            </h2>

            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              style={{
                border: '1px solid #d6e2dc',
                background: '#ffffff',
                color: '#244b37',
                borderRadius: '9px',
                padding: '9px 13px',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {farms.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '30px 10px',
                color: '#718477',
              }}
            >
              <MapPin
                size={32}
                color="#167447"
                style={{ marginBottom: '8px' }}
              />

              <h3 style={{ margin: '5px 0' }}>
                No Approved Farms Yet
              </h3>

              <p style={{ fontSize: '13px' }}>
                Approved farms in your assigned districts will appear here.
              </p>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '16px',
              }}
            >
              {farms.map((farm) => (
                <div
                  key={farm.farmId}
                  style={{
                    border: '1px solid #e1ebe4',
                    borderRadius: '12px',
                    padding: '17px',
                  }}
                >
                  <h3 style={{ margin: '0 0 12px', fontSize: '17px' }}>
                    {farm.farmName || 'Unnamed Farm'}
                  </h3>

                  <p style={{ color: '#64766b', fontSize: '13px' }}>
                    <Users
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: '7px',
                      }}
                    />
                    {farm.ownerName || 'Owner unavailable'}
                  </p>

                  <p style={{ color: '#64766b', fontSize: '13px' }}>
                    <Phone
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: '7px',
                      }}
                    />
                    {farm.ownerMobile || 'Mobile unavailable'}
                  </p>

                  <p style={{ color: '#64766b', fontSize: '13px' }}>
                    <MapPin
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: '7px',
                      }}
                    />
                    {[
                      farm.villageName,
                      farm.subdistrictName,
                      farm.districtName,
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Location unavailable'}
                  </p>

                  {farm.latitude != null && farm.longitude != null && (
                    <p style={{ color: '#718477', fontSize: '12px' }}>
                      GPS: {farm.latitude}, {farm.longitude}
                    </p>
                  )}

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: '#eaf7ee',
                      color: '#176b39',
                      borderRadius: '20px',
                      padding: '6px 10px',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  >
                    <CheckCircle size={14} />
                    APPROVED
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ACCOUNT VERIFICATION */}

        <section
          style={{
            ...cardStyle,
            marginTop: '25px',
          }}
        >
          <h2 style={{ fontSize: '21px', marginTop: 0 }}>
            Account Verification
          </h2>

          <p style={{ color: '#718477', lineHeight: 1.7 }}>
            Your account and dashboard data are protected by backend
            authorization. You can verify your current session and refresh
            the district information at any time.
          </p>

          <button
            type="button"
            onClick={verifySession}
            style={buttonStyle}
          >
            <RefreshCw size={17} />
            Verify Account
          </button>
        </section>

      </div>
    </main>
  )
}