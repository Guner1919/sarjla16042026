import {
  ProviderResult,
  Station,
  StationStatus,
} from '../types';
import {
  buildSocketsFromEsarj,
  deriveChargerType,
  makeConnectorGroup,
  normalizeEsarjStatus,
} from '../normalizer';

const BASE_URL = 'https://cms.esarj.com/api/stations';

// Bu token esarj.com web uygulamasına aittir.
// Süresi dolduğunda tarayıcı DevTools > Network sekmesinden yeni token alınabilir.
const BEARER_TOKEN =
  'b4de6079fe9186f37175e393ade94bfb4586c8a18f8041db046947c4ea32fbb1a289c42bebfe7037f9ef03a366a9565d1a63815cef2d587b6e034e4ff4c609786de2d8311fff70e13f48bffa8150b197b0d5d29d765452c2706b12f3543982df82c0b7259078a330f01296202dd9570adac92b9a4654bdf74aa1cf0a06fca483';

interface EsarjStationAddress {
  city: string;
  street: string;
  district: string;
  postalCode: string;
  countryCode: string;
  countryState: string;
}

interface EsarjRawStation {
  code: string;
  storeName: string;
  isInstalled: boolean;
  isPublished: boolean;
  status: string;
  warning: string;
  latitude: number;
  longitude: number;
  accessType: string;
  isFreeOfCharge: boolean;
  acConnectors: number;
  dcConnectors: number;
  evses: number;
  availableConnectors: number;
  connectorNominalPowers: number[];
  plugTypes: string;
  storeAddress: string;
}

function parseAddress(raw: string): EsarjStationAddress | null {
  try {
    return JSON.parse(raw) as EsarjStationAddress;
  } catch {
    return null;
  }
}

function normalize(raw: EsarjRawStation, fetchedAt: string): Station {
  const addr = parseAddress(raw.storeAddress);
  const status: StationStatus = normalizeEsarjStatus(raw.status);

  const ac = raw.acConnectors;
  const dc = raw.dcConnectors;
  const hpc = 0; // eŞarj API'si HPC'yi ayrı vermez

  const maxAcKw = raw.plugTypes
    .split(',')
    .map((p, i) => ({ plug: p.trim().toUpperCase(), kw: raw.connectorNominalPowers[i] ?? 0 }))
    .filter(x => !x.plug.startsWith('DC'))
    .reduce((max, x) => Math.max(max, x.kw), 0) || null;

  const maxDcKw = raw.connectorNominalPowers.length > 0
    ? Math.max(...raw.connectorNominalPowers.filter((_, i) => {
        const plug = (raw.plugTypes.split(',')[i] ?? '').trim().toUpperCase();
        return plug.startsWith('DC') || plug.includes('CHADEMO') || plug.includes('COMBOTYP2');
      }))
    : null;

  const sockets = raw.plugTypes
    ? buildSocketsFromEsarj(raw.plugTypes, raw.connectorNominalPowers, status)
    : null;

  return {
    id: `esarj-${raw.code}`,
    provider: 'esarj',
    name: raw.storeName,
    status,
    location: {
      latitude: raw.latitude,
      longitude: raw.longitude,
      address: addr?.street ?? null,
      city: addr?.city ?? null,
      district: addr?.district ?? null,
    },
    chargerType: deriveChargerType(ac, dc, hpc),
    connectorGroups: {
      ac: makeConnectorGroup(ac, maxAcKw),
      dc: makeConnectorGroup(dc, maxDcKw && maxDcKw > 0 ? maxDcKw : null),
      hpc: makeConnectorGroup(0, null),
    },
    sockets,
    access: {
      isRestricted: raw.accessType === 'RESTRICTED',
      isFreeOfCharge: raw.isFreeOfCharge,
      isOpen24h: false, // eŞarj operatingHoursStr ile hesaplanabilir ama şimdilik false
    },
    meta: {
      providerStationId: raw.code,
      fetchedAt,
    },
  };
}

export async function fetchEsarj(): Promise<ProviderResult> {
  const fetchedAt = new Date().toISOString();

  try {
    const res = await fetch(BASE_URL, {
      headers: {
        accept: 'application/json, text/plain, */*',
        'accept-language': 'tr-TR,tr;q=0.9',
        authorization: `Bearer ${BEARER_TOKEN}`,
        origin: 'https://esarj.com',
        referer: 'https://esarj.com/',
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/146.0.0.0 Safari/537.36',
      },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const json = (await res.json()) as { data: EsarjRawStation[] };
    const stations = json.data
      .filter(s => s.isInstalled && s.isPublished)
      .map(s => normalize(s, fetchedAt));

    return { provider: 'esarj', stations, fetchedAt, error: null };
  } catch (err) {
    return {
      provider: 'esarj',
      stations: [],
      fetchedAt,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
