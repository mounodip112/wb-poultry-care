
import { useEffect, useMemo, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Popup,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import 'leaflet/dist/leaflet.css'

import {
  getWestBengalDistricts,
  getWestBengalSubdistricts,
  getWestBengalBlocks,
} from '../westBengalLocations'

import type {
  LGDLocation,
  WestBengalDistrict,
} from '../westBengalLocations'

type Properties = Record<string, unknown>
type MapCollection = FeatureCollection<Geometry, Properties>

type Zone = 'green' | 'yellow' | 'orange' | 'red'

type FarmMarker = {
  id: number
  name: string
  district: string
  position: [number, number]
  zone: Zone
  ownerName: string
  mobile: string
  village?: string
  subdistrict?: string
  block?: string
  address?: string
  latestReading?: Record<string, unknown> | null
  latestReport?: Record<string, unknown> | null
}

const ALL_DISTRICTS = 'All Districts'
const ALL_SUBDIVISIONS = 'All Sub-Districts'
const ALL_BLOCKS = 'All Blocks'
const ALL_VILLAGES = 'All Villages'
const ALL_ZONES = 'All Zones'

const MAP_DATA = '/map-data/'
const VILLAGE_DATA_URL =
  'https://huggingface.co/datasets/mouno123/wb-poultry-map-data/resolve/main/'

const VILLAGE_FILE_NAMES: Record<string, string> = {
  'North 24 Parganas': '24_Paraganas_North',
  'South 24 Parganas': '24_Paraganas_South',
  'Bankura': 'Bankura',
  'Purba Bardhaman': 'Purba_Bardhaman',
  'Birbhum': 'Birbhum',
  'Cooch Behar': 'Coochbehar',
  'Darjeeling': 'Darjeeling',
  'Dakshin Dinajpur': 'Dinajpur_Dakshin',
  'Uttar Dinajpur': 'Dinajpur_Uttar',
  'Hooghly': 'Hooghly',
  'Howrah': 'Howrah',
  'Jalpaiguri': 'Jalpaiguri',
  'Kolkata': 'Kolkata',
  'Malda': 'Maldah',
  'Purba Medinipur': 'Medinipur_East',
  'Paschim Medinipur': 'Medinipur_West',
  'Murshidabad': 'Murshidabad',
  'Nadia': 'Nadia',
  'Purulia': 'Purulia',
  'Alipurduar': 'Alipurduar',
  'Kalimpong': 'Kalimpong',
  'Jhargram': 'Jhargram',
  'Paschim Bardhaman': 'Paschim_Bardhaman',
}

const zoneInformation: {
  id: Zone
  title: string
  description: string
  color: string
}[] = [
  {
    id: 'green',
    title: 'Zone 1',
    description: 'Fully Safe',
    color: '#00d6a0',
  },
  {
    id: 'yellow',
    title: 'Zone 2',
    description: 'Little Safe',
    color: '#f0cf52',
  },
  {
    id: 'orange',
    title: 'Zone 3',
    description: 'Little Danger',
    color: '#f39a51',
  },
  {
    id: 'red',
    title: 'Zone 4',
    description: 'Fully Danger',
    color: '#ed5269',
  },
]

function normalizeName(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\b24\b/g, 'twentyfour')
    .replace(/twenty\s*four/g, 'twentyfour')
    .replace(/\bpargana(s)?\b/g, 'pargana')
    .replace(/\bdinajpur\b/g, 'dinajpur')
    .replace(/[^a-z0-9]/g, '')
}

function districtAliases(value: unknown): string[] {
  const normalized = normalizeName(value)
  const groups = [
    ['hooghly', 'hugli'],
    ['north24parganas', 'north24pargana', 'northtwentyfourparganas', 'northtwentyfourpargana'],
    ['south24parganas', 'south24pargana', 'southtwentyfourparganas', 'southtwentyfourpargana'],
    ['coochbehar', 'kochbihar', 'coochbihar'],
    ['dakshindinajpur', 'southdinajpur'],
    ['uttardinajpur', 'northdinajpur'],
    ['kolkata', 'calcutta'],
    ['malda', 'maldah'],
  ]

  const group = groups.find((items) =>
    items.some((item) => normalizeName(item) === normalized),
  )

  return group ? group.map(normalizeName) : [normalized]
}

function districtNamesMatch(a: unknown, b: unknown): boolean {
  const aliasesA = districtAliases(a)
  const aliasesB = districtAliases(b)
  return aliasesA.some((name) => aliasesB.includes(name))
}

