import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Routes, Route, Navigate } from 'react-router-dom'
import Register from './pages/Register'
import Login from './pages/login'
import AdminLogin from './pages/AdminLogin'
import AdminDashboard from './pages/AdminDashboard'
import SecondaryAdminDashboard from './pages/SecondaryAdminDashboard'
import FarmOwnerDashboard from './pages/FarmOwnerDashboard'
import ManagePoultryBatches from './pages/ManagePoultryBatches'
import DailyFarmReport from './pages/DailyFarmReport'
import FarmMonitoring from './pages/FarmMonitoring'
import FarmAlerts from './pages/FarmAlerts'
import ForgotPassword from './pages/ForgotPassword'

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronRight,
  Droplets,
  Globe2,
  HeartPulse,
  Leaf,
  MapPin,
  Menu,
  ShieldCheck,
  Sprout,
  Thermometer,
  Users,
  Wind,
  X,
  Zap,
} from 'lucide-react'

import MapMonitoring from './pages/MapMonitoring'
import './App.css'

const safetyZones = [
  {
    number: '01',
    title: 'Safe',
    description: 'Fully safe',
    detail: 'Normal farm conditions.',
    color: 'green',
  },
  {
    number: '02',
    title: 'Warning',
    description: 'Little safe',
    detail: 'Closer monitoring recommended.',
    color: 'yellow',
  },
  {
    number: '03',
    title: 'Risk',
    description: 'Little danger',
    detail: 'Corrective action recommended.',
    color: 'orange',
  },
  {
    number: '04',
    title: 'Critical',
    description: 'Fully danger',
    detail: 'Immediate attention required.',
    color: 'red',
  },
]

const monitoringItems = [
  {
    icon: <Thermometer />,
    title: 'Temperature',
    value: 'Monitoring',
    color: 'temperature',
  },
  {
    icon: <Droplets />,
    title: 'Humidity',
    value: 'Monitoring',
    color: 'humidity',
  },
  {
    icon: <Wind />,
    title: 'Air Quality',
    value: 'NH₃ / CO₂',
    color: 'air',
  },
  {
    icon: <HeartPulse />,
    title: 'Flock Health',
    value: 'Daily records',
    color: 'health',
  },
]

const features = [
  {
    icon: <Globe2 />,
    title: 'West Bengal Farm Map',
    description:
      'Explore registered poultry farms across all districts of West Bengal through an interactive geographical map.',
  },
  {
    icon: <Activity />,
    title: 'Smart Farm Monitoring',
    description:
      'Keep track of temperature, humidity, air quality and important poultry health information.',
  },
  {
    icon: <BarChart3 />,
    title: 'Farm Analytics',
    description:
      'Understand farm performance through historical records, reports and visual data analysis.',
  },
  {
    icon: <Bell />,
    title: 'Alerts and Notifications',
    description:
      'Communicate warnings, important instructions and corrective actions to the responsible people.',
  },
  {
    icon: <Users />,
    title: 'Three-Level Management',
    description:
      'Connect Main Admin, Secondary Admins and Poultry Farm Owners through controlled access.',
  },
  {
    icon: <HeartPulse />,
    title: 'Poultry Health Records',
    description:
      'Maintain mortality, growth, feed consumption, water consumption and egg production records.',
  },
]

const managementLevels = [
  {
    number: '01',
    title: 'Main Admin',
    subtitle: 'Statewide Administration',
    icon: <ShieldCheck />,
    description:
      'Complete authority over the platform, administrator accounts, district assignments, farm records and statewide supervision.',
  },
  {
    number: '02',
    title: 'Secondary Admin',
    subtitle: 'District Administration',
    icon: <Users />,
    description:
      'Supervises assigned districts, verifies farm registrations, communicates with owners and reports to Main Admin.',
  },
  {
    number: '03',
    title: 'Farm Owner',
    subtitle: 'Farm Management',
    icon: <Sprout />,
    description:
      'Registers a poultry farm, submits daily information, maintains health records and receives farm-related instructions.',
  },
]

