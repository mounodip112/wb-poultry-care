/* =====================================================
   WB POULTRY CARE
   POSTGRESQL LOCATION API CONNECTOR

   Data source:
   WB POULTRY CARE PostgreSQL database

   Hierarchy:
   District → Subdistrict → Village

   IMPORTANT:
   All IDs used here are PostgreSQL database IDs,
   not LGD codes.
   ===================================================== */

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'

const REQUEST_TIMEOUT_MS = 15000

/* =====================================================
   LOCATION TYPES
   ===================================================== */

export type LocationRecord = {
  id: number
  lgdCode: string
  name: string
}

export type DistrictRecord = LocationRecord

export type SubdistrictRecord = LocationRecord

export type VillageRecord = LocationRecord & {
  districtId: number
  subdistrictId: number
  category?: string
}



/* =====================================================
   LOCATION API ERROR
   ===================================================== */

export class LocationAPIError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'LocationAPIError'
    this.status = status
  }
}

/* =====================================================
   COMMON API REQUEST
   ===================================================== */

async function requestLocationAPI<T>(
  endpoint: string,
): Promise<T> {
  const controller = new AbortController()

  const timeoutId = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  )

  try {
    const response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      },
    )

    if (!response.ok) {
      throw new LocationAPIError(
        `Location request failed (${response.status}).`,
        response.status,
      )
    }

    const result = await response.json()

    if (
      !result ||
      typeof result !== 'object' ||
      result.success !== true
    ) {
      throw new LocationAPIError(
        result?.message || 'Invalid location API response.',
      )
    }

    return result as T

  } catch (error) {
    if (error instanceof LocationAPIError) {
      throw error
    }

    if (
      error instanceof Error &&
      error.name === 'AbortError'
    ) {
      throw new LocationAPIError(
        'Location request timed out. Please try again.',
      )
    }

    throw new LocationAPIError(
      'Cannot connect to the backend. Make sure the backend server is running.',
    )

  } finally {
    window.clearTimeout(timeoutId)
  }
}

/* =====================================================
   LOCATION RECORD NORMALIZATION
   ===================================================== */

function normalizeLocations(
  records: unknown[],
): LocationRecord[] {
  return records
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
    )
    .map((item) => ({
      id: Number(item.id),
      lgdCode: String(item.lgdCode ?? ''),
      name: String(item.name ?? '').trim(),
    }))
    .filter(
      (item) =>
        Number.isSafeInteger(item.id) &&
        item.id > 0 &&
        item.name.length > 0,
    )
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'en', {
        sensitivity: 'base',
      }),
    )
}

/* =====================================================
   1. GET ALL DISTRICTS
   ===================================================== */

export async function getDatabaseDistricts():
Promise<DistrictRecord[]> {
  const result = await requestLocationAPI<{
    districts?: unknown[]
  }>('/api/locations/districts')

  return normalizeLocations(result.districts ?? [])
}

/* =====================================================
   2. GET SUBDISTRICTS BY DISTRICT DATABASE ID
   ===================================================== */

export async function getDatabaseSubdistricts(
  districtId: number,
): Promise<SubdistrictRecord[]> {
  if (!Number.isSafeInteger(districtId) || districtId <= 0) {
    return []
  }

  const result = await requestLocationAPI<{
    subdistricts?: unknown[]
  }>(
    `/api/locations/districts/${districtId}/subdistricts`,
  )

  return normalizeLocations(result.subdistricts ?? [])
}

/* =====================================================
   3. GET VILLAGES BY SUBDISTRICT DATABASE ID
   ===================================================== */

export async function getDatabaseVillages(
  subdistrictId: number,
): Promise<VillageRecord[]> {
  if (!Number.isSafeInteger(subdistrictId) || subdistrictId <= 0) {
    return []
  }

  const result = await requestLocationAPI<{
    villages?: unknown[]
  }>(
    `/api/locations/subdistricts/${subdistrictId}/villages`,
  )

  return (result.villages ?? [])
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
    )
    .map((item) => ({
      id: Number(item.id),
      lgdCode: String(item.lgdCode ?? ''),
      name: String(item.name ?? '').trim(),
      districtId: Number(item.districtId),
      subdistrictId: Number(item.subdistrictId),
      category: String(item.category ?? ''),
    }))
    .filter(
      (item) =>
        Number.isSafeInteger(item.id) &&
        item.id > 0 &&
        item.subdistrictId === subdistrictId &&
        item.name.length > 0,
    )
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'en', {
        sensitivity: 'base',
      }),
    )
}

/* =====================================================
   4. LOCATION DATA INFORMATION
   ===================================================== */

export const LOCATION_DATABASE_INFO = {
  state: 'West Bengal',
  stateLGDCode: '19',
  source: 'WB POULTRY CARE PostgreSQL database',
  hierarchy: [
    'District',
    'Subdistrict',
    'Village',
  ],
  blockData: 'Postponed',
}