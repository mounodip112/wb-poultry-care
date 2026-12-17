
import { useEffect, useState, type FormEvent } from 'react'

const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

type LocationItem = {
  id: number
  lgdCode: string
  name: string
}

type ApiResponse = {
  success: boolean
  districts?: LocationItem[]
  subdistricts?: LocationItem[]
  villages?: LocationItem[]
  message?: string
}

const initialForm = {
  fullName: '',
  age: '',
  gender: '',
  mobile: '',
  email: '',
  password: '',
  confirmPassword: '',
  farmName: '',
  poultryType: '',
  capacity: '',
  sheds: '',
  experience: '',
  pinCode: '',
  address: '',
  districtId: '',
  subdistrictId: '',
  villageId: '',
  latitude: '',
  longitude: '',
}

export default function Register() {
  const [form, setForm] = useState(initialForm)

  const [districts, setDistricts] = useState<LocationItem[]>([])
  const [subdistricts, setSubdistricts] = useState<LocationItem[]>([])
  const [villages, setVillages] = useState<LocationItem[]>([])

  const [loadingDistricts, setLoadingDistricts] = useState(true)
  const [loadingSubdistricts, setLoadingSubdistricts] = useState(false)
  const [loadingVillages, setLoadingVillages] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // LOAD DISTRICTS
  useEffect(() => {
    let active = true

    async function loadDistricts() {
      try {
        setLoadingDistricts(true)

        const response = await fetch(
          `${API_BASE}/api/locations/districts`,
        )

        const result: ApiResponse = await response.json()

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || 'Could not load districts.',
          )
        }

        if (active) {
          setDistricts(result.districts || [])
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load districts.',
          )
        }
      } finally {
        if (active) setLoadingDistricts(false)
      }
    }

    loadDistricts()

    return () => {
      active = false
    }
  }, [])

  // LOAD SUBDISTRICTS WHEN DISTRICT CHANGES
  useEffect(() => {
    let active = true

    setSubdistricts([])
    setVillages([])

    setForm((current) => ({
      ...current,
      subdistrictId: '',
      villageId: '',
    }))

    if (!form.districtId) {
      return () => {
        active = false
      }
    }

    async function loadSubdistricts() {
      try {
        setLoadingSubdistricts(true)

        const response = await fetch(
          `${API_BASE}/api/locations/districts/${form.districtId}/subdistricts`,
        )

        const result: ApiResponse = await response.json()

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || 'Could not load subdistricts.',
          )
        }

        if (active) {
          setSubdistricts(result.subdistricts || [])
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load subdistricts.',
          )
        }
      } finally {
        if (active) setLoadingSubdistricts(false)
      }
    }

    loadSubdistricts()

    return () => {
      active = false
    }
  }, [form.districtId])

  // LOAD VILLAGES WHEN SUBDISTRICT CHANGES
  useEffect(() => {
    let active = true

    setVillages([])

    setForm((current) => ({
      ...current,
      villageId: '',
    }))

    if (!form.subdistrictId) {
      return () => {
        active = false
      }
    }

    async function loadVillages() {
      try {
        setLoadingVillages(true)

        const response = await fetch(
          `${API_BASE}/api/locations/subdistricts/${form.subdistrictId}/villages`,
        )

        const result: ApiResponse = await response.json()

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || 'Could not load villages.',
          )
        }

        if (active) {
          setVillages(result.villages || [])
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load villages.',
          )
        }
      } finally {
        if (active) setLoadingVillages(false)
      }
    }

    loadVillages()

    return () => {
      active = false
    }
  }, [form.subdistrictId])

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.target

    setError('')
    setSuccess('')

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (form.password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }

    if (form.password !== form.confirmPassword) {
      setError('Password and confirm password do not match.')
      return
    }

    if (!form.districtId) {
      setError('Please select your district.')
      return
    }

    setSubmitting(true)

    try {
      const selectedSubdistrict = subdistricts.find(
        (item) => String(item.id) === form.subdistrictId,
      )

      const selectedVillage = villages.find(
        (item) => String(item.id) === form.villageId,
      )

      const payload = {
        fullName: form.fullName.trim(),
        age: form.age ? Number(form.age) : null,
        gender: form.gender || null,
        mobile: form.mobile.trim(),
        email: form.email.trim() || null,
        password: form.password,
        farmName: form.farmName.trim(),
        poultryType: form.poultryType || null,
        capacity: form.capacity ? Number(form.capacity) : null,
        sheds: form.sheds ? Number(form.sheds) : null,
        experience: form.experience || null,
        pinCode: form.pinCode.trim() || null,
        address: form.address.trim(),
        districtId: Number(form.districtId),
        subdistrictName: selectedSubdistrict?.name || null,
        villageName: selectedVillage?.name || null,
        latitude: form.latitude || null,
        longitude: form.longitude || null,
      }

      const response = await fetch(
        `${API_BASE}/api/auth/register`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      )

      const result = await response.json()

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Registration failed.',
        )
      }

      setSuccess(
        result.message ||
          'Registration submitted successfully. Awaiting administrator approval.',
      )

      setForm(initialForm)
      setSubdistricts([])
      setVillages([])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Registration failed. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 14px',
    border: '1px solid #d6e2dc',
    borderRadius: '9px',
    fontSize: '14px',
    background: '#fff',
    color: '#173c2b',
    outline: 'none',
    boxSizing: 'border-box',
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    marginBottom: '7px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#244b37',
  }

  const fieldStyle: React.CSSProperties = {
    marginBottom: '18px',
  }

  const sectionStyle: React.CSSProperties = {
    marginTop: '28px',
    marginBottom: '18px',
    paddingBottom: '10px',
    borderBottom: '1px solid #e0ebe4',
    color: '#17633e',
    fontSize: '17px',
    fontWeight: 700,
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        padding: '40px 18px',
        background: '#f3f8f4',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <div
        style={{
          maxWidth: '850px',
          margin: '0 auto',
          background: '#ffffff',
          borderRadius: '18px',
          padding: '32px',
          boxShadow: '0 8px 35px rgba(20, 70, 42, 0.09)',
        }}
      >
        <header style={{ textAlign: 'center', marginBottom: '30px' }}>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '2px',
              color: '#16804d',
            }}
          >
            WB POULTRY CARE
          </div>

          <h1
            style={{
              color: '#173e2b',
              fontSize: '29px',
              margin: '12px 0 8px',
            }}
          >
            Farm Owner Registration
          </h1>

          <p style={{ color: '#6b7f72', fontSize: '14px' }}>
            Register your poultry farm in West Bengal.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            style={{
              padding: '13px',
              borderRadius: '8px',
              background: '#fff0ef',
              color: '#b42318',
              marginBottom: '20px',
              fontSize: '14px',
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            style={{
              padding: '15px',
              borderRadius: '8px',
              background: '#eaf8ef',
              color: '#17633e',
              marginBottom: '20px',
              fontSize: '14px',
            }}
          >
            <strong>Registration received!</strong>
            <p>{success}</p>
            Your application will remain pending until an administrator
            reviews it.
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <h2 style={sectionStyle}>1. Owner Information</h2>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="fullName">
              Full Name *
            </label>
            <input
              id="fullName"
              name="fullName"
              value={form.fullName}
              onChange={handleChange}
              placeholder="Enter your full name"
              style={inputStyle}
              required
            />
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="age">Age</label>
            <input id="age" name="age" type="number" min="18" max="120" value={form.age} onChange={handleChange} placeholder="Your age" style={inputStyle} />
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="gender">Gender</label>
            <select id="gender" name="gender" value={form.gender} onChange={handleChange} style={inputStyle}>
              <option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option><option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="mobile">
              Mobile Number *
            </label>
            <input
              id="mobile"
              name="mobile"
              type="tel"
              value={form.mobile}
              onChange={handleChange}
              placeholder="Enter mobile number"
              style={inputStyle}
              required
            />
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="email">
              Email Address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Enter email address (optional)"
              style={inputStyle}
            />
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="password">
              Password *
            </label>
            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Minimum 8 characters"
              style={inputStyle}
              minLength={8}
              required
            />
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="confirmPassword">
              Confirm Password *
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Enter password again"
              style={inputStyle}
              required
            />
          </div>

          <h2 style={sectionStyle}>2. Farm Information</h2>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="farmName">
              Farm Name *
            </label>
            <input
              id="farmName"
              name="farmName"
              value={form.farmName}
              onChange={handleChange}
              placeholder="Enter poultry farm name"
              style={inputStyle}
              required
            />
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="poultryType">Poultry Type</label>
            <select id="poultryType" name="poultryType" value={form.poultryType} onChange={handleChange} style={inputStyle}>
              <option value="">Select type</option><option>Broiler</option><option>Layer</option><option>Backyard Poultry</option><option>Breeder</option><option>Duck Farming</option><option>Other</option>
            </select>
          </div>

          <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:'16px'}}>
            <div style={fieldStyle}><label style={labelStyle} htmlFor="capacity">Farm capacity (birds)</label><input id="capacity" name="capacity" type="number" min="0" value={form.capacity} onChange={handleChange} style={inputStyle} placeholder="Bird capacity"/></div>
            <div style={fieldStyle}><label style={labelStyle} htmlFor="sheds">Number of sheds</label><input id="sheds" name="sheds" type="number" min="0" value={form.sheds} onChange={handleChange} style={inputStyle} placeholder="Sheds"/></div>
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="experience">Farming experience</label>
            <select id="experience" name="experience" value={form.experience} onChange={handleChange} style={inputStyle}>
              <option value="">Select experience</option><option>Less than 1 year</option><option>1–3 years</option><option>4–5 years</option><option>6–10 years</option><option>More than 10 years</option>
            </select>
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="address">
              Full Farm Address *
            </label>
            <textarea
              id="address"
              name="address"
              value={form.address}
              onChange={handleChange}
              placeholder="Enter complete farm address"
              style={{
                ...inputStyle,
                minHeight: '95px',
                resize: 'vertical',
              }}
              required
            />
          </div>

          <h2 style={sectionStyle}>3. Farm Location</h2>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="pinCode">PIN Code</label>
            <input id="pinCode" name="pinCode" inputMode="numeric" maxLength={6} value={form.pinCode} onChange={handleChange} placeholder="6-digit PIN code" style={inputStyle}/>
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="districtId">
              District *
            </label>
            <select
              id="districtId"
              name="districtId"
              value={form.districtId}
              onChange={handleChange}
              style={inputStyle}
              required
            >
              <option value="">
                {loadingDistricts
                  ? 'Loading districts...'
                  : 'Select district'}
              </option>

              {districts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="subdistrictId">
              Subdistrict
            </label>
            <select
              id="subdistrictId"
              name="subdistrictId"
              value={form.subdistrictId}
              onChange={handleChange}
              style={inputStyle}
              disabled={!form.districtId || loadingSubdistricts}
            >
              <option value="">
                {!form.districtId
                  ? 'Select district first'
                  : loadingSubdistricts
                    ? 'Loading subdistricts...'
                    : 'Select subdistrict'}
              </option>

              {subdistricts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="villageId">
              Village
            </label>
            <select
              id="villageId"
              name="villageId"
              value={form.villageId}
              onChange={handleChange}
              style={inputStyle}
              disabled={!form.subdistrictId || loadingVillages}
            >
              <option value="">
                {!form.subdistrictId
                  ? 'Select subdistrict first'
                  : loadingVillages
                    ? 'Loading villages...'
                    : 'Select village'}
              </option>

              {villages.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <p
            style={{
              fontSize: '12px',
              color: '#718477',
              marginTop: '-5px',
            }}
          >
            Development block selection will be added after its
            verified administrative relationship is available.
          </p>

          <button type="button" onClick={() => {
            if (!navigator.geolocation) { setError('Geolocation is not supported on this device.'); return }
            navigator.geolocation.getCurrentPosition(
              (position) => setForm(current => ({...current, latitude: String(position.coords.latitude), longitude: String(position.coords.longitude)})),
              () => setError('Could not get GPS location. Allow location access and try again.'),
              { enableHighAccuracy: true, timeout: 15000 }
            )
          }} style={{width:'100%', padding:'12px', marginBottom:'16px', border:'1px solid #167447', borderRadius:'9px', background:'#eef8f1', color:'#167447', fontWeight:700, cursor:'pointer'}}>
            📍 Use My Current GPS Location
          </button>

          <h2 style={sectionStyle}>4. GPS Coordinates (Optional)</h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
            }}
          >
            <div style={fieldStyle}>
              <label style={labelStyle} htmlFor="latitude">
                Latitude
              </label>
              <input
                id="latitude"
                name="latitude"
                type="number"
                step="any"
                value={form.latitude}
                onChange={handleChange}
                placeholder="Example: 23.5204"
                style={inputStyle}
              />
            </div>

            <div style={fieldStyle}>
              <label style={labelStyle} htmlFor="longitude">
                Longitude
              </label>
              <input
                id="longitude"
                name="longitude"
                type="number"
                step="any"
                value={form.longitude}
                onChange={handleChange}
                placeholder="Example: 87.3119"
                style={inputStyle}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || loadingDistricts}
            style={{
              width: '100%',
              padding: '15px',
              marginTop: '18px',
              border: 'none',
              borderRadius: '10px',
              background:
                submitting || loadingDistricts
                  ? '#8eaa99'
                  : '#167447',
              color: '#ffffff',
              fontSize: '15px',
              fontWeight: 700,
              cursor:
                submitting || loadingDistricts
                  ? 'not-allowed'
                  : 'pointer',
            }}
          >
            {submitting
              ? 'Submitting Registration...'
              : 'Submit Farm Registration'}
          </button>

          <p
            style={{
              textAlign: 'center',
              fontSize: '12px',
              color: '#718477',
              marginTop: '16px',
            }}
          >
            Your registration requires administrator approval.
          </p>
        </form>
      </div>
    </main>
  )
}
