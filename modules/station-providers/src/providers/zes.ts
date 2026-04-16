import { ProviderResult, Station } from '../types';
import { deriveChargerType, makeConnectorGroup, normalizeZesStatus } from '../normalizer';

const BASE_URL = 'https://zes.net/Station/GetAllPagesStations';
const PAGE_SIZE = 500; // Tek seferde çekilecek istasyon sayısı

interface ZesRawStation {
  id: number;
  externalId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  isRestricted: boolean;
  isOpenTwentyfourSeven: boolean;
  acConnectorCount: number;
  dcConnectorCount: number;
  hpcConnectorCount: number;
  maxElectricPower: number;
  isInMaintenance: boolean;
  hasGreenCertificate: boolean;
  totalCount: number;
}

interface ZesResponse {
  stations: ZesRawStation[];
}

const HEADERS = {
  accept: 'application/json, text/javascript, */*; q=0.01',
  'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
  origin: 'https://zes.net',
  referer: 'https://zes.net/tr/sarj-istasyonlari',
  'x-requested-with': 'XMLHttpRequest',
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/146.0.0.0 Safari/537.36',
};

function buildFormData(page: number): string {
  return new URLSearchParams({
    keyword: '',
    filterHPC: 'false',
    filterAC: 'false',
    filterDC: 'false',
    hasGreenCertificate: 'false',
    onlyAvailable: 'false',
    page: String(page),
    dataCount: String(PAGE_SIZE),
  }).toString();
}

function normalize(raw: ZesRawStation, fetchedAt: string): Station {
  const ac = raw.acConnectorCount;
  const dc = raw.dcConnectorCount;
  const hpc = raw.hpcConnectorCount;

  // HPC en yüksek güçlüdür; DC için maxElectricPower kullanılır
  const maxDcKw = (dc > 0 || hpc > 0) ? raw.maxElectricPower : null;
  const maxAcKw = ac > 0 && dc === 0 && hpc === 0 ? raw.maxElectricPower : null;

  return {
    id: `zes-${raw.id}`,
    provider: 'zes',
    name: raw.name,
    status: normalizeZesStatus(raw.isInMaintenance),
    location: {
      latitude: raw.latitude,
      longitude: raw.longitude,
      address: raw.address ?? null,
      city: null, // ZES bu endpoint'te şehir vermiyor
      district: null,
    },
    chargerType: deriveChargerType(ac, dc, hpc),
    connectorGroups: {
      ac: makeConnectorGroup(ac, maxAcKw),
      dc: makeConnectorGroup(dc, maxDcKw),
      hpc: makeConnectorGroup(hpc, hpc > 0 ? raw.maxElectricPower : null),
    },
    sockets: null, // ZES API soket bazında detay vermiyor
    access: {
      isRestricted: raw.isRestricted,
      isFreeOfCharge: false,
      isOpen24h: raw.isOpenTwentyfourSeven,
    },
    meta: {
      providerStationId: String(raw.id),
      fetchedAt,
    },
  };
}

async function fetchPage(page: number): Promise<ZesResponse> {
  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers: HEADERS,
    body: buildFormData(page),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }

  return res.json() as Promise<ZesResponse>;
}

export async function fetchZes(): Promise<ProviderResult> {
  const fetchedAt = new Date().toISOString();

  try {
    // İlk sayfayı çek, toplam sayıyı öğren
    const firstPage = await fetchPage(1);
    const allRaw: ZesRawStation[] = [...firstPage.stations];

    const totalCount = firstPage.stations[0]?.totalCount ?? allRaw.length;
    const totalPages = Math.ceil(totalCount / PAGE_SIZE);

    // Kalan sayfaları paralel çek
    if (totalPages > 1) {
      const pageNumbers = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
      const results = await Promise.all(pageNumbers.map(p => fetchPage(p)));
      for (const r of results) {
        allRaw.push(...r.stations);
      }
    }

    const stations = allRaw.map(s => normalize(s, fetchedAt));

    return { provider: 'zes', stations, fetchedAt, error: null };
  } catch (err) {
    return {
      provider: 'zes',
      stations: [],
      fetchedAt,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
