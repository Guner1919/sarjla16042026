import { fetchEsarj } from './providers/esarj';
import { fetchTrugo } from './providers/trugo';
import { fetchZes } from './providers/zes';
import { ProviderResult, Station } from './types';

export * from './types';

export interface FetchAllResult {
  stations: Station[];
  results: ProviderResult[];
  totalCount: number;
  fetchedAt: string;
  errors: { provider: string; error: string }[];
}

export async function fetchAllStations(): Promise<FetchAllResult> {
  const fetchedAt = new Date().toISOString();

  console.log('Tüm sağlayıcılardan istasyon verisi çekiliyor...');

  const [esarj, trugo, zes] = await Promise.allSettled([
    fetchEsarj(),
    fetchTrugo(),
    fetchZes(),
  ]);

  const results: ProviderResult[] = [];

  for (const settled of [esarj, trugo, zes]) {
    if (settled.status === 'fulfilled') {
      results.push(settled.value);
      const r = settled.value;
      if (r.error) {
        console.error(`  [${r.provider}] HATA: ${r.error}`);
      } else {
        console.log(`  [${r.provider}] ${r.stations.length} istasyon alındı`);
      }
    } else {
      console.error(`  Provider çöktü: ${settled.reason}`);
    }
  }

  const stations = results.flatMap(r => r.stations);
  const errors = results
    .filter(r => r.error !== null)
    .map(r => ({ provider: r.provider, error: r.error as string }));

  return {
    stations,
    results,
    totalCount: stations.length,
    fetchedAt,
    errors,
  };
}

export { fetchEsarj, fetchTrugo, fetchZes };
