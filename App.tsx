import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, ActivityIndicator, Text } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import { useEffect, useState } from 'react';

// ─── Tip Tanımları ────────────────────────────────────────────────────────────

type Provider = 'esarj' | 'trugo' | 'zes';
type StationStatus = 'available' | 'occupied' | 'offline' | 'unknown';
type ChargerType = 'AC' | 'DC' | 'AC+DC' | 'HPC';

interface Station {
  id: string;
  provider: Provider;
  name: string;
  status: StationStatus;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
    city?: string;
    district?: string;
  };
  chargerType: ChargerType;
}

// ─── Sabitler ─────────────────────────────────────────────────────────────────

const TURKEY_REGION: Region = {
  latitude: 39.0,
  longitude: 35.0,
  latitudeDelta: 12.0,
  longitudeDelta: 12.0,
};

const PROVIDER_COLORS: Record<Provider, string> = {
  esarj: '#00A651',
  trugo: '#FF6B00',
  zes:   '#0072CE',
};

const STATUS_COLORS: Record<StationStatus, string> = {
  available: '#22C55E',
  occupied:  '#F59E0B',
  offline:   '#EF4444',
  unknown:   '#9CA3AF',
};

const STATUS_LABELS: Record<StationStatus, string> = {
  available: 'Müsait',
  occupied:  'Dolu',
  offline:   'Çevrimdışı',
  unknown:   'Bilinmiyor',
};

// ─── Ana Uygulama ─────────────────────────────────────────────────────────────

export default function App() {
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Station | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const raw = require('./assets/stations.json');
      const list: Station[] = (raw.stations as Station[]).filter(
        s =>
          s.location?.latitude &&
          s.location?.longitude &&
          !isNaN(s.location.latitude) &&
          !isNaN(s.location.longitude)
      );
      setStations(list);
    } catch (e) {
      console.error('Veri yüklenemedi:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#00A651" />
        <Text style={styles.loaderText}>İstasyonlar yükleniyor...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <MapView
        style={styles.map}
        initialRegion={TURKEY_REGION}
        showsUserLocation
        showsMyLocationButton
      >
        {stations.map(station => (
          <Marker
            key={station.id}
            coordinate={{
              latitude: station.location.latitude,
              longitude: station.location.longitude,
            }}
            title={station.name}
            description={`${station.chargerType} · ${station.location.city ?? ''}`}
            pinColor={STATUS_COLORS[station.status]}
            onPress={() => setSelected(station)}
          />
        ))}
      </MapView>

      {/* Seçili istasyon kartı */}
      {selected && (
        <View style={styles.card}>
          <View style={[styles.providerBadge, { backgroundColor: PROVIDER_COLORS[selected.provider] }]}>
            <Text style={styles.providerText}>{selected.provider.toUpperCase()}</Text>
          </View>
          <Text style={styles.cardTitle} numberOfLines={2}>{selected.name}</Text>
          <Text style={styles.cardSub}>
            {selected.location.district ? `${selected.location.district}, ` : ''}
            {selected.location.city}
          </Text>
          <View style={styles.cardRow}>
            <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[selected.status] }]} />
            <Text style={styles.cardStatus}>{STATUS_LABELS[selected.status]}</Text>
            <Text style={styles.cardType}> · {selected.chargerType}</Text>
          </View>
        </View>
      )}

      {/* İstasyon sayacı */}
      <View style={styles.counter}>
        <Text style={styles.counterText}>{stations.length} istasyon</Text>
      </View>
    </View>
  );
}

// ─── Stiller ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loaderText: {
    fontSize: 15,
    color: '#6B7280',
  },
  card: {
    position: 'absolute',
    bottom: 32,
    left: 16,
    right: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
  providerBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 8,
  },
  providerText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  cardSub: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 10,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  cardStatus: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '600',
  },
  cardType: {
    fontSize: 14,
    color: '#6B7280',
  },
  counter: {
    position: 'absolute',
    top: 56,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  counterText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
