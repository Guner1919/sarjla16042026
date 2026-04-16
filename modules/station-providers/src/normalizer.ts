import { ChargerType, ConnectorGroup, PlugType, Socket, StationStatus } from './types';

export function deriveChargerType(ac: number, dc: number, hpc: number): ChargerType {
  if (hpc > 0) return 'HPC';
  if (ac > 0 && dc > 0) return 'AC+DC';
  if (dc > 0) return 'DC';
  return 'AC';
}

export function makeConnectorGroup(count: number, maxKw: number | null): ConnectorGroup {
  return { count, maxKw: count > 0 ? maxKw : null };
}

export function normalizePlugType(raw: string): PlugType {
  const upper = raw.toUpperCase().replace(/\s/g, '');
  if (upper.includes('CHADEMO')) return 'CHAdeMO';
  if (upper.includes('COMBOTYP2') || upper.includes('CCS2') || upper === 'CCS') return 'CCS2';
  if (upper.includes('COMBOTYP1') || upper.includes('CCS1')) return 'CCS2';
  if (upper.includes('TYPE2') || upper === 'IEC62196T2' || upper === 'MENNEKES') return 'Type2';
  if (upper.includes('TYPE1') || upper === 'IEC62196T1' || upper === 'J1772') return 'Type1';
  if (upper.includes('GBT') || upper.includes('GB/T')) return 'GBT';
  return raw;
}

export function normalizeEsarjPlugType(raw: string): PlugType {
  // eŞarj formatı: "DCCOMBOTYP2", "ACCOMBOTYP2", "CHADEMO" vb.
  const upper = raw.toUpperCase();
  if (upper === 'DCCOMBOTYP2' || upper === 'DCCOMBOTYPE2') return 'CCS2';
  if (upper === 'ACCOMBOTYP2' || upper === 'ACCOMBOTYPE2') return 'Type2';
  if (upper === 'CHADEMO') return 'CHAdeMO';
  if (upper === 'TYPE1' || upper === 'J1772') return 'Type1';
  return normalizePlugType(raw);
}

export function plugTypeToCurrentType(plugType: PlugType): 'AC' | 'DC' {
  if (plugType === 'CCS2' || plugType === 'CHAdeMO' || plugType === 'GBT') return 'DC';
  return 'AC';
}

export function normalizeEsarjStatus(raw: string | null | undefined): StationStatus {
  if (!raw) return 'unknown';
  switch (raw.toLowerCase()) {
    case 'available': return 'available';
    case 'occupied':
    case 'charging': return 'occupied';
    case 'outoforder':
    case 'faulted':
    case 'unavailable': return 'offline';
    default: return 'unknown';
  }
}

export function normalizeTrugoStatus(raw: number): StationStatus {
  // Trugo: 1 = aktif/müsait, diğerleri belirsiz (API dokümantasyonu yok)
  switch (raw) {
    case 1: return 'available';
    case 2: return 'occupied';
    case 3: return 'offline';
    default: return 'unknown';
  }
}

export function normalizeZesStatus(isInMaintenance: boolean): StationStatus {
  return isInMaintenance ? 'offline' : 'available';
}

export function buildSocketsFromEsarj(
  plugTypes: string,
  powers: number[],
  stationStatus: StationStatus
): Socket[] {
  const types = plugTypes.split(',').map(p => p.trim()).filter(Boolean);
  return types.map((rawType, i) => {
    const normalized = normalizeEsarjPlugType(rawType);
    return {
      type: normalized,
      currentType: plugTypeToCurrentType(normalized),
      powerKw: powers[i] ?? 0,
      status: stationStatus,
    };
  });
}
