# @sarjla/station-providers

Türkiye'deki EV şarj istasyonu ağlarından konum ve konnektör verisi çeken Node.js modülü.

## Desteklenen Sağlayıcılar

| Sağlayıcı | Endpoint | Auth | Soket Detayı |
|-----------|----------|------|--------------|
| **eŞarj** | `cms.esarj.com/api/stations` | Bearer token | Var |
| **Trugo** | `trugo.com.tr/api/station/map/` | Yok | Yok (harita API) |
| **ZES** | `zes.net/Station/GetAllPagesStations` | Yok (POST form) | Yok |

---

## Kurulum

```bash
cd modules/station-providers
npm install
```

> **Windows notu:** `sql.js` native derleme gerektirmez. Visual Studio build tools olmadan çalışır.

---

## Kullanım

### JSON çıktısı (geliştirme / debug)

```bash
npm run fetch:json
# → stations_2025-01-01T12-00-00-000Z.json dosyası oluşturulur

# Dosya adı belirtmek için:
npm run fetch -- --output=json --file=test-output.json
```

### SQLite çıktısı (üretim)

```bash
npm run fetch:sqlite
# → stations.db dosyası oluşturulur

# Dosya adı belirtmek için:
npm run fetch -- --output=sqlite --file=sarjla.db
```

### Tüm seçenekler

```bash
ts-node scripts/fetch-stations.ts --output=<json|sqlite> [--file=<dosya_adı>]
```

| Parametre | Zorunlu | Varsayılan |
|-----------|---------|------------|
| `--output` | Evet | — |
| `--file` | Hayır | `stations_<timestamp>.json` veya `stations.db` |

---

## Çıktı Formatı

### JSON

```json
{
  "meta": {
    "fetchedAt": "2025-01-01T12:00:00.000Z",
    "totalCount": 6011,
    "providers": ["esarj", "trugo", "zes"]
  },
  "stations": [ ... ]
}
```

### İstasyon Nesnesi

```json
{
  "id": "esarj-abc123",
  "provider": "esarj",
  "name": "Şişli AVM Şarj İstasyonu",
  "status": "available",
  "location": {
    "latitude": 41.0612,
    "longitude": 28.9877,
    "address": "Halaskargazi Cad. No:1",
    "city": "İstanbul",
    "district": "Şişli"
  },
  "chargerType": "AC+DC",
  "connectorGroups": {
    "ac":  { "count": 2, "maxKw": 22 },
    "dc":  { "count": 1, "maxKw": 50 },
    "hpc": { "count": 0, "maxKw": null }
  },
  "sockets": [
    { "type": "Type2",  "currentType": "AC", "powerKw": 22, "status": "available" },
    { "type": "CCS2",   "currentType": "DC", "powerKw": 50, "status": "available" }
  ],
  "access": {
    "isRestricted": false,
    "isFreeOfCharge": false,
    "isOpen24h": true
  },
  "meta": {
    "providerStationId": "abc123",
    "fetchedAt": "2025-01-01T12:00:00.000Z"
  }
}
```

### `chargerType` değerleri

| Değer | Anlam |
|-------|-------|
| `AC` | Sadece AC şarj |
| `DC` | Sadece DC hızlı şarj |
| `AC+DC` | Her ikisi mevcut |
| `HPC` | Yüksek güç (>100 kW) şarj |

### `status` değerleri

| Değer | Anlam |
|-------|-------|
| `available` | Müsait |
| `occupied` | Dolu / Şarj ediyor |
| `offline` | Arızalı / Bakımda |
| `unknown` | Bilinmiyor |

### SQLite Şeması

