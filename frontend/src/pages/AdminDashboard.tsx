/*
 * WB POULTRY CARE — ADMIN DASHBOARD
 *
 * This file contains the complete React dashboard for the administrative
 * interface. The component intentionally keeps its dashboard sections and
 * related state together so the existing application flow remains unchanged.
 *
 * Maintenance notes:
 * - API calls are made using the application's existing endpoint structure.
 * - Farm-owner data is normalized before it is rendered in the list.
 * - Search and district filtering are applied to the displayed owner records.
 * - The details action opens the selected owner's detail dialog.
 * - The delete action remains separate from the details action.
 * - Secondary-admin controls are kept in their existing dashboard section.
 * - Loading and error states should be handled at the API boundary.
 * - Avoid changing the role checks when modifying administrative actions.
 * - Preserve the existing route paths when integrating this component.
 * - Keep the dialog accessible with its dialog role and modal attribute.
 * - Button actions should continue to use explicit button types.
 * - API response fields may arrive in snake_case or camelCase form.
 * - Normalize those fields before depending on them in the UI.
 * - Avoid treating a farm identifier as an owner identifier.
 * - Check the backend route before changing deletion behavior.
 * - District names and IDs may both be used in filtering.
 * - Do not remove the refresh action when simplifying the layout.
 * - Keep the home-navigation action available at the end of the dashboard.
 *
 * This documentation block is informational only and does not change the
 * component's runtime behavior.
 */


import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  Users,
  MapPin,
  ClipboardList,
  LogOut,
  ArrowRight,
  
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  UserPlus,
  Save,
  Power,
  Search,
  Eye,
} from 'lucide-react'

type StoredUser = {
  id?: number
  fullName?: string
  mobile?: string
  role?: string
  accountStatus?: string
  isActive?: boolean
}

type Registration = {
  farmId: number
  ownerUserId: number
  ownerName: string
  ownerMobile: string
  ownerEmail?: string | null
  farmName: string
  address: string
  districtId: number
  districtName?: string | null
  subdistrictName?: string | null
  villageName?: string | null
  blockName?: string | null
  latitude?: number | null
  longitude?: number | null
  approvalStatus: string
  accountStatus: string
}

type FarmOwner = {
  farmId: number
  ownerUserId: number
  ownerName: string
  ownerMobile: string
  ownerEmail?: string | null
  farmName: string
  address?: string
  districtId?: number
  districtName?: string | null
  subdistrictName?: string | null
  villageName?: string | null
  blockName?: string | null
  latitude?: number | null
  longitude?: number | null
  approvalStatus?: string
  accountStatus?: string
}

type District = {
  id: number
  lgdCode: string
  name: string
}

type SecondaryAdmin = {
  id: number
  fullName: string
  mobile: string
  email?: string | null
  role: string
  accountStatus: string
  isActive: boolean
  districts: District[]
}

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'