function getProperty(p: Properties, ...keys: string[]): string {
  for (const key of keys) {
    const value = p[key]
    if (value != null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }

  return ''
}

function getDistrictName(feature: Feature): string {
  const p = feature.properties as Properties | null

  return String(
    p?.District ??
    p?.DISTRICT ??
    p?.district ??
    p?.NAME_2 ??
    p?.NAME_1 ??
    p?.DIST_NAME ??
    p?.district_name ??
    p?.name ??
    'Unknown District',
  )
}

function getZoneColor(zone: Zone): string {
  return zoneInformation.find((item) => item.id === zone)?.color ?? '#ffffff'
}

function getDistrictStyle(
  feature?: Feature,
  selectedDistrict = ALL_DISTRICTS,
) {
  const isSelected =
    selectedDistrict !== ALL_DISTRICTS &&
    feature !== undefined &&
    districtNamesMatch(getDistrictName(feature), selectedDistrict)

  return {
    color: isSelected ? '#ffffff' : '#55e4ad',
    weight: isSelected ? 3 : 1.4,
    opacity: 1,
    fillColor: '#124b35',
    fillOpacity: 0.015,
  }
}

function getSubdistrictStyle(
  feature?: Feature,
  selectedSubdivision = ALL_SUBDIVISIONS,
) {
  const properties = feature?.properties as Properties | null | undefined

  const isSelected =
    selectedSubdivision !== ALL_SUBDIVISIONS &&
    String(properties?.Subdis_LGD ?? '') === selectedSubdivision

  return {
    color: isSelected ? '#ff35e8' : '#e9cd61',
    weight: isSelected ? 5 : 1.25,
    opacity: 1,
    fillColor: isSelected ? '#ff35e8' : '#e9cd61',
    fillOpacity: isSelected ? 0.22 : 0.015,
  }
}

function getVillageOverviewStyle() {
  return {
    color: '#35bdf2',
    weight: 1.15,
    opacity: 0.95,
    fillColor: '#35bdf2',
    fillOpacity: 0.025,
  }
}

function getSelectedVillageStyle() {
  return {
    color: '#ff35e8',
    weight: 5,
    opacity: 1,
    fillColor: '#ff35e8',
    fillOpacity: 0.22,
  }
}

function MapResizeHandler() {
  const map = useMap()

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize()
    }, 300)

    return () => window.clearTimeout(timer)
  }, [map])

  return null
}

function MapFocus({
  selectedDistrict,
  districtData,
  selectedSubdivision,
  selectedVillage,
  subdivisionData,
  villageData,
}: {
  selectedDistrict: string
  districtData: MapCollection | null
  selectedSubdivision: string
  selectedVillage: string
  subdivisionData: MapCollection | null
  villageData: MapCollection | null
}) {
  const map = useMap()

  useEffect(() => {
    let selectedFeature: Feature | undefined

    if (selectedVillage !== ALL_VILLAGES && villageData) {
      selectedFeature = villageData.features.find((feature) => {
        const p = feature.properties as Properties

        return getProperty(
          p,
          'Vill_LGD',
          'VILL_LGD',
          'vill_lgd',
          'Village_LGD',
          'village_lgd',
          'vlcode',
        ) === selectedVillage
      })
    }

    if (
      !selectedFeature &&
      selectedSubdivision !== ALL_SUBDIVISIONS &&
      subdivisionData
    ) {
      selectedFeature = subdivisionData.features.find((feature) => {
        const p = feature.properties as Properties

        return getProperty(
          p,
          'Subdis_LGD',
          'SUBDIS_LGD',
          'subdis_lgd',
          'Sub_Dist_LGD',
          'subdistrict_lgd',
        ) === selectedSubdivision
      })
    }

    if (
      !selectedFeature &&
      selectedDistrict !== ALL_DISTRICTS &&
      districtData
    ) {
      selectedFeature = districtData.features.find(
        (feature) =>
          districtNamesMatch(getDistrictName(feature), selectedDistrict),
      )
    }

    if (selectedFeature) {
      const bounds = L.geoJSON(selectedFeature).getBounds()

      if (bounds.isValid()) {
        map.fitBounds(bounds, {
          padding: [30, 30],
          maxZoom:
            selectedVillage !== ALL_VILLAGES
              ? 16
              : selectedSubdivision !== ALL_SUBDIVISIONS
                ? 12
                : 10,
          animate: true,
        })
      }

      return
    }

    if (selectedDistrict === ALL_DISTRICTS && districtData) {
      const bounds = L.geoJSON(districtData).getBounds()

      if (bounds.isValid()) {
        map.fitBounds(bounds, {
          padding: [25, 25],
          maxZoom: 7,
          animate: true,
        })
      }
    }
  }, [
    map,
    selectedDistrict,
    districtData,
    selectedSubdivision,
    selectedVillage,
    subdivisionData,
    villageData,
  ])

  return null
}