const statistics = [
  { number: '23', label: 'West Bengal Districts', icon: <MapPin /> },
  { number: '03', label: 'Management Levels', icon: <Users /> },
  { number: '04', label: 'Safety Zones', icon: <ShieldCheck /> },
  { number: '24/7', label: 'Designed for 24/7 Access', icon: <Activity /> },
]

function SectionHeading({
  label,
  title,
  description,
}: {
  label: string
  title: string
  description: string
}) {
  return (
    <div className="section-heading">
      <span className="section-label">{label}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}

function TrendChart() {
  return (
    <div className="chart-area">
      <div className="chart-legend">
        <span>
          <i className="legend-green" /> Farm trend
        </span>
        <span>
          <i className="legend-gold" /> Comparison
        </span>
      </div>

      <svg
        className="trend-chart"
        viewBox="0 0 420 170"
        role="img"
        aria-label="Illustrative farm trend chart"
      >
        <defs>
          <linearGradient id="greenArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#42dfa5" stopOpacity=".28" />
            <stop offset="100%" stopColor="#42dfa5" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[25, 60, 95, 130].map((y) => (
          <line
            key={y}
            x1="10"
            x2="410"
            y1={y}
            y2={y}
            stroke="rgba(255,255,255,.10)"
            strokeDasharray="4 5"
          />
        ))}

        <path
          d="M10 130 C45 105 65 115 95 90 S145 120 175 75 S220 48 245 80 S295 110 325 65 S370 45 410 25 L410 150 L10 150Z"
          fill="url(#greenArea)"
        />

        <path
          d="M10 130 C45 105 65 115 95 90 S145 120 175 75 S220 48 245 80 S295 110 325 65 S370 45 410 25"
          fill="none"
          stroke="#52e8b2"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <path
          d="M10 105 C45 90 65 65 95 80 S145 110 175 95 S220 105 245 70 S295 80 325 90 S370 60 410 55"
          fill="none"
          stroke="#e5c477"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
          (day, index) => (
            <text
              key={day}
              x={10 + index * 65}
              y="165"
              fill="#91a89b"
              fontSize="10"
            >
              {day}
            </text>
          ),
        )}
      </svg>

      <span className="demo-caption">
        Illustrative demonstration data · Not live farm readings
      </span>
    </div>
  )
}

