export type Provider = 'esarj' | 'trugo' | 'zes';

export type StationStatus = 'available' | 'occupied' | 'offline' | 'unknown';

export type ChargerType = 'AC' | 'DC' | 'AC+DC' | 'HPC';

export type PlugType =
  | 'CCS2'      // DC Combo Type 2 (en yaygın DC)
  | 'CHAdeMO'   // Eski DC standardı
  | 'Type2'     // AC standart
  | 'Type1'     // AC eski
  | 'GBT'       // Çin standardı
  | string;     // Bilinmeyen tipler için

export interface Socket {
  type: PlugType;
  currentType: 'AC' | 'DC';
  powerKw: number;
  status: StationStatus;
}

export interface ConnectorGroup {
  count: number;
  maxKw: number | null;
}

export interface Station {
  id: string;
  provider: Provider;
  name: string;
  status: StationStatus;

  location: {
    latitude: number;
    longitude: number;
    address: string | null;
    city: string | null;
    district: string | null;
  };

  chargerType: ChargerType;

  connectorGroups: {
    ac: ConnectorGroup;
    dc: ConnectorGroup;
    hpc: ConnectorGroup;
  };

  sockets: Socket[] | null;

  access: {
    isRestricted: boolean;
    isFreeOfCharge: boolean;
    isOpen24h: boolean;
  };

  meta: {
    providerStationId: string;
    fetchedAt: string;
  };
}

export interface ProviderResult {
  provider: Provider;
  stations: Station[];
  fetchedAt: string;
  error: string | null;
}
