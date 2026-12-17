import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Globe2,
  MapPin,
  Search,
} from 'lucide-react'

import WestBengalMap from '../components/WestBengalMap'

function MapMonitoring() {
  return (
    <div className="map-monitoring-page">

      {/* PAGE HEADER */}

      <header className="map-page-header">

        <Link to="/" className="map-back-button">
          <ArrowLeft size={18} />
          Back to Home
        </Link>

        <div className="map-page-title">
          <span className="section-label">
            WB POULTRY CARE · GEOGRAPHIC MONITORING
          </span>

          <h1>
            Farm Network <span>Map</span>
          </h1>

          <p>
            Explore poultry farm locations and monitoring information
            across West Bengal.
          </p>
        </div>

        <div className="map-page-status">
          <span className="map-status-dot" />
          MAP MONITORING
        </div>

      </header>

      {/* MAP INFORMATION BAR */}

      <div className="map-information-bar">

        <div>
          <Globe2 size={19} />
          <span>WEST BENGAL</span>
        </div>

        <div>
          <MapPin size={19} />
          <span>23 DISTRICTS</span>
        </div>

        <div>
          <Search size={19} />
          <span>EXPLORE FARM LOCATIONS</span>
        </div>

      </div>

      {/* MAIN INTERACTIVE MAP */}

      <main className="map-page-main">

        <section className="map-page-container">

          <div className="map-page-section-heading">
            <div>
              <span>INTERACTIVE GEOGRAPHIC SYSTEM</span>
              <h2>West Bengal Farm Network</h2>
            </div>
          </div>

          <div className="map-page-canvas">
            <WestBengalMap />
          </div>

        </section>

      </main>

      {/* PAGE FOOTER */}

      <footer className="map-page-footer">
        <span>WB POULTRY CARE</span>
        <span>Smart Monitoring · Healthy Poultry · Stronger West Bengal</span>
      </footer>

    </div>
  )
}

export default MapMonitoring