```sql
CREATE TABLE stations (
  id            TEXT PRIMARY KEY,
  provider      TEXT NOT NULL,
  name          TEXT NOT NULL,
  status        TEXT NOT NULL,
  latitude      REAL NOT NULL,
  longitude     REAL NOT NULL,
  address       TEXT,
  city          TEXT,
  district      TEXT,
  charger_type  TEXT NOT NULL,
  ac_count      INTEGER NOT NULL DEFAULT 0,
  ac_max_kw     REAL,
  dc_count      INTEGER NOT NULL DEFAULT 0,
  dc_max_kw     REAL,
  hpc_count     INTEGER NOT NULL DEFAULT 0,
  hpc_max_kw    REAL,
  sockets       TEXT,         -- JSON string
  is_restricted INTEGER NOT NULL DEFAULT 0,
  is_free       INTEGER NOT NULL DEFAULT 0,
  is_open_24h   INTEGER NOT NULL DEFAULT 0,
  provider_id   TEXT NOT NULL,
  fetched_at    TEXT NOT NULL
);

CREATE TABLE fetch_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  fetched_at  TEXT NOT NULL,
  total_count INTEGER NOT NULL
);
```

---

## eŞarj Token Yenileme

eŞarj API'si Bearer token gerektiriyor. Token süresi dolduğunda:

1. [esarj.com](https://esarj.com) sitesini aç
2. DevTools → Network → `api/stations` isteğini bul
3. `Authorization: Bearer <token>` başlığını kopyala
4. `src/providers/esarj.ts` içindeki `BEARER_TOKEN` sabitini güncelle

---

## Cron ile Otomatik Çalıştırma

### Linux / macOS

`crontab -e` ile aşağıdaki satırı ekle:

```cron
# Her gün saat 03:00'te çalıştır
0 3 * * * cd /path/to/sarjla/modules/station-providers && npm run fetch:sqlite >> /var/log/sarjla-fetch.log 2>&1
```

Ya da her 6 saatte bir:

```cron
0 */6 * * * cd /path/to/sarjla/modules/station-providers && npm run fetch:sqlite >> /var/log/sarjla-fetch.log 2>&1
```

**ts-node PATH sorunu yaşanırsa** npm scripts yerine tam yol kullan:

```cron
0 3 * * * cd /path/to/sarjla/modules/station-providers && /usr/local/bin/node node_modules/.bin/ts-node scripts/fetch-stations.ts --output=sqlite >> /var/log/sarjla-fetch.log 2>&1
```

Uygulanabilir Node.js sürümünü kontrol et: `which node` veya `node -v`

### Windows (Görev Zamanlayıcı)

PowerShell ile görev oluştur (Yönetici olarak çalıştır):

```powershell
$action  = New-ScheduledTaskAction -Execute "npm" `
             -Argument "run fetch:sqlite" `
             -WorkingDirectory "C:\Users\User\sarjla\modules\station-providers"

$trigger = New-ScheduledTaskTrigger -Daily -At "03:00AM"

Register-ScheduledTask -TaskName "SarjlaFetch" `
  -Action $action `
  -Trigger $trigger `
  -RunLevel Highest
```

Ya da Windows Görev Zamanlayıcı GUI'sinden:

1. Görev Zamanlayıcı → Görev Oluştur
2. Tetikleyici: Günlük 03:00
3. Eylem: Program = `npm`, Bağımsız değişkenler = `run fetch:sqlite`, Başlangıç dizini = `C:\Users\User\sarjla\modules\station-providers`

---

## Geliştirme

```bash
# TypeScript derleme (dist/ klasörüne)
npm run build

# Proje kök dizininden çalıştırmak için
cd sarjla
npx ts-node modules/station-providers/scripts/fetch-stations.ts --output=json
```

### Yeni sağlayıcı eklemek

1. `src/providers/<sağlayıcı>.ts` oluştur — `ProviderResult` döndüren `fetch<Sağlayıcı>()` fonksiyonu yaz
2. `src/normalizer.ts` içine gerekli status/plug normalizasyon fonksiyonlarını ekle
3. `src/index.ts` içinde `Promise.allSettled` listesine ekle
4. `src/types.ts` içindeki `Provider` union tipine ekle

---

## Proje Yapısı

```
modules/station-providers/
├── scripts/
│   └── fetch-stations.ts    # CLI giriş noktası
├── src/
│   ├── index.ts             # fetchAllStations() — tüm sağlayıcıları çalıştırır
│   ├── types.ts             # Station, Socket, ProviderResult tipleri
│   ├── normalizer.ts        # Ortak normalizasyon fonksiyonları
│   └── providers/
│       ├── esarj.ts
│       ├── trugo.ts
│       └── zes.ts
├── package.json
└── tsconfig.json
```