/* =====================================================
   HOME PAGE
   ===================================================== */

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [storedUser] = useState(() => {
    try {
      const raw = localStorage.getItem('wbpc_user')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })
  const hasToken = Boolean(localStorage.getItem('wbpc_token'))
  const role = storedUser?.role || ''
  const isAdminRole = role === 'MAIN_ADMIN' || role === 'SECONDARY_ADMIN'
  const reduceMotion = useReducedMotion()

  const closeMenu = () => setMenuOpen(false)

  const reveal = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 30 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.65 },
      }

  return (
    <div className="app">
      {/* NAVIGATION */}

      <header className="navbar">
        <a href="#home" className="brand" onClick={closeMenu}>
          <div className="brand-icon">
            <ShieldCheck size={29} />
          </div>

          <div className="brand-text">
            <h2>WB Poultry Care</h2>
            <span>SMART POULTRY FARMING FOR WEST BENGAL</span>
          </div>
        </a>

        <nav
          id="primary-navigation"
          className={menuOpen ? 'nav-links active' : 'nav-links'}
        >
          <a href="#home" onClick={closeMenu}>
            Home
          </a>

          <a href="#about" onClick={closeMenu}>
            About
          </a>

          <a href="#features" onClick={closeMenu}>
            Features
          </a>

          <a href="/map-monitoring" onClick={closeMenu}>
            Map Monitoring
          </a>

          <a href="#zones" onClick={closeMenu}>
            Safety Zones
          </a>
        </nav>

        {hasToken && storedUser ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <details style={{ position: 'relative' }}>
              <summary className="nav-login" style={{ cursor: 'pointer', listStyle: 'none' }}>
                {storedUser.fullName || 'Account'} · {role.replaceAll('_', ' ')} <ArrowRight size={17} />
              </summary>
              <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 1000, minWidth: '190px', padding: '12px', borderRadius: '12px', background: '#fff', color: '#173e2b', boxShadow: '0 8px 25px rgba(0,0,0,.18)' }}>
                <strong>{storedUser.fullName || 'User'}</strong>
                <div style={{ fontSize: '12px', margin: '5px 0 10px' }}>{role.replaceAll('_', ' ')}</div>
                {role === 'MAIN_ADMIN' && <a href="/admin" style={{ display: 'block', padding: '7px 0' }}>Dashboard</a>}
                {role === 'SECONDARY_ADMIN' && <a href="/secondary-admin" style={{ display: 'block', padding: '7px 0' }}>Dashboard</a>}
                {role === 'FARM_OWNER' && <a href="/farm-owner" style={{ display: 'block', padding: '7px 0' }}>My Dashboard</a>}
                {isAdminRole && <a href="/map-monitoring" style={{ display: 'block', padding: '7px 0' }}>Map Monitoring</a>}
                <a href="/" onClick={() => { localStorage.removeItem('wbpc_token'); localStorage.removeItem('wbpc_user') }} style={{ display: 'block', padding: '7px 0' }}>Logout</a>
              </div>
            </details>
          </div>
        ) : (
          <a href="/login" className="nav-login">
            Login <ArrowRight size={17} />
          </a>
        )}

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          type="button"
          aria-label={
            menuOpen ? 'Close navigation menu' : 'Open navigation menu'
          }
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>

      <main>
        {/* HERO SECTION */}

        <section className="hero-section" id="home">
          <div className="hero-background-glow glow-one" />
          <div className="hero-background-glow glow-two" />

          <motion.div
            className="hero-content"
            initial={reduceMotion ? false : { opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.85 }}
          >
            <div className="top-label">
              <Leaf size={15} />
              SMART POULTRY FARMING FOR WEST BENGAL
            </div>

            <h1>
              The Future of
              <br />
              Poultry <span>Farming.</span>
              <br />
              Starts Here.
            </h1>

            <p className="hero-description">
              A smarter digital ecosystem connecting poultry farms across
              West Bengal. Monitor farm conditions, understand potential
              risks and make better management decisions.
            </p>

            <div className="hero-buttons">
              <a href="#features" className="primary-btn">
                Explore Platform <ArrowRight size={19} />
              </a>

              <a href="#about" className="secondary-btn">
                Discover More <ArrowUpRight size={17} />
              </a>
            </div>

            <div className="hero-trust">
              <span>
                <ShieldCheck size={16} /> Human-controlled administration
              </span>

              <span>
                <Activity size={16} /> Smart farm monitoring
              </span>
            </div>
          </motion.div>

          {/* HERO FARM IMAGE */}

          <motion.div
            className="hero-visual"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.15 }}
          >
            <div className="hero-image-overlay" />

            <div className="hero-floating-panel">
              <span>WB FARM NETWORK</span>
              <strong>Connected Poultry Farms</strong>
              <Globe2 size={44} />
            </div>

            <div className="hero-image-caption">
              <span className="caption-dot" />
              <strong>WB POULTRY CARE</strong>
              <span>Smart farm management</span>
            </div>
          </motion.div>
        </section>

        {/* FOUR-PANEL DASHBOARD PREVIEW */}

        <section className="dashboard-preview">

          {/* PANEL 1 — SAFETY SYSTEM */}

          <motion.div
            className="dashboard-panel safety-panel"
            {...reveal}
          >
            <div className="panel-heading">
              <h3>Four-Level Safety System</h3>
              <span className="panel-live">ZONE STATUS</span>
            </div>

            <div className="safety-list">
              {safetyZones.map((zone) => (
                <div
                  className={`safety-row ${zone.color}`}
                  key={zone.number}
                >
                  <span className="safety-indicator" />
                  <strong>{zone.title}</strong>
                  <span>{zone.description}</span>
                  <Activity size={17} />
                </div>
              ))}
            </div>
          </motion.div>

          {/* PANEL 2 — FARM HEALTH */}

          <motion.div
            className="dashboard-panel chart-panel"
            {...reveal}
          >
            <div className="panel-heading">
              <h3>Farm Health Overview</h3>
              <Activity size={19} className="mint-icon" />
            </div>

            <div className="chart-subtitle">
              <span>Illustrative farm trends</span>
              <span className="chart-pulse">● Preview</span>
            </div>

            <TrendChart />
          </motion.div>

          {/* PANEL 3 — SMART MONITORING */}

          <motion.div
            className="dashboard-panel monitoring-panel"
            {...reveal}
          >
            <div className="panel-heading">
              <h3>Smart Monitoring</h3>
              <Zap size={19} className="mint-icon" />
            </div>

            <div className="monitoring-grid">
              {monitoringItems.map((item) => (
                <div className="monitoring-item" key={item.title}>
                  <div className={`monitoring-icon ${item.color}`}>
                    {item.icon}
                  </div>

                  <strong>{item.title}</strong>
                  <span>{item.value}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* PANEL 4 — ABOUT OUR PLATFORM */}

          <motion.div
            className="dashboard-panel network-panel"
            {...reveal}
          >
            <div className="panel-heading">
              <h3>About Our Platform</h3>
              <Globe2 size={19} className="mint-icon" />
            </div>

            <div className="network-heading">
              <strong>One Connected Poultry Network</strong>
              <span>WEST BENGAL</span>
            </div>

            <p>
              Connecting poultry farm owners and administrators through
              a centralized farm management platform.
            </p>

            <a href="/map-monitoring" className="secondary-btn">
              Explore Map Monitoring <ArrowRight size={16} />
            </a>
          </motion.div>
        </section>

        {/* STATISTICS */}

        <section className="stats-section">
          <div className="stats-container">
            {statistics.map((stat) => (
              <motion.div
                className="stat-item"
                key={stat.label}
                {...reveal}
              >
                <div className="stat-icon">{stat.icon}</div>
                <h2>{stat.number}</h2>
                <p>{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ABOUT */}

        <section className="about-section section-padding" id="about">
          <motion.div {...reveal}>
            <SectionHeading
              label="ABOUT OUR PLATFORM"
              title="One State. One Connected Poultry Network."
              description="A centralized digital ecosystem designed to connect poultry farm owners and administrators across West Bengal."
            />
          </motion.div>

          <motion.div className="about-highlight" {...reveal}>
            <div className="about-highlight-icon">
              <Globe2 size={34} />
            </div>

            <div>
              <h3>Connecting Poultry Farms Across West Bengal</h3>

              <p>
                Improve farm visibility, communication, reporting and
                risk awareness through one organized management platform.
              </p>
            </div>

            <ArrowRight className="about-arrow" />
          </motion.div>
        </section>

        {/* FEATURES */}

        <section className="features-section section-padding" id="features">
          <motion.div {...reveal}>
            <SectionHeading
              label="POWERFUL PLATFORM CAPABILITIES"
              title="Everything Connected. Everything Organized."
              description="A collection of practical tools to support modern poultry farm management."
            />
          </motion.div>

          <div className="feature-grid">
            {features.map((feature, index) => (
              <motion.div
                className="feature-card"
                key={feature.title}
                {...reveal}
                whileHover={reduceMotion ? {} : { y: -8 }}
              >
                <div className="feature-icon">
                  {feature.icon}
                </div>

                <span className="feature-number">
                  0{index + 1}
                </span>

                <h3>{feature.title}</h3>
                <p>{feature.description}</p>

                <div className="feature-arrow">
                  <ChevronRight size={19} />
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* SAFETY ZONES */}

        <section className="zones-section section-padding" id="zones">
          <motion.div {...reveal}>
            <SectionHeading
              label="INTELLIGENT RISK CLASSIFICATION"
              title="Four Zones. One Safer Future."
              description="A clear colour-coded system to communicate poultry farm risk levels."
            />
          </motion.div>

          <div className="zone-grid">
            {safetyZones.map((zone) => (
              <motion.div
                className={`zone-card zone-${zone.color}`}
                key={zone.number}
                {...reveal}
                whileHover={reduceMotion ? {} : { y: -8 }}
              >
                <div className="zone-card-top">
                  <span>{zone.number}</span>

                  <div className="zone-circle">
                    {zone.color === 'green' ? (
                      <CheckCircle2 />
                    ) : (
                      <Bell />
                    )}
                  </div>
                </div>

                <h3>{zone.title}</h3>
                <h4>{zone.description}</h4>
                <p>{zone.detail}</p>
              </motion.div>
            ))}
          </div>

          <p className="zone-disclaimer">
            Zone classification will depend on recorded farm conditions
            and scientifically validated, configurable thresholds.
            Demonstration information is not a verified live sensor reading.
          </p>
        </section>

        {/* MANAGEMENT SYSTEM */}

        <section className="management-section section-padding">
          <motion.div {...reveal}>
            <SectionHeading
              label="HUMAN-CONTROLLED ADMINISTRATION"
              title="Three Levels. One Management Network."
              description="Every important administrative decision remains under authorized human control."
            />
          </motion.div>

          <div className="management-grid">
            {managementLevels.map((level) => (
              <motion.div
                className="management-card"
                key={level.number}
                {...reveal}
                whileHover={reduceMotion ? {} : { y: -7 }}
              >
                <div className="management-card-top">
                  <span>LEVEL {level.number}</span>

                  <div className="management-icon">
                    {level.icon}
                  </div>
                </div>

                <h3>{level.title}</h3>
                <h4>{level.subtitle}</h4>
                <p>{level.description}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* LOGIN CALL TO ACTION */}

        <section className="login-section section-padding" id="login">
          <motion.div className="login-content" {...reveal}>
            <span className="section-label">JOIN THE NETWORK</span>

            <h2>
              Better Poultry Management
              <br />
              Starts Here.
            </h2>

            <p>
              A connected platform for poultry administrators
              and farm owners across West Bengal.
            </p>
          </motion.div>

          <div className="login-buttons">
            <a href="/admin-login" className="admin-btn">
              Administrator Login <ArrowRight size={17} />
            </a>

            <a href="/login" className="owner-btn">
              Farm Owner Login <ArrowRight size={17} />
            </a>
          </div>
        </section>
      </main>

      {/* FOOTER */}

      <footer className="footer">
        <div className="footer-top">
          <a href="#home" className="footer-brand">
            <div className="brand-icon">
              <ShieldCheck size={27} />
            </div>

            <div>
              <h2>WB Poultry Care</h2>
              <span>SMART POULTRY FARMING FOR WEST BENGAL</span>
            </div>
          </a>

          <p>
            Smart Monitoring. Healthy Poultry.
            <strong> Stronger West Bengal.</strong>
          </p>
        </div>

        <div className="footer-bottom">
          <span>© 2026 WB POULTRY CARE. All Rights Reserved.</span>
          <span>Built for a Smarter Poultry Future.</span>
        </div>
      </footer>
    </div>
  )
}

/* =====================================================
   MAIN ROUTER
   ===================================================== */

function MapMonitoringGuard() {
  let user = null
  try {
    const raw = localStorage.getItem('wbpc_user')
    user = raw ? JSON.parse(raw) : null
  } catch {
    user = null
  }
  const token = localStorage.getItem('wbpc_token')
  const allowed = Boolean(token) && (user?.role === 'MAIN_ADMIN' || user?.role === 'SECONDARY_ADMIN')
  return allowed ? <MapMonitoring /> : <Navigate to="/" replace />
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      <Route
        path="/map-monitoring"
        element={<MapMonitoringGuard />}
      />

      <Route
        path="/register"
        element={<Register />}
      />

      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/admin-login"
        element={<AdminLogin />}
      />

<Route
  path="/admin"
  element={<AdminDashboard />}
/>

<Route
  path="/secondary-admin"
  element={<SecondaryAdminDashboard />}
/>
<Route
  path="/farm-owner"
  element={<FarmOwnerDashboard />}
/>

<Route
  path="/owner-dashboard"
  element={<FarmOwnerDashboard />}
/>

<Route
  path="/manage-poultry-batches"
  element={<ManagePoultryBatches />}
/>

<Route
  path="/daily-farm-report"
  element={<DailyFarmReport />}
/>


<Route
  path="/farm-monitoring"
  element={<FarmMonitoring />}
/>

<Route
  path="/farm-alerts"
  element={<FarmAlerts />}
/>

<Route
  path="/forgot-password"
  element={<ForgotPassword />}
/>

</Routes>
  )
}

export default App