export default function AdminDashboard() {
  const navigate = useNavigate()

  const [user, setUser] = useState<StoredUser | null>(null)
  const [token, setToken] = useState<string | null>(null)

  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [districts, setDistricts] = useState<District[]>([])
  const [secondaryAdmins, setSecondaryAdmins] = useState<SecondaryAdmin[]>([])
  const [farmOwners, setFarmOwners] = useState<FarmOwner[]>([])
  const [farmOwnersLoading, setFarmOwnersLoading] = useState(false)
  const [farmOwnerSearch, setFarmOwnerSearch] = useState('')
  const [farmOwnerDistrict, setFarmOwnerDistrict] = useState('')
  const [selectedFarmOwner, setSelectedFarmOwner] = useState<FarmOwner | null>(null)

  const [loading, setLoading] = useState(true)
  const [districtLoading, setDistrictLoading] = useState(false)
  const [adminLoading, setAdminLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // CREATE SECONDARY ADMIN FORM
  const [fullName, setFullName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [selectedDistricts, setSelectedDistricts] = useState<number[]>([])

  // EDIT DISTRICT ASSIGNMENTS
  const [editingAdminId, setEditingAdminId] = useState<number | null>(null)
  const [editingDistricts, setEditingDistricts] = useState<number[]>([])

  useEffect(() => {
    let storedUser: StoredUser | null = null

    try {
      const savedUser = localStorage.getItem('wbpc_user')
      storedUser = savedUser
        ? JSON.parse(savedUser) as StoredUser
        : null
    } catch {
      storedUser = null
    }

    setUser(storedUser)
    setToken(localStorage.getItem('wbpc_token'))
  }, [])

  const isAuthorized =
    Boolean(token) &&
    user?.role === 'MAIN_ADMIN' &&
    user?.isActive === true

  const loadRegistrations = useCallback(async () => {
    if (!token) return

    setLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/admin/pending-registrations`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to load registrations.')
      }

      setRegistrations(result.registrations || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load registrations.')
    } finally {
      setLoading(false)
    }
  }, [token])

  const loadDistricts = useCallback(async () => {
    if (!token) return

    setDistrictLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/admin/districts`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to load districts.')
      }

      setDistricts(result.districts || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load districts.')
    } finally {
      setDistrictLoading(false)
    }
  }, [token])

  const loadSecondaryAdmins = useCallback(async () => {
    if (!token) return

    setAdminLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/admin/secondary-admins`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to load Secondary Admins.')
      }

      setSecondaryAdmins(result.secondaryAdmins || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Secondary Admins.')
    } finally {
      setAdminLoading(false)
    }
  }, [token])

const loadFarmOwners = useCallback(async () => {
  if (!token) return
  setFarmOwnersLoading(true)
  try {
    const response = await fetch(`${API_URL}/api/admin/farm-owners`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.message || 'Unable to load farm owners.')

    const owners = result.farmOwners || result.owners || result.data || []
    const formattedFarmOwners: FarmOwner[] = owners.flatMap((owner: any) => {
      // Support both nested owner-with-farms and flat SQL-row API responses.
      const ownerId = Number(owner.ownerUserId ?? owner.owner_user_id ?? owner.userId ?? owner.user_id ?? owner.id)
      const name = owner.fullName ?? owner.full_name ?? owner.ownerName ?? owner.owner_name ?? 'Name unavailable'
      const mobile = owner.mobile ?? owner.ownerMobile ?? owner.owner_mobile ?? ''
      const email = owner.email ?? owner.ownerEmail ?? owner.owner_email ?? null
      const farms = Array.isArray(owner.farms) ? owner.farms : null
      const flatFarm = owner.farmId != null || owner.farm_id != null || owner.farmName != null || owner.farm_name != null

      const normalizeFarm = (farm: any): FarmOwner => ({
        farmId: Number(farm.farmId ?? farm.farm_id ?? farm.id ?? ownerId),
        ownerUserId: ownerId,
        ownerName: name,
        ownerMobile: mobile,
        ownerEmail: email,
        farmName: farm.farmName ?? farm.farm_name ?? 'Farm not available',
        address: farm.address ?? '',
        districtId: farm.districtId ?? farm.district_id,
        districtName: farm.districtName ?? farm.district_name ?? farm.district ?? null,
        subdistrictName: farm.subdistrictName ?? farm.subdistrict_name ?? null,
        villageName: farm.villageName ?? farm.village_name ?? null,
        blockName: farm.blockName ?? farm.block_name ?? null,
        latitude: farm.latitude ?? null,
        longitude: farm.longitude ?? null,
        approvalStatus: farm.approvalStatus ?? farm.approval_status ?? owner.approvalStatus ?? owner.approval_status,
        accountStatus: owner.accountStatus ?? owner.account_status,
      })

      if (farms) return farms.length ? farms.map(normalizeFarm) : [{
        farmId: ownerId, ownerUserId: ownerId, ownerName: name, ownerMobile: mobile,
        ownerEmail: email, farmName: 'Farm not available', accountStatus: owner.accountStatus ?? owner.account_status,
      }]
      if (flatFarm) return [normalizeFarm(owner)]
      return [{
        farmId: ownerId, ownerUserId: ownerId, ownerName: name, ownerMobile: mobile,
        ownerEmail: email, farmName: 'Farm not available', accountStatus: owner.accountStatus ?? owner.account_status,
      }]
    })
    setFarmOwners(formattedFarmOwners)
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Unable to load farm owners.')
  } finally {
    setFarmOwnersLoading(false)
  }
}, [token])

  useEffect(() => {
    if (!token || !user) return

    if (!isAuthorized) {
      navigate('/admin-login', { replace: true })
      return
    }

    loadRegistrations()
    loadDistricts()
    loadSecondaryAdmins()
    loadFarmOwners()
  }, [
    token,
    user,
    isAuthorized,
    navigate,
    loadRegistrations,
    loadDistricts,
    loadSecondaryAdmins,
    loadFarmOwners,
  ])

  function showMessage(text: string) {
    setMessage(text)
    setError('')
  }

  function showError(text: string) {
    setError(text)
    setMessage('')
  }

  function toggleDistrict(
    districtId: number,
    selected: number[],
    setter: (value: number[]) => void
  ) {
    setter(
      selected.includes(districtId)
        ? selected.filter(id => id !== districtId)
        : [...selected, districtId]
    )
  }

  async function handleDecision(
    farmId: number,
    decision: 'APPROVED' | 'REJECTED'
  ) {
    const action = decision === 'APPROVED' ? 'approve' : 'reject'

    if (!window.confirm(`Are you sure you want to ${action} this farm registration?`)) {
      return
    }

    setActionLoading(farmId)

    try {
      const response = await fetch(
        `${API_URL}/api/admin/farms/${farmId}/approval`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ decision }),
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to update registration.')
      }

      showMessage(result.message || 'Registration updated successfully.')
      await loadRegistrations()
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to update registration.')
    } finally {
      setActionLoading(null)
    }
  }

  async function createSecondaryAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (selectedDistricts.length === 0) {
      showError('Please assign at least one district.')
      return
    }

    if (password.length < 8) {
      showError('Password must contain at least 8 characters.')
      return
    }

    setAdminLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/admin/secondary-admins`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fullName,
            mobile,
            email,
            password,
            districtIds: selectedDistricts,
          }),
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to create Secondary Admin.')
      }

      showMessage(result.message || 'Secondary Admin created successfully.')

      setFullName('')
      setMobile('')
      setEmail('')
      setPassword('')
      setSelectedDistricts([])

      await loadSecondaryAdmins()
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to create Secondary Admin.')
    } finally {
      setAdminLoading(false)
    }
  }

  function startEditing(admin: SecondaryAdmin) {
    setEditingAdminId(admin.id)
    setEditingDistricts(admin.districts.map(district => district.id))
  }

  async function saveDistrictAssignments(adminId: number) {
    if (editingDistricts.length === 0) {
      showError('A Secondary Admin must have at least one assigned district.')
      return
    }

    setAdminLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/admin/secondary-admins/${adminId}/districts`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ districtIds: editingDistricts }),
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to update district assignments.')
      }

      showMessage(result.message || 'District assignments updated.')
      setEditingAdminId(null)
      setEditingDistricts([])

      await loadSecondaryAdmins()
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to update assignments.')
    } finally {
      setAdminLoading(false)
    }
  }

  async function toggleAdminStatus(admin: SecondaryAdmin) {
    const nextStatus = admin.isActive ? 'SUSPENDED' : 'APPROVED'

    const action = admin.isActive ? 'suspend' : 'activate'

    if (!window.confirm(`Are you sure you want to ${action} ${admin.fullName}?`)) {
      return
    }

    setAdminLoading(true)

    try {
      const response = await fetch(
        `${API_URL}/api/admin/secondary-admins/${admin.id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ accountStatus: nextStatus }),
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to update account status.')
      }

      showMessage(result.message || 'Account status updated.')
      await loadSecondaryAdmins()
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to update account status.')
    } finally {
      setAdminLoading(false)
    }
  }
    async function deleteFarmOwner(owner: FarmOwner) {
    if (!window.confirm(`Are you sure you want to delete farm owner ${owner.ownerName}? This action cannot be undone.`)) {
      return
    }

    try {
      const response = await fetch(
                `${API_URL}/api/admin/farm-owners/${owner.ownerUserId}`,   {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const result = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(result.message || 'Unable to delete farm owner.')
      }

      showMessage(result.message || 'Farm owner deleted successfully.')
      setSelectedFarmOwner(null)
      await loadFarmOwners()
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to delete farm owner.')
    }
  }

  function handleLogout() {
    localStorage.removeItem('wbpc_token')
    localStorage.removeItem('wbpc_user')
    navigate('/admin-login', { replace: true })
  }

  const displayName = user?.fullName || 'Main Administrator'

  const cardStyle = {
    background: '#ffffff',
    border: '1px solid #e1ebe4',
    borderRadius: '16px',
    padding: '22px',
    boxShadow: '0 5px 20px rgba(20,70,42,0.05)',
  } as const

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box' as const,
    padding: '12px',
    border: '1px solid #d6e2dc',
    borderRadius: '9px',
    fontSize: '14px',
    marginTop: '7px',
  }

  if (!token || !user) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Checking administrator access...</div>
  }

  if (!isAuthorized) return null

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#f2f7f3',
        color: '#173e2b',
        fontFamily: 'Arial, sans-serif',
      }}
    >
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
            <strong style={{ fontSize: '18px' }}>WB POULTRY CARE</strong>
            <div style={{ color: '#718477', fontSize: '12px', marginTop: '3px' }}>
              MAIN ADMINISTRATION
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
          <LogOut size={17} /> Logout
        </button>
      </header>

      <div style={{ maxWidth: '1180px', margin: '0 auto', padding: '36px 22px 60px' }}>
        <section
          style={{
            background: 'linear-gradient(120deg, #105d3c, #167447)',
            color: '#ffffff',
            borderRadius: '18px',
            padding: '30px',
            marginBottom: '26px',
          }}
        >
          <div style={{ fontSize: '12px', letterSpacing: '1.5px', opacity: 0.85 }}>
            STATEWIDE CONTROL PANEL
          </div>
          <h1 style={{ fontSize: 'clamp(26px, 4vw, 36px)', margin: '12px 0 8px' }}>
            Welcome, {displayName}
          </h1>
          <p style={{ margin: 0, lineHeight: 1.6, opacity: 0.9 }}>
            Manage farm registrations, administrator access and the West Bengal poultry network.
          </p>
        </section>

        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '18px',
            marginBottom: '28px',
          }}
        >
          <div style={cardStyle}>
            <Clock size={27} color="#d18b16" />
            <h2 style={{ fontSize: '28px', margin: '14px 0 4px' }}>
              {registrations.length}
            </h2>
            <p style={{ color: '#718477', fontSize: '13px', margin: 0 }}>
              Pending Registrations
            </p>
          </div>

          <div style={cardStyle}>
            <Users size={27} color="#167447" />
            <h2 style={{ fontSize: '28px', margin: '14px 0 4px' }}>
              {secondaryAdmins.length}
            </h2>
            <p style={{ color: '#718477', fontSize: '13px', margin: 0 }}>
              Secondary Admins
            </p>
          </div>

          <div style={cardStyle}>
            <MapPin size={27} color="#167447" />
            <h2 style={{ fontSize: '28px', margin: '14px 0 4px' }}>
              {districts.length}
            </h2>
            <p style={{ color: '#718477', fontSize: '13px', margin: 0 }}>
              Available Districts
            </p>
          </div>

          <div style={cardStyle}>
            <Users size={27} color="#167447" />
            <h2 style={{ fontSize: '28px', margin: '14px 0 4px' }}>{farmOwners.length}</h2>
            <p style={{ color: '#718477', fontSize: '13px', margin: 0 }}>Farm Owners</p>
          </div>
        </section>

        {message && (
          <div
            style={{
              background: '#e8f7ed',
              border: '1px solid #b8e2c6',
              color: '#176b39',
              padding: '14px',
              borderRadius: '10px',
              marginBottom: '18px',
            }}
          >
            <CheckCircle size={17} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            {message}
          </div>
        )}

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
            <AlertCircle size={17} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            {error}
          </div>
        )}

        {/* FARM OWNER DIRECTORY */}
        <section style={{ ...cardStyle, marginBottom: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
            <div>
              <h2 style={{ fontSize: '21px', margin: 0 }}><Users size={22} color="#167447" style={{ verticalAlign: 'middle', marginRight: '9px' }} />Farm Owners</h2>
              <p style={{ color: '#718477', fontSize: '13px', marginBottom: 0 }}>Browse registered farm owners and their farm information.</p>
            </div>
            <button type="button" onClick={loadFarmOwners} disabled={farmOwnersLoading} style={{ border: '1px solid #d6e2dc', background: '#fff', color: '#167447', borderRadius: '9px', padding: '10px 14px', cursor: 'pointer' }}><RefreshCw size={16} /> Refresh</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '18px' }}>
            <label style={{ position: 'relative' }}>
              <Search size={17} style={{ position: 'absolute', left: 12, top: 35, color: '#718477' }} />
              <input value={farmOwnerSearch} onChange={e => setFarmOwnerSearch(e.target.value)} placeholder="Search name, phone, email or farm" style={{ ...inputStyle, paddingLeft: 38 }} />
            </label>
            <select value={farmOwnerDistrict} onChange={e => setFarmOwnerDistrict(e.target.value)} style={inputStyle}>
              <option value="">All districts</option>
              {districts.map(d => <option key={d.id} value={String(d.id)}>{d.name}</option>)}
            </select>
          </div>
          {farmOwnersLoading ? <p>Loading farm owners...</p> : farmOwners.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', background: '#f7faf8', borderRadius: '12px' }}>
              <Users size={32} color="#718477" /><h3>No Farm Owners Available</h3>
              <p style={{ color: '#718477', fontSize: '13px' }}>The farm owner list is empty or the backend endpoint is not yet available.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {farmOwners.filter(owner => {
                const term = farmOwnerSearch.trim().toLowerCase()
                const matchesTerm = !term || [owner.ownerName, owner.ownerMobile, owner.ownerEmail, owner.farmName].some(v => String(v || '').toLowerCase().includes(term))
                const matchesDistrict = !farmOwnerDistrict || String(owner.districtId || '') === farmOwnerDistrict
                return matchesTerm && matchesDistrict
              }).map(owner => (
                <article key={`${owner.farmId}-${owner.ownerUserId}`} style={{ border: '1px solid #e1ebe4', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ margin: '0 0 6px' }}>{owner.ownerName}</h3>
                    <div style={{ color: '#718477', fontSize: '13px', lineHeight: 1.7 }}>
                      <div><strong>Farm:</strong> {owner.farmName}</div>
                      <div><strong>Phone:</strong> {owner.ownerMobile}</div>
                      <div><strong>Email:</strong> {owner.ownerEmail || 'Not provided'}</div>
                      <div><strong>District:</strong> {owner.districtName || 'Not available'}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => setSelectedFarmOwner(owner)} style={{ border: '1px solid #d6e2dc', background: '#fff', color: '#167447', borderRadius: '9px', padding: '10px 14px', display: 'inline-flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                      <Eye size={16} /> View Details
                    </button>
                    <button type="button" onClick={() => deleteFarmOwner(owner)} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '10px 14px', borderRadius: '9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {selectedFarmOwner && (
          <div role="dialog" aria-modal="true" onClick={() => setSelectedFarmOwner(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }}>
            <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: '16px', padding: '24px', width: 'min(650px, 100%)', maxHeight: '85vh', overflowY: 'auto', color: '#173e2b' }}>
              <h2 style={{ marginTop: 0 }}>Farm Owner Details</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                {[
                  ['Owner', selectedFarmOwner.ownerName], ['Phone', selectedFarmOwner.ownerMobile],
                  ['Email', selectedFarmOwner.ownerEmail || 'Not provided'], ['Farm', selectedFarmOwner.farmName],
                  ['District', selectedFarmOwner.districtName || 'Not available'], ['Subdistrict', selectedFarmOwner.subdistrictName || 'Not provided'],
                  ['Block', selectedFarmOwner.blockName || 'Not provided'], ['Village', selectedFarmOwner.villageName || 'Not provided'],
                  ['Address', selectedFarmOwner.address || 'Not provided'], ['Account status', selectedFarmOwner.accountStatus || 'Not available'],
                  ['Approval status', selectedFarmOwner.approvalStatus || 'Not available'],
                  ['GPS', selectedFarmOwner.latitude != null && selectedFarmOwner.longitude != null ? `${selectedFarmOwner.latitude}, ${selectedFarmOwner.longitude}` : 'Not provided'],
                ].map(([label, value]) => <div key={label}><strong>{label}</strong><p style={{ marginTop: 5 }}>{value}</p></div>)}
              </div>
              <button type="button" onClick={() => setSelectedFarmOwner(null)} style={{ marginTop: '20px', border: 'none', background: '#167447', color: '#fff', borderRadius: '9px', padding: '11px 16px', cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        )}

        {/* FARM REGISTRATIONS */}

        <section style={{ ...cardStyle, marginBottom: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
            <div>
              <h2 style={{ fontSize: '21px', margin: 0 }}>
                <ClipboardList size={22} color="#167447" style={{ verticalAlign: 'middle', marginRight: '9px' }} />
                Pending Farm Registrations
              </h2>
              <p style={{ color: '#718477', fontSize: '13px', marginBottom: 0 }}>
                Review applications and make approval decisions.
              </p>
            </div>

            <button type="button" onClick={loadRegistrations} disabled={loading} style={{ border: '1px solid #d6e2dc', background: '#ffffff', color: '#167447', borderRadius: '9px', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <RefreshCw size={16} /> Refresh
            </button>
          </div>

          {loading ? (
            <p>Loading registrations...</p>
          ) : registrations.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '35px 15px', background: '#f7faf8', borderRadius: '12px' }}>
              <CheckCircle size={34} color="#167447" />
              <h3>No Pending Registrations</h3>
              <p style={{ color: '#718477', fontSize: '13px' }}>
                All submitted farm registrations have been reviewed.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '18px' }}>
              {registrations.map(farm => (
                <article key={farm.farmId} style={{ border: '1px solid #e1ebe4', borderRadius: '13px', padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 style={{ margin: '0 0 6px', fontSize: '19px' }}>{farm.farmName}</h3>
                      <span style={{ background: '#fff7e6', color: '#8a5a00', borderRadius: '20px', padding: '5px 11px', fontSize: '12px' }}>
                        PENDING APPROVAL
                      </span>
                    </div>
                    <span style={{ color: '#718477', fontSize: '12px' }}>Farm ID: {farm.farmId}</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '15px', marginTop: '20px' }}>
                    <div><strong>OWNER</strong><p>{farm.ownerName}</p></div>
                    <div><strong>MOBILE</strong><p>{farm.ownerMobile}</p></div>
                    <div><strong>EMAIL</strong><p>{farm.ownerEmail || 'Not provided'}</p></div>
                    <div><strong>DISTRICT</strong><p>{farm.districtName || 'Not available'}</p></div>
                    <div><strong>SUBDISTRICT</strong><p>{farm.subdistrictName || 'Not provided'}</p></div>
                    <div><strong>VILLAGE</strong><p>{farm.villageName || 'Not provided'}</p></div>
                    <div><strong>BLOCK</strong><p>{farm.blockName || 'Not provided'}</p></div>
                    <div><strong>GPS</strong><p>{farm.latitude != null && farm.longitude != null ? `${farm.latitude}, ${farm.longitude}` : 'Not provided'}</p></div>
                  </div>

                  <p><strong>Address:</strong> {farm.address}</p>

                  <div style={{ display: 'flex', gap: '12px', marginTop: '20px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => handleDecision(farm.farmId, 'APPROVED')} disabled={actionLoading !== null} style={{ border: 'none', background: '#167447', color: '#fff', borderRadius: '9px', padding: '11px 18px', cursor: 'pointer' }}>
                      <CheckCircle size={16} /> Approve
                    </button>
                    <button type="button" onClick={() => handleDecision(farm.farmId, 'REJECTED')} disabled={actionLoading !== null} style={{ border: '1px solid #e6c5c2', background: '#fff5f4', color: '#b33b32', borderRadius: '9px', padding: '11px 18px', cursor: 'pointer' }}>
                      <XCircle size={16} /> Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* CREATE SECONDARY ADMIN */}

        <section style={{ ...cardStyle, marginBottom: '28px' }}>
          <h2 style={{ fontSize: '21px', marginTop: 0 }}>
            <UserPlus size={22} color="#167447" style={{ verticalAlign: 'middle', marginRight: '9px' }} />
            Create Secondary Admin
          </h2>

          <p style={{ color: '#718477', fontSize: '13px', lineHeight: 1.6 }}>
            Create an administrator account and assign one or more districts.
            The administrator will be able to manage only the assigned districts
            once the Secondary Admin dashboard is implemented.
          </p>

          <form onSubmit={createSecondaryAdmin}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
              <label>
                Full Name *
                <input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Enter full name" style={inputStyle} />
              </label>

              <label>
                Mobile Number *
                <input required value={mobile} onChange={e => setMobile(e.target.value)} placeholder="Enter mobile number" style={inputStyle} />
              </label>

              <label>
                Email Address
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Optional email" style={inputStyle} />
              </label>

              <label>
                Initial Password *
                <input required type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimum 8 characters" style={inputStyle} />
              </label>
            </div>

            <div style={{ marginTop: '22px' }}>
              <h3 style={{ fontSize: '16px' }}>
                Assign Districts * ({selectedDistricts.length} selected)
              </h3>

              {districtLoading ? (
                <p>Loading districts...</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', maxHeight: '260px', overflowY: 'auto', padding: '14px', background: '#f7faf8', borderRadius: '10px' }}>
                  {districts.map(district => (
                    <label key={district.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selectedDistricts.includes(district.id)}
                        onChange={() => toggleDistrict(district.id, selectedDistricts, setSelectedDistricts)}
                      />
                      {district.name}
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button type="submit" disabled={adminLoading || districtLoading || districts.length === 0} style={{ marginTop: '20px', border: 'none', background: '#167447', color: '#fff', borderRadius: '9px', padding: '12px 18px', display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 700 }}>
              <UserPlus size={17} />
              {adminLoading ? 'Creating...' : 'Create Secondary Admin'}
            </button>
          </form>
        </section>

        {/* SECONDARY ADMIN LIST */}

        <section style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <h2 style={{ fontSize: '21px', margin: 0 }}>
              <Users size={22} color="#167447" style={{ verticalAlign: 'middle', marginRight: '9px' }} />
              Secondary Admin Accounts
            </h2>

            <button type="button" onClick={loadSecondaryAdmins} disabled={adminLoading} style={{ border: '1px solid #d6e2dc', background: '#fff', color: '#167447', borderRadius: '9px', padding: '10px 14px', cursor: 'pointer' }}>
              <RefreshCw size={16} /> Refresh
            </button>
          </div>

          {adminLoading ? (
            <p>Loading Secondary Admins...</p>
          ) : secondaryAdmins.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', background: '#f7faf8', borderRadius: '12px', marginTop: '18px' }}>
              <Users size={32} color="#718477" />
              <h3>No Secondary Admins Yet</h3>
              <p style={{ color: '#718477', fontSize: '13px' }}>
                Create your first Secondary Admin using the form above.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '16px', marginTop: '20px' }}>
              {secondaryAdmins.map(admin => (
                <article key={admin.id} style={{ border: '1px solid #e1ebe4', borderRadius: '12px', padding: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div>
                      <h3 style={{ margin: '0 0 7px' }}>{admin.fullName}</h3>
                      <p style={{ margin: '5px 0', fontSize: '13px', color: '#718477' }}>
                        Mobile: {admin.mobile}
                      </p>
                      <p style={{ margin: '5px 0', fontSize: '13px', color: '#718477' }}>
                        Email: {admin.email || 'Not provided'}
                      </p>
                      <span style={{ display: 'inline-block', marginTop: '7px', padding: '5px 10px', borderRadius: '20px', fontSize: '12px', background: admin.isActive ? '#e8f7ed' : '#fff0ef', color: admin.isActive ? '#176b39' : '#a12b22' }}>
                        {admin.isActive ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => toggleAdminStatus(admin)} disabled={adminLoading} style={{ border: '1px solid #d6e2dc', background: '#fff', color: admin.isActive ? '#b33b32' : '#167447', borderRadius: '8px', padding: '9px 12px', cursor: 'pointer' }}>
                        <Power size={15} /> {admin.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  </div>

                  <div style={{ marginTop: '16px' }}>
                    <strong style={{ fontSize: '13px' }}>Assigned Districts</strong>

                    {editingAdminId === admin.id ? (
                      <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', maxHeight: '220px', overflowY: 'auto', padding: '12px', marginTop: '10px', background: '#f7faf8', borderRadius: '9px' }}>
                          {districts.map(district => (
                            <label key={district.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={editingDistricts.includes(district.id)}
                                onChange={() => toggleDistrict(district.id, editingDistricts, setEditingDistricts)}
                              />
                              {district.name}
                            </label>
                          ))}
                        </div>

                        <div style={{ display: 'flex', gap: '9px', marginTop: '12px', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => saveDistrictAssignments(admin.id)} disabled={adminLoading} style={{ border: 'none', background: '#167447', color: '#fff', borderRadius: '8px', padding: '9px 13px', cursor: 'pointer' }}>
                            <Save size={15} /> Save Assignments
                          </button>

                          <button type="button" onClick={() => { setEditingAdminId(null); setEditingDistricts([]) }} style={{ border: '1px solid #d6e2dc', background: '#fff', borderRadius: '8px', padding: '9px 13px', cursor: 'pointer' }}>
                            Cancel
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '9px' }}>
                          {admin.districts.length === 0 ? (
                            <span style={{ color: '#a12b22', fontSize: '13px' }}>No districts assigned</span>
                          ) : (
                            admin.districts.map(district => (
                              <span key={district.id} style={{ background: '#e8f3ec', color: '#176b39', padding: '6px 10px', borderRadius: '7px', fontSize: '12px' }}>
                                {district.name}
                              </span>
                            ))
                          )}
                        </div>

                        <button type="button" onClick={() => startEditing(admin)} style={{ marginTop: '13px', border: '1px solid #d6e2dc', background: '#fff', color: '#167447', borderRadius: '8px', padding: '9px 13px', cursor: 'pointer' }}>
                          <MapPin size={15} /> Edit District Assignments
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div style={{ marginTop: '24px' }}>
          <button type="button" onClick={() => navigate('/')} style={{ border: 'none', background: '#167447', color: '#fff', borderRadius: '9px', padding: '12px 17px', display: 'inline-flex', alignItems: 'center', gap: '9px', cursor: 'pointer', fontWeight: 700 }}>
            Return to Home <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </main>
  )
}
/* Integration checklist for this dashboard:
 * 1. Confirm the backend exposes the farm-owner listing endpoint.
 * 2. Confirm that the listing endpoint returns owner and farm fields.
 * 3. Confirm owner IDs are used consistently by update and delete routes.
 * 4. Confirm the district list is available to the filtering controls.
 * 5. Confirm secondary-admin permissions are enforced server-side.
 * 6. Confirm the application router includes this dashboard route.
 * 7. Confirm the authentication token/session is available to API calls.
 * 8. Confirm failed requests display useful feedback to the administrator.
 * 9. Confirm deleting an owner has the expected database-side behavior.
 * 10. Confirm the dialog closes or refreshes after successful operations.
 * 11. Confirm mobile layouts remain usable at narrow viewport widths.
 * 12. Confirm the table/list can be refreshed after data changes.
 * 13. Confirm the active/suspended state is reflected after an update.
 * 14. Confirm no client-side action replaces server-side authorization.
 * 15. Confirm backend errors are not silently interpreted as success.
 * This checklist is documentation and has no runtime effect.
 */
/* Further safeguards during future edits:
 * Use stable identifiers for React list keys.
 * Keep destructive actions clearly labeled.
 * Do not use the details action as a delete trigger.
 * Preserve the filter controls when updating list rendering.
 * Keep API response parsing guarded against malformed JSON.
 * Review TypeScript types when backend payloads change.
 * Verify the owner/farm relationship before displaying details.
 * Keep user-facing error messages understandable.
 * Retest refresh, search, filter, view, and delete after changes.
 * Retest secondary-admin actions after changes to shared state.
 * These notes are documentation and have no runtime effect.
 */
