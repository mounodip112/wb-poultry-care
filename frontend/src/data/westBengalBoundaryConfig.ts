/* =====================================================
   WB POULTRY CARE
   WEST BENGAL STATEWIDE MAP CONFIGURATION

   Coverage target: All 23 districts

   Boundary files are reference datasets, not legal
   survey records. Verify source and coverage before
   using them for administrative decisions.
   ===================================================== */

export const WEST_BENGAL_MAP_CONFIG = {
  state: {
    name: 'West Bengal',
    stateCode: '19',
    center: [23.5, 87.9] as [number, number],
    defaultZoom: 7,
  },

  coverage: {
    districts: 23,
    subdivisions: 'All available verified subdivisions',
    blocks: 'Pending verified statewide boundary dataset',
    gramPanchayats: 'Pending',
    municipalities: 'Pending',
    wards: 'Pending',
    villages: 'Pending',
  },

  sources: {
    districtBoundaries: {
      name: 'West Bengal District Boundaries',
      format: 'GeoJSON',
      url: 'https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/STATES/WEST%20BENGAL/WEST%20BENGAL_DISTRICTS.geojson',
      sourceType: 'Community-maintained reference dataset',
      verifiedCoverage: false,
    },

    subdistrictBoundaries: {
      name: 'West Bengal Sub-District Boundaries',
      format: 'GeoJSON',
      url: 'https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/STATES/WEST%20BENGAL/WEST%20BENGAL_SUBDISTRICTS.geojson',
      sourceType: 'Community-maintained reference dataset',
      verifiedCoverage: false,
    },

    villageBoundaries: {
      name: 'West Bengal Village Boundaries',
      format: 'GeoJSON',
      url: 'https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/STATES/WEST%20BENGAL/WEST%20BENGAL_VILLAGES.geojson',
      sourceType: 'Community-maintained reference dataset',
      verifiedCoverage: false,
    },

    officialLocationDirectory: {
      name: 'Local Government Directory',
      url: 'https://lgdirectory.gov.in/',
      sourceType: 'Government directory',
    },

    stateGeoportal: {
      name: 'West Bengal State Geoportal',
      url: 'https://basundhara.wb.gov.in/',
      sourceType: 'Government geospatial portal',
    },

    stateGIS: {
      name: 'West Bengal State GIS Portal',
      url: 'https://stategisportal.nic.in/stategisportal/Home/Map/19',
      sourceType: 'Government GIS portal',
    },
  },

  mapLevels: [
    'STATE',
    'DISTRICT',
    'SUBDIVISION',
    'SUBDISTRICT',
    'BLOCK',
    'GRAM_PANCHAYAT',
    'MUNICIPALITY',
    'WARD',
    'VILLAGE',
    'TOWN',
    'FARM',
  ] as const,

  farmLocation: {
    gpsRequired: false,
    allowManualLocation: true,
    allowOptionalSmartphoneLocation: true,
    requireHumanVerification: true,
  },
} as const

export type WestBengalMapLevel =
  (typeof WEST_BENGAL_MAP_CONFIG.mapLevels)[number]