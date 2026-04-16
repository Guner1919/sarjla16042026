import { ProviderResult, Station } from '../types';
import { deriveChargerType, makeConnectorGroup, normalizeTrugoStatus } from '../normalizer';

const BASE_URL = 'https://trugo.com.tr/api/station/map/';

interface TrugoFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude] — GeoJSON sırası
  };
  properties: {
    id: number;
    locationName: string;
    status: number;
    type: 'DC' | 'AC';
  };
}

interface TrugoResponse {
  status: string;
  message: string;
  data: {
    stationList: {
      type: 'FeatureCollection';
      features: TrugoFeature[];
    };
  };
}

function normalize(feature: TrugoFeature, fetchedAt: string): Station {
  const { properties, geometry } = feature;
  const [longitude, latitude] = geometry.coordinates;

  const isAc = properties.type === 'AC';
  const isDc = properties.type === 'DC';
  const ac = isAc ? 1 : 0;
  const dc = isDc ? 1 : 0;

  return {
    id: `trugo-${properties.id}`,
    provider: 'trugo',
    name: properties.locationName,
    status: normalizeTrugoStatus(properties.status),
    location: {
      latitude,
      longitude,
      address: null, // Trugo map API adres vermiyor
      city: null,
      district: null,
    },
    chargerType: deriveChargerType(ac, dc, 0),
    connectorGroups: {
      // Trugo sadece tip bilgisi veriyor, kesin adet ve güç gelmiyor
      ac: makeConnectorGroup(ac, null),
      dc: makeConnectorGroup(dc, null),
      hpc: makeConnectorGroup(0, null),
    },
    sockets: null, // Trugo map API soket detayı vermiyor
    access: {
      isRestricted: false,
      isFreeOfCharge: false,
      isOpen24h: false,
    },
    meta: {
      providerStationId: String(properties.id),
      fetchedAt,
    },
  };
}

export async function fetchTrugo(): Promise<ProviderResult> {
  const fetchedAt = new Date().toISOString();

  try {
    const res = await fetch(BASE_URL, {
      headers: {
        accept: 'application/json, text/plain, */*',
        'accept-language': 'tr-TR,tr;q=0.9',
        referer: 'https://trugo.com.tr/network',
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/146.0.0.0 Safari/537.36',
      },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const json = (await res.json()) as TrugoResponse;

    if (json.status !== 'OK') {
      throw new Error(`Trugo API hatası: ${json.message}`);
    }

    const stations = json.data.stationList.features.map(f => normalize(f, fetchedAt));

    return { provider: 'trugo', stations, fetchedAt, error: null };
  } catch (err) {
    return {
      provider: 'trugo',
      stations: [],
      fetchedAt,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
