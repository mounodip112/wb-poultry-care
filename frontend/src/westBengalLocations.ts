/* =====================================================
   WB POULTRY CARE
   WEST BENGAL LOCATION DATABASE CONNECTOR

   Source data:
   Ministry of Panchayati Raj - Local Government Directory

   State LGD Code: 19 (West Bengal)

   Data is retrieved through a community-maintained API mirror.
   ===================================================== */

const LGD_API_BASE = 'https://india-lgd-index-api.vercel.app/v1'
const REQUEST_TIMEOUT_MS = 15000

export const WEST_BENGAL_STATE_CODE = '19'
export const WEST_BENGAL_STATE_NAME = 'West Bengal'

/* =====================================================
   LOCATION TYPES
   ===================================================== */

export type LGDLocation = {
  code: string
  name: string
}

export type LGDResponse = {
  success: boolean
  data: LGDLocation[]
  meta?: {
    count: number
    source_date: string
    attribution?: {
      source: string
      license: string
    }
  }
}

export type WestBengalDistrict = LGDLocation
export type WestBengalSubdistrict = LGDLocation
export type WestBengalBlock = LGDLocation

/* =====================================================
   API ERROR
   ===================================================== */

export class LGDLocationError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'LGDLocationError'
    this.status = status
  }
}

/* =====================================================
   COMMON API REQUEST

   - Adds a request timeout.
   - Checks the HTTP response.
   - Validates the response structure before using it.
   - Normalizes location codes and names to strings.
   ===================================================== */

async function fetchLGDData(endpoint: string): Promise<LGDResponse> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  )

  let response: Response

  try {
    response = await fetch(`${LGD_API_BASE}${endpoint}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new LGDLocationError(
        'The location service took too long to respond. Please try again.',
      )
    }

    throw new LGDLocationError(
      'Could not connect to the West Bengal location service. Check your internet connection and try again.',
    )
  } finally {
    window.clearTimeout(timeoutId)
  }

  if (!response.ok) {
    throw new LGDLocationError(
      `The location service returned an error (${response.status}). Please try again later.`,
      response.status,
    )
  }

  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    throw new LGDLocationError(
      'The location service returned an unreadable response.',
    )
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('success' in payload) ||
    !('data' in payload)
  ) {
    throw new LGDLocationError(
      'The location service returned data in an unexpected format.',
    )
  }

  const result = payload as {
    success: unknown
    data: unknown
    meta?: LGDResponse['meta']
  }

  if (result.success !== true || !Array.isArray(result.data)) {
    throw new LGDLocationError(
      'The location service could not provide the requested location records.',
    )
  }

  const locations: LGDLocation[] = result.data
    .filter((item): item is Record<string, unknown> => (
      typeof item === 'object' && item !== null
    ))
    .map((item) => ({
      code: String(item.code ?? '').trim(),
      name: String(item.name ?? '').trim(),
    }))
    .filter((item) => item.code.length > 0 && item.name.length > 0)

  return {
    success: true,
    data: locations,
    meta: result.meta,
  }
}

/* =====================================================
   COMMON LOCATION SORTING
   ===================================================== */

function sortLocations<T extends LGDLocation>(locations: T[]): T[] {
  return [...locations].sort((a, b) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )
}

/* =====================================================
   1. GET ALL WEST BENGAL DISTRICTS
   ===================================================== */

export async function getWestBengalDistricts(): Promise<WestBengalDistrict[]> {
  const result = await fetchLGDData(
    `/districts?state=${encodeURIComponent(WEST_BENGAL_STATE_CODE)}`,
  )

  return sortLocations(result.data)
}

/* =====================================================
   2. GET SUBDIVISIONS / SUB-DISTRICTS

   districtCode must be the official LGD district code.
   ===================================================== */

export async function getWestBengalSubdistricts(
  districtCode: string,
): Promise<WestBengalSubdistrict[]> {
  const normalizedCode = String(districtCode ?? '').trim()

  if (!normalizedCode) return []

  const result = await fetchLGDData(
    `/subdistricts?district=${encodeURIComponent(normalizedCode)}`,
  )

  return sortLocations(result.data)
}

/* =====================================================
   3. GET DEVELOPMENT BLOCKS

   districtCode must be the official LGD district code.

   IMPORTANT:
   This endpoint returns a district-level block list.
   It does not establish which sub-district a block belongs to.
   Do not use this list to infer a sub-district/block relationship
   or to draw block boundaries.
   ===================================================== */

export async function getWestBengalBlocks(
  districtCode: string,
): Promise<WestBengalBlock[]> {
  const normalizedCode = String(districtCode ?? '').trim()

  if (!normalizedCode) return []

  const result = await fetchLGDData(
    `/blocks?district=${encodeURIComponent(normalizedCode)}`,
  )

  return sortLocations(result.data)
}

/* =====================================================
   4. LOCATION ATTRIBUTION
   ===================================================== */

export const LOCATION_DATA_SOURCE = {
  name: 'Ministry of Panchayati Raj - Local Government Directory',
  license: 'Government Open Data License - India',
  website: 'https://lgdirectory.gov.in/',
  apiMirror: LGD_API_BASE,
}

/* =====================================================
   DATA LIMITATIONS

   This connector currently requests:
   - Districts
   - Sub-districts
   - Development blocks

   It does not provide a verified relationship between
   sub-districts and blocks, nor block boundary geometry.

   Village records and village boundaries are loaded separately
   from the project's GeoJSON assets.

   Do not invent LGD codes, administrative relationships,
   or geographic boundaries.
   ===================================================== */