export default function WestBengalMap() {
  const [farms, setFarms] = useState<FarmMarker[]>([])
  const [loadingFarms, setLoadingFarms] = useState(false)

  const [districtOptions, setDistrictOptions] =
    useState<WestBengalDistrict[]>([])

  const [subdivisionOptions, setSubdivisionOptions] =
    useState<LGDLocation[]>([])

  const [blockOptions, setBlockOptions] =
    useState<LGDLocation[]>([])

  const [districtData, setDistrictData] =
    useState<MapCollection | null>(null)

  const [subdivisionData, setSubdivisionData] =
    useState<MapCollection | null>(null)

  const [villageData, setVillageData] =
    useState<MapCollection | null>(null)

  const [selectedDistrict, setSelectedDistrict] =
    useState(ALL_DISTRICTS)

  const [selectedSubdivision, setSelectedSubdivision] =
    useState(ALL_SUBDIVISIONS)

  const [selectedBlock, setSelectedBlock] =
    useState(ALL_BLOCKS)

  const [selectedVillage, setSelectedVillage] =
    useState(ALL_VILLAGES)

  const [selectedZones, setSelectedZones] =
    useState<Zone[]>([])

  const [loadingDistricts, setLoadingDistricts] =
    useState(true)

  const [loadingSubdivisions, setLoadingSubdivisions] =
    useState(false)

  const [loadingBlocks, setLoadingBlocks] =
    useState(false)

  const [loadingBoundaries, setLoadingBoundaries] =
    useState(false)

  const [error, setError] = useState('')

  const selectedDistrictRecord = useMemo(
    () =>
      districtOptions.find(
        (item) => item.name === selectedDistrict,
      ),
    [districtOptions, selectedDistrict],
  )

  const selectedSubdivisionRecord = useMemo(
    () =>
      subdivisionOptions.find(
        (item) => item.code === selectedSubdivision,
      ),
    [subdivisionOptions, selectedSubdivision],
  )

  /* LOAD DISTRICT BOUNDARIES */

useEffect(() => {
  let active = true

  async function loadDistrictBoundaries() {
    try {
      const response = await fetch(
        `${MAP_DATA}districts/west-bengal-districts.geojson`,
      )

      if (!response.ok) {
        throw new Error('District GeoJSON could not be loaded.')
      }

      const data: MapCollection = await response.json()

      if (active) setDistrictData(data)
    } catch (err) {
      console.error(err)

      if (active) {
        setError('District boundary file could not be loaded.')
      }
    }
  }

  loadDistrictBoundaries()

  return () => {
    active = false
  }
}, [])

  /* LOAD LGD DISTRICTS */

  useEffect(() => {
    let active = true

    async function loadDistricts() {
      try {
        setLoadingDistricts(true)

        const data = await getWestBengalDistricts()

        if (active) {
          setDistrictOptions(
            [...data].sort((a, b) =>
              a.name.localeCompare(b.name),
            ),
          )
        }
      } catch (err) {
        console.error(err)

        if (active) {
          setError('Could not load the official district list.')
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

  /* LOAD SUB-DISTRICTS AND BLOCKS FOR SELECTED DISTRICT */

  useEffect(() => {
    let active = true

    setSubdivisionOptions([])
    setBlockOptions([])
    setSubdivisionData(null)
    setVillageData(null)

    setSelectedSubdivision(ALL_SUBDIVISIONS)
    setSelectedBlock(ALL_BLOCKS)
    setSelectedVillage(ALL_VILLAGES)

    if (!selectedDistrictRecord) return

    async function loadAreas() {
      try {
        setLoadingSubdivisions(true)
        setLoadingBlocks(true)
        setError('')

        const [subdistricts, blocks] = await Promise.all([
          getWestBengalSubdistricts(
            selectedDistrictRecord!.code,
          ),
          getWestBengalBlocks(
            selectedDistrictRecord!.code,
          ),
        ])

        if (!active) return

        setSubdivisionOptions(
          [...subdistricts].sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
        )

        setBlockOptions(
          [...blocks].sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
        )
      } catch (err) {
        console.error(err)

        if (active) {
          setError('Could not load sub-district or block records.')
        }
      } finally {
        if (active) {
          setLoadingSubdivisions(false)
          setLoadingBlocks(false)
        }
      }
    }

    loadAreas()

    return () => {
      active = false
    }
  }, [selectedDistrictRecord])

  /* LOAD SUB-DISTRICT BOUNDARIES */

  useEffect(() => {
    let active = true

    async function loadSubdistrictBoundaries() {
      if (!selectedDistrictRecord) {
        setSubdivisionData(null)
        return
      }

      try {
        setLoadingBoundaries(true)

        const response = await fetch(
          `${MAP_DATA}subdistricts.geojson`,
        )

        if (!response.ok) {
          throw new Error('Sub-district GeoJSON could not be loaded.')
        }

        const data: MapCollection = await response.json()

        const filtered = data.features.filter((feature) => {
          const p = feature.properties as Properties

          const codeMatches =
            String(p.Dist_LGD ?? '').trim() ===
            String(selectedDistrictRecord.code).trim()

          const nameMatches = districtNamesMatch(
            getProperty(
              p,
              'District',
              'DISTRICT',
              'district',
              'NAME_2',
              'name',
            ),
            selectedDistrictRecord.name,
          )

          return codeMatches || nameMatches
        })

        if (active) {
          setSubdivisionData({
            type: 'FeatureCollection',
            features: filtered,
          })
        }
      } catch (err) {
        console.error(err)

        if (active) {
          setError('Sub-district boundary file could not be loaded.')
        }
      } finally {
        if (active) setLoadingBoundaries(false)
      }
    }

    loadSubdistrictBoundaries()

    return () => {
      active = false
    }
  }, [selectedDistrictRecord])

  /* LOAD VILLAGE DATA FOR SELECTED DISTRICT */

  useEffect(() => {
    let active = true

    setVillageData(null)
    setSelectedVillage(ALL_VILLAGES)

    if (!selectedDistrictRecord) return

    async function loadVillages() {
      try {
        setLoadingBoundaries(true)
        setError('')

        const districtFileName =
          VILLAGE_FILE_NAMES[selectedDistrictRecord!.name]

        if (!districtFileName) {
          throw new Error(
            `No village GeoJSON file mapping found for ${selectedDistrictRecord!.name}.`,
          )
        }


const response = await fetch(
  `${VILLAGE_DATA_URL}${districtFileName}.geojson`,
)
        if (!response.ok) {
          throw new Error(
            `Village GeoJSON could not be loaded for ${selectedDistrictRecord!.name}.`,
          )
        }

        const data: MapCollection = await response.json()

        // Each generated file already contains only one district.
        // The source dataset uses fields such as village, vlcode,
        // subdistric and district, rather than LGD field names.
        if (active) {
          setVillageData(data)
        }
      } catch (err) {
        console.error(err)

        if (active) {
          setVillageData(null)
          setError(
            err instanceof Error
              ? err.message
              : 'Village boundary file could not be loaded.',
          )
        }
      } finally {
        if (active) setLoadingBoundaries(false)
      }
    }

    loadVillages()

    return () => {
      active = false
    }
  }, [selectedDistrictRecord])

  /* FILTER VILLAGES BY SUB-DISTRICT */

  const villageOptions = useMemo(() => {
    if (!villageData) return []

    const filtered = villageData.features.filter((feature) => {
      const p = feature.properties as Properties

      if (selectedSubdivision !== ALL_SUBDIVISIONS) {
        const selectedSubdistrictName =
          selectedSubdivisionRecord?.name ?? ''

        // The village dataset uses SOI sub-district names.
        // Its Subdis_code is not assumed to be an LGD code.
        const villageSubdistrictName = getProperty(
          p,
          'Subdis_name',
          'subdistric',
          'Sub_dist',
          'SUB_DIST',
          'Subdistrict',
          'subdistrict',
          'NAME_3',
        )

        const nameMatches =
          selectedSubdistrictName.length > 0 &&
          normalizeName(villageSubdistrictName) ===
            normalizeName(selectedSubdistrictName)

        if (!nameMatches) return false
      }

      return true
    })

    const unique = new Map<string, string>()

    filtered.forEach((feature) => {
      const p = feature.properties as Properties

      // vlcode is the source dataset's village identifier.
      // It is not verified as an official LGD village code.
      const code = getProperty(
        p,
        'Vill_LGD',
        'VILL_LGD',
        'vill_lgd',
        'Village_LGD',
        'village_lgd',
        'vlcode',
      )

      const name = getProperty(
        p,
        'Vill_name',
        'VILL_NAME',
        'village_name',
        'Village',
        'NAME_4',
        'village',
        'name',
      )

      if (code && name) unique.set(code, name)
    })

    return [...unique.entries()]
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [villageData, selectedSubdivision, selectedSubdivisionRecord])

  /* SELECTED VILLAGE BOUNDARY */

  const selectedVillageData = useMemo(() => {
    if (
      !villageData ||
      selectedVillage === ALL_VILLAGES
    ) {
      return null
    }

    const features = villageData.features.filter((feature) => {
      const p = feature.properties as Properties

      return getProperty(
        p,
        'Vill_LGD',
        'VILL_LGD',
        'vill_lgd',
        'Village_LGD',
        'village_lgd',
        'vlcode',
      ) === selectedVillage
    })

    return {
      type: 'FeatureCollection' as const,
      features,
    }
  }, [villageData, selectedVillage])

  /* SHOW VILLAGE BOUNDARIES FOR THE CURRENT SUB-DISTRICT */

  const visibleVillageData = useMemo(() => {
    if (!villageData) return null

    const features = villageData.features.filter((feature) => {
      const p = feature.properties as Properties

      if (selectedSubdivision === ALL_SUBDIVISIONS) return true

      const selectedSubdistrictName =
        selectedSubdivisionRecord?.name ?? ''

      const villageSubdistrictName = getProperty(
        p,
        'Subdis_name',
        'subdistric',
        'Sub_dist',
        'SUB_DIST',
        'Subdistrict',
        'subdistrict',
        'NAME_3',
      )

      const nameMatches =
        selectedSubdistrictName.length > 0 &&
        normalizeName(villageSubdistrictName) ===
          normalizeName(selectedSubdistrictName)

      return nameMatches
    })

    return {
      type: 'FeatureCollection' as const,
      features,
    }
  }, [villageData, selectedSubdivision, selectedSubdivisionRecord])

  /* LOAD REAL FARMS AND LATEST MONITORING DATA */

  useEffect(() => {
    let active = true

    async function loadFarms() {
      try {
        setLoadingFarms(true)

        const token = localStorage.getItem('wbpc_token')
        const apiBase =
          import.meta.env.VITE_API_URL || 'http://localhost:5000'

        const response = await fetch(
          `${apiBase}/api/admin/map-farms`,
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {},
          },
        )

        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.message || 'Could not load farms')
        }

        const rows = result.farms || result.data || []

        const mapped: FarmMarker[] = rows
          .filter(
            (f: any) =>
              f.latitude != null && f.longitude != null,
          )
          .map((f: any) => ({
            id: Number(f.id),
            name: f.farmName || f.farm_name || 'Registered Farm',
            district: f.district || 'Unknown District',
            position: [
              Number(f.latitude),
              Number(f.longitude),
            ],
            zone: (f.zone || 'yellow') as Zone,
            ownerName: f.ownerName || f.owner_name || 'Unknown Owner',
            mobile: f.mobile || '',
            village: f.villageName || f.village_name || '',
            subdistrict:
              f.subdistrictName || f.subdistrict_name || '',
            block: f.blockName || f.block_name || '',
            address: f.address || '',
            latestReading:
              f.latestReading || f.latest_reading || null,
            latestReport:
              f.latestReport || f.latest_report || null,
          }))

        if (active) setFarms(mapped)
      } catch (err) {
        console.error(err)

        if (active) {
          setError('Could not load registered farm map data.')
        }
      } finally {
        if (active) setLoadingFarms(false)
      }
    }

    loadFarms()

    return () => {
      active = false
    }
  }, [])

  /* FILTER REAL FARMS */

  const filteredFarms = useMemo(() => {
    let filtered = farms

    if (selectedDistrict !== ALL_DISTRICTS) {
      filtered = filtered.filter(
        (farm) =>
          districtNamesMatch(farm.district, selectedDistrict),
      )
    }

    if (selectedZones.length > 0) {
      filtered = filtered.filter((farm) =>
        selectedZones.includes(farm.zone),
      )
    }

    return filtered
  }, [farms, selectedDistrict, selectedZones])

  /* ZONE FILTER HANDLER */

  function toggleZone(zone: Zone) {
    setSelectedZones((current) =>
      current.includes(zone)
        ? current.filter((item) => item !== zone)
        : [...current, zone],
    )
  }

  function clearFilters() {
    setSelectedDistrict(ALL_DISTRICTS)
    setSelectedSubdivision(ALL_SUBDIVISIONS)
    setSelectedBlock(ALL_BLOCKS)
    setSelectedVillage(ALL_VILLAGES)
    setSelectedZones([])
  }

  function handleDistrictChange(value: string) {
    setSelectedDistrict(value)
    setSelectedSubdivision(ALL_SUBDIVISIONS)
    setSelectedBlock(ALL_BLOCKS)
    setSelectedVillage(ALL_VILLAGES)
  }

  function handleSubdivisionChange(value: string) {
    setSelectedSubdivision(value)
    setSelectedVillage(ALL_VILLAGES)
  }

  /* DISTRICT LAYER EVENTS */

  function onEachDistrict(feature: Feature, layer: L.Layer) {
    const name = getDistrictName(feature)

    layer.bindTooltip(name, {
      sticky: true,
      className: 'wb-map-tooltip',
    })

    layer.on({
      mouseover: (event) => {
        const target = event.target as L.Path

        target.setStyle({
          color: '#72ffd0',
          fillColor: '#1c9b70',
          fillOpacity: 0.35,
          weight: 2.5,
        })
      },
      mouseout: (event) => {
        const target = event.target as L.Path

        target.setStyle(
          getDistrictStyle(feature, selectedDistrict),
        )
      },
      click: () => {
        const match = districtOptions.find(
          (item) => districtNamesMatch(item.name, name),
        )

        if (match) handleDistrictChange(match.name)
      },
    })
  }

  /* SUB-DISTRICT TOOLTIP */

  function onEachSubdistrict(feature: Feature, layer: L.Layer) {
    const p = feature.properties as Properties
    const name = String(p.Sub_dist ?? 'Sub-district')

    layer.bindTooltip(name, {
      sticky: true,
      className: 'wb-map-tooltip',
    })

    layer.on('click', () => {
      const code = getProperty(
        p,
        'Subdis_LGD',
        'SUBDIS_LGD',
        'subdis_lgd',
        'Sub_Dist_LGD',
        'subdistrict_lgd',
      )

      if (code) handleSubdivisionChange(code)
    })
  }

  /* VILLAGE TOOLTIP */

  function onEachVillage(feature: Feature, layer: L.Layer) {
    const p = feature.properties as Properties

    const name =
      getProperty(
        p,
        'Vill_name',
        'VILL_NAME',
        'village_name',
        'Village',
        'NAME_4',
        'village',
        'name',
      ) || 'Village'

    layer.bindTooltip(name, {
      sticky: true,
      className: 'wb-map-tooltip',
    })

    // Clicking a village selects it, highlights its polygon and focuses it.
    layer.on('click', () => {
      const villageCode = getProperty(
        p,
        'Vill_LGD',
        'VILL_LGD',
        'vill_lgd',
        'Village_LGD',
        'village_lgd',
        'vlcode',
      )

      const villageSubdistrictName = getProperty(
        p,
        'Subdis_name',
        'subdistric',
        'Sub_dist',
        'SUB_DIST',
        'Subdistrict',
        'subdistrict',
        'NAME_3',
      )

      // Match the source sub-district name with the LGD dropdown list.
      // Do not use the source Subdis_code as an LGD code.
      const matchingSubdistrict = subdivisionOptions.find(
        (item) =>
          normalizeName(item.name) ===
          normalizeName(villageSubdistrictName),
      )

      if (matchingSubdistrict) {
        setSelectedSubdivision(matchingSubdistrict.code)
      }

      if (villageCode) {
        setSelectedVillage(villageCode)
      }
    })
  }

  return (
    <div className="wb-interactive-map">
      <div className="wb-map-toolbar">
        <div>
          <span className="wb-map-eyebrow">
            WEST BENGAL · INDIA
          </span>

          <h3>Farm Network Map</h3>

          <p>
            Explore district, sub-district and village boundaries. Select an area
            from the filters or click its outline on the map.
          </p>
        </div>

        <div className="wb-map-filter">
          <label htmlFor="district-filter">
            SELECT DISTRICT
          </label>

          <select
            id="district-filter"
            value={selectedDistrict}
            onChange={(e) => handleDistrictChange(e.target.value)}
            disabled={loadingDistricts}
          >
            <option value={ALL_DISTRICTS}>All Districts</option>

            {districtOptions.map((item) => (
              <option key={item.code} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className="wb-map-toolbar"
        style={{
          marginTop: 12,
          alignItems: 'end',
          flexWrap: 'wrap',
        }}
      >
        <div className="wb-map-filter">
          <label htmlFor="subdivision-filter">
            LGD SUB-DISTRICT / TEHSIL
          </label>

          <select
            id="subdivision-filter"
            value={selectedSubdivision}
            onChange={(e) => handleSubdivisionChange(e.target.value)}
            disabled={
              !selectedDistrictRecord ||
              loadingSubdivisions
            }
          >
            <option value={ALL_SUBDIVISIONS}>
              All Sub-Districts
            </option>

            {subdivisionOptions.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="wb-map-filter">
          <label htmlFor="block-filter">
            DEVELOPMENT BLOCK
          </label>

          <select
            id="block-filter"
            value={selectedBlock}
            onChange={(e) => setSelectedBlock(e.target.value)}
            disabled={
              !selectedDistrictRecord ||
              loadingBlocks
            }
          >
            <option value={ALL_BLOCKS}>All Blocks</option>

            {blockOptions.map((item) => (
              <option key={item.code} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="wb-map-filter">
          <label htmlFor="village-filter">
            VILLAGE / LOCALITY
          </label>

          <select
            id="village-filter"
            value={selectedVillage}
            onChange={(e) => setSelectedVillage(e.target.value)}
            disabled={!villageData}
          >
            <option value={ALL_VILLAGES}>All Villages</option>

            {villageOptions.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={clearFilters}
          style={{
            padding: '10px 15px',
            borderRadius: 8,
            border: '1px solid rgba(85,228,173,.35)',
            background: 'rgba(85,228,173,.08)',
            color: 'inherit',
            cursor: 'pointer',
          }}
        >
          Clear filters
        </button>
      </div>

      {/* FOUR SAFETY ZONE FILTERS */}

      <div style={{ marginTop: 18 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <strong>FARM SAFETY ZONE FILTERS</strong>

          <button
            type="button"
            onClick={() => setSelectedZones([])}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              cursor: 'pointer',
            }}
          >
            {ALL_ZONES}
          </button>
        </div>

        <p style={{ fontSize: 12, opacity: 0.75 }}>
          Select one or more zones to filter registered farms using their latest available monitoring data.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: 10,
          }}
        >
          {zoneInformation.map((zone) => {
            const count = filteredFarms.filter(
              (farm) => farm.zone === zone.id,
            ).length

            const active = selectedZones.includes(zone.id)

            return (
              <button
                type="button"
                key={zone.id}
                onClick={() => toggleZone(zone.id)}
                aria-pressed={active}
                style={{
                  textAlign: 'left',
                  padding: 12,
                  borderRadius: 10,
                  border: `1px solid ${zone.color}`,
                  background: active
                    ? `${zone.color}22`
                    : 'rgba(255,255,255,.025)',
                  color: 'inherit',
                  cursor: 'pointer',
                }}
              >
                <strong>{zone.title}</strong>
                <div>{zone.description}</div>
                <small>{count} farm(s)</small>
              </button>
            )
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            margin: '12px 0',
            color: '#f0a15b',
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          margin: '12px 0',
          fontSize: 13,
          opacity: 0.85,
        }}
      >
        Showing <strong>{filteredFarms.length}</strong> registered farm marker(s).

        {selectedDistrictRecord && (
          <>
            {' '}District LGD code:{' '}
            <strong>{selectedDistrictRecord.code}</strong>.
          </>
        )}

        {loadingBoundaries && ' Loading boundary data…'}
        {loadingFarms && ' Loading farm monitoring data…'}

        {selectedSubdivisionRecord && (
          <>
            {' '}Selected sub-district:{' '}
            <strong>{selectedSubdivisionRecord.name}</strong>.
          </>
        )}

        {selectedVillage !== ALL_VILLAGES && (
          <>
            {' '}Village source code:{' '}
            <strong>{selectedVillage}</strong>.
          </>
        )}

        {selectedBlock !== ALL_BLOCKS && (
          <>
            {' '}Selected block list entry:{' '}
            <strong>{selectedBlock}</strong>.
          </>
        )}
      </div>

      <div className="wb-map-container">
        <MapContainer
          center={[23.5, 87.9]}
          zoom={6}
          minZoom={5}
          maxZoom={18}
          scrollWheelZoom
          className="wb-leaflet-map"
        >
          <MapResizeHandler />

          <MapFocus
            selectedDistrict={selectedDistrict}
            districtData={districtData}
            selectedSubdivision={selectedSubdivision}
            selectedVillage={selectedVillage}
            subdivisionData={subdivisionData}
            villageData={villageData}
          />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* DISTRICT BOUNDARIES */}

          {districtData && (
            <GeoJSON
              key={`district-boundaries-${selectedDistrict}`}
              data={districtData}
              style={(feature) =>
                getDistrictStyle(feature as Feature, selectedDistrict)
              }
              onEachFeature={onEachDistrict}
            />
          )}

          {/* SUB-DISTRICT BOUNDARIES */}

          {subdivisionData && (
            <GeoJSON
              key={`subdistrict-${selectedDistrict}-${selectedSubdivision}`}
              data={subdivisionData}
              style={(feature) =>
                getSubdistrictStyle(feature as Feature, selectedSubdivision)
              }
              onEachFeature={onEachSubdistrict}
            />
          )}

          {/* VILLAGE BOUNDARIES */}

          {visibleVillageData && visibleVillageData.features.length > 0 && (
            <GeoJSON
              key={`village-overview-${selectedDistrict}-${selectedSubdivision}`}
              data={visibleVillageData}
              style={getVillageOverviewStyle}
              onEachFeature={onEachVillage}
            />
          )}

          {/* SELECTED VILLAGE */}

          {selectedVillageData && selectedVillageData.features.length > 0 && (
            <GeoJSON
              key={`village-selected-${selectedVillage}`}
              data={selectedVillageData}
              style={getSelectedVillageStyle}
              onEachFeature={onEachVillage}
            />
          )}

          {/* REGISTERED FARM MARKERS */}

          {filteredFarms.map((farm) => (
            <CircleMarker
              key={farm.id}
              center={farm.position}
              radius={8}
              pathOptions={{
                color: getZoneColor(farm.zone),
                fillColor: getZoneColor(farm.zone),
                fillOpacity: 0.95,
                weight: 2,
              }}
            >
              <Popup>
                <div className="wb-farm-popup">
                  <strong>{farm.name}</strong>
                  <span>Owner: {farm.ownerName}</span>
                  <span>Mobile: {farm.mobile || 'Not available'}</span>
                  <span>District: {farm.district}</span>

                  {farm.village && (
                    <span>Village: {farm.village}</span>
                  )}

                  {farm.subdistrict && (
                    <span>Sub-district: {farm.subdistrict}</span>
                  )}

                  {farm.block && (
                    <span>Block: {farm.block}</span>
                  )}

                  {farm.address && (
                    <span>Address: {farm.address}</span>
                  )}

                  <span>
                    Condition zone: {farm.zone.toUpperCase()}
                  </span>

                  {farm.latestReading && (
                    <div style={{ marginTop: 8 }}>
                      <strong>Latest Environmental Reading</strong>

                      {(
                        [
                          'temperature_c',
                          'humidity_percent',
                          'ammonia_ppm',
                          'carbon_dioxide_ppm',
                          'methane_ppm',
                          'average_weight_kg',
                        ] as const
                      ).map((key) =>
                        farm.latestReading?.[key] != null ? (
                          <span key={key}>
                            {key.replace(/_/g, ' ')}:{' '}
                            {String(farm.latestReading[key])}
                          </span>
                        ) : null,
                      )}
                    </div>
                  )}

                  {farm.latestReport && (
                    <div style={{ marginTop: 8 }}>
                      <strong>Latest Monitoring Report</strong>

                      {(
                        [
                          'report_date',
                          'bird_age_days',
                          'dead_birds',
                          'growth_score',
                          'condition_score',
                          'zone_score',
                          'notes',
                        ] as const
                      ).map((key) =>
                        farm.latestReport?.[key] != null ? (
                          <span key={key}>
                            {key.replace(/_/g, ' ')}:{' '}
                            {String(farm.latestReport[key])}
                          </span>
                        ) : null,
                      )}
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      <div className="wb-map-legend">
        {zoneInformation.map((zone) => (
          <span key={zone.id}>
            <i
              style={{
                display: 'inline-block',
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: zone.color,
                marginRight: 6,
              }}
            />
            {zone.title} — {zone.description}
          </span>
        ))}
      </div>

      <p className="wb-map-disclaimer">
        Farm markers show registered farms with saved GPS coordinates and latest monitoring data when available.
        Administrative boundary data is loaded from the GeoJSON
        files in public/map-data. Village boundaries are loaded from the
        selected district's village GeoJSON file. Village identifiers use
        the source dataset's vlcode field and are not verified official LGD
        village codes. The block dropdown is an administrative list only;
        block boundary lines require a separate blocks.geojson file and are
        not fabricated from sub-district boundaries. Block selection is
        currently a list filter only; the available block lookup is
        district-scoped.
      </p>
    </div>
  )
}
