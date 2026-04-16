# CLAUDE.md — sarjla Proje Bağlamı

Bu dosya, projeyle çalışan Claude ajanları için referans belgesidir.
Kod yazmadan önce bu dosyayı oku.

---

## Proje Özeti

**sarjla** — Türkiye'ye özgü elektrikli araç (EV) şarj istasyonu mobil uygulaması.
Kullanıcılar harita üzerinde yakınlarındaki şarj istasyonlarını görür, filtreler ve detaylarına ulaşır.

**Hedef:** Türkiye pazarı. Arayüz dili Türkçe olacak.
**Referans uygulama (UI/UX ilham):** [Voltla](https://voltla.com.tr/) — harita, liste ve detay ekranı yapısı benimsenecek.

---

## Teknoloji Yığını

### Mobil Uygulama
- **Framework:** React Native + [Expo](https://expo.dev/) (SDK 54, blank-typescript template)
- **Dil:** TypeScript (strict mod)
- **Giriş noktası:** `index.ts` → `App.tsx`
- **Durum:** Henüz geliştirilmedi. `App.tsx` sadece Expo boilerplate içeriyor.

### Veri Modülü (`modules/station-providers/`)
- **Çalışma ortamı:** Node.js v24, TypeScript, `ts-node`
- **Veritabanı:** `sql.js` (pure JS/WASM SQLite — native derleme gerektirmez, Windows + Linux uyumlu)
- **`better-sqlite3` KULLANMA** — Windows'ta C++ build tools olmadan derlenmez

---

## Repo Yapısı

```
sarjla/
├── App.tsx                        # Mobil uygulama — henüz boş
├── index.ts                       # Expo giriş noktası
├── app.json                       # Expo config
├── package.json                   # Expo / React Native bağımlılıkları
├── tsconfig.json                  # Mobil uygulama TS config
└── modules/
    └── station-providers/         # Bağımsız Node.js veri modülü
        ├── README.md              # Kullanım kılavuzu (CLI, cron, format)
        ├── package.json
        ├── tsconfig.json
        ├── scripts/
        │   └── fetch-stations.ts  # CLI: --output=json|sqlite [--file=...]
        └── src/
            ├── index.ts           # fetchAllStations() — tüm sağlayıcılar
            ├── types.ts           # Station, Socket, ProviderResult tipleri
            ├── normalizer.ts      # Normalizasyon yardımcıları
            └── providers/
                ├── esarj.ts       # cms.esarj.com/api/stations (Bearer token)
                ├── trugo.ts       # trugo.com.tr/api/station/map/ (auth yok)
                └── zes.ts         # zes.net/Station/GetAllPagesStations (POST form)
```

---

## Veri Modülü — Kritik Bilgiler

### Desteklenen Sağlayıcılar

| Sağlayıcı | Auth | Sayfalama | Soket Detayı |
|-----------|------|-----------|--------------|
| eŞarj | Bearer token (`esarj.ts` içinde sabit) | Yok | Var (comma-sep plugTypes) |
| Trugo | Yok | Yok | Yok — GeoJSON harita API |
| ZES | Yok (POST form) | Var (`totalCount` field) | Yok |

### Unified Station Formatı (özet)

```typescript
interface Station {
  id: string;              // "<provider>-<providerStationId>"
  provider: Provider;      // 'esarj' | 'trugo' | 'zes'
  name: string;
  status: StationStatus;   // 'available' | 'occupied' | 'offline' | 'unknown'
  location: { latitude, longitude, address, city, district };
  chargerType: ChargerType; // 'AC' | 'DC' | 'AC+DC' | 'HPC'
  connectorGroups: { ac, dc, hpc }; // ConnectorGroup = { count, maxKw }
  sockets: Socket[] | null; // Sadece eŞarj dolduruyor
  access: { isRestricted, isFreeOfCharge, isOpen24h };
  meta: { providerStationId, fetchedAt };
}
```

### Normalizasyon Kuralları

- **chargerType:** HPC > AC+DC > DC > AC (connector count'a göre `deriveChargerType`)
- **Plug tipi:** DCCOMBOTYP2 → CCS2, ACCOMBOTYP2 → Type2, CHADEMO → CHAdeMO
- **Current type:** CCS2 / CHAdeMO / GBT → DC; Type1 / Type2 → AC
- **Trugo koordinat sırası:** GeoJSON — `coordinates[0]` = **longitude**, `coordinates[1]` = **latitude**
- **ZES durum:** `isInMaintenance: true` → `'offline'`, `false` → `'available'` (gerçek zamanlı doluluk verisi yok)
- **eŞarj null status:** API bazı istasyonlarda null dönüyor → `normalizeEsarjStatus` null-safe

### eŞarj Token

`src/providers/esarj.ts` içinde `BEARER_TOKEN` sabiti var. Token süresi dolduğunda:
1. [esarj.com](https://esarj.com) → DevTools → Network → `api/stations` isteği → `Authorization` başlığından kopyala
2. `BEARER_TOKEN` sabitini güncelle

### CLI Kullanımı

```bash
cd modules/station-providers
npm install
npm run fetch:json     # JSON çıktısı (test/debug)
npm run fetch:sqlite   # stations.db (üretim)
```

Detaylar için `modules/station-providers/README.md`.

---

## Geliştirme Ortamı

- **Platform:** Windows 10 (geliştirme) + Linux (üretim sunucu)
- **Node.js:** v24.14.0
- **Shell:** bash (Git Bash / WSL üzerinden)
- **Mobil test:** Expo Go veya Android emülatör

### .gitignore'da hariç tutulanlar

```
modules/station-providers/stations.db
modules/station-providers/stations_*.json
modules/station-providers/test-output.json
```

Bu dosyaları commit etme. Üretilmiş çıktılar, repoya girmez.

---

## Yapılacaklar / Sonraki Aşamalar

Tamamlananlar:
- [x] `modules/station-providers` modülü — 3 sağlayıcı, JSON + SQLite çıktısı
- [x] Test çalıştırması: eŞarj 1.191 + Trugo 2.374 + ZES 2.446 = **6.011 istasyon**

Henüz başlanmadı:
- [ ] Mobil uygulama UI (harita ekranı, liste ekranı, detay ekranı)
- [ ] Harita entegrasyonu (react-native-maps veya MapLibre)
- [ ] Backend API (şimdilik kapsam dışı)
- [ ] Filtre ekranı (AC/DC/HPC, sağlayıcı, müsaitlik)
- [ ] Diğer sağlayıcılar: Enyakıt, Watmobilite, Astor, Voltrun

---

## Kural ve Tercihler

- Türkçe sağlayıcılara özgü teknik terimler ve yorumlar Türkçe yazılabilir; genel kod İngilizce
- API katmanı henüz kapsam dışı — modül doğrudan CLI olarak çalışıyor
- `Promise.allSettled` kullan: bir sağlayıcı çökmesi diğerlerini etkilemesin
- Native derleme gerektiren paketlerden kaçın (Windows uyumluluğu için)
- Yeni sağlayıcı eklerken: `src/providers/<ad>.ts` → `normalizer.ts` → `index.ts` → `types.ts` (`Provider` union)
