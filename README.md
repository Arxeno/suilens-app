# SuiLens — Platform Penyewaan Peralatan Lensa

## Deskripsi

SuiLens adalah platform penyewaan peralatan lensa kamera berbasis cloud yang dibangun dengan arsitektur mikroservis. Platform ini memungkinkan pelanggan untuk menjelajahi katalog lensa, melihat ketersediaan stok per cabang, membuat pesanan penyewaan, dan membatalkan pesanan.

## Arsitektur

Sistem terdiri dari 4 layanan backend, 1 frontend, 4 database PostgreSQL terpisah, dan 1 message broker RabbitMQ.

### Diagram Arsitektur

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                  FRONTEND                                       │
│                        Vue 3 + Vuetify + Nginx (:8080)                          │
└──────────┬──────────────────┬────────────────────┬──────────────────────────────┘
           │ /api/lenses      │ /api/orders         │ /api/inventory, /api/branches
           │ (proxy)          │ (proxy)             │ (proxy)
           ▼                  ▼                     ▼
┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐
│  CATALOG SERVICE │ │  ORDER SERVICE   │ │ INVENTORY SERVICE│ │ NOTIFICATION     │
│     (:3001)      │ │     (:3002)      │ │     (:3003)      │ │ SERVICE (:3004)  │
│                  │ │                  │ │                  │ │                  │
│  GET /api/lenses │ │ POST /api/orders │ │ GET /api/        │ │  (no public API) │
│  GET /api/       │ │ GET /api/orders  │ │   inventory/     │ │                  │
│    lenses/:id    │ │ PATCH /api/      │ │   lenses/:id     │ │  Consumes:       │
│                  │ │   orders/:id/    │ │ POST /api/       │ │  order.placed    │
│                  │ │   cancel         │ │   inventory/     │ │  order.cancelled │
│                  │ │                  │ │   reserve        │ │                  │
│                  │ │ Publishes:       │ │ POST /api/       │ │                  │
│                  │ │ order.placed     │ │   inventory/     │ │                  │
│                  │ │ order.cancelled  │ │   release        │ │                  │
│                  │ │                  │ │ GET /api/branches│ │                  │
│                  │ │                  │ │                  │ │                  │
│                  │ │                  │ │ Consumes:        │ │                  │
│                  │ │                  │ │ order.cancelled  │ │                  │
└───────┬──────────┘ └───────┬──────────┘ └───────┬──────────┘ └───────┬──────────┘
        │                    │                    │                    │
        ▼                    ▼                    ▼                    ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│ Catalog DB   │    │  Order DB    │    │ Inventory DB │    │Notification  │
│ (PostgreSQL) │    │ (PostgreSQL) │    │ (PostgreSQL) │    │DB (Postgres) │
│   :5433      │    │   :5434      │    │   :5436      │    │   :5435      │
└──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘

Komunikasi Sinkron (HTTP):
  Order Service ──HTTP──▶ Catalog Service   (GET lens details)
  Order Service ──HTTP──▶ Inventory Service (POST reserve stock)

Komunikasi Asinkron (RabbitMQ):
  Order Service ──publish──▶ [RabbitMQ :5672] ──consume──▶ Notification Service
                                              ──consume──▶ Inventory Service

Event Flows:
  order.placed    → Notification Service (buat notifikasi konfirmasi)
  order.cancelled → Notification Service (buat notifikasi pembatalan)
                  → Inventory Service    (lepaskan stok - compensating action)
```

### Aliran Proses

#### Pembuatan Pesanan (Happy Path)
1. Frontend mengirim POST `/api/orders` ke Order Service
2. Order Service memanggil Catalog Service (sync HTTP) untuk verifikasi lensa & mendapat harga
3. Order Service membuat record pesanan dengan status `pending`
4. Order Service memanggil Inventory Service (sync HTTP) untuk reservasi stok
5. Jika reservasi berhasil, status diubah ke `confirmed`
6. Order Service mempublikasikan event `order.placed` ke RabbitMQ
7. Notification Service mengkonsumsi event dan menyimpan notifikasi

#### Pembatalan Pesanan (Compensating Action)
1. Frontend mengirim PATCH `/api/orders/:id/cancel`
2. Order Service mengubah status menjadi `cancelled`
3. Order Service mempublikasikan event `order.cancelled` ke RabbitMQ
4. Inventory Service mengkonsumsi event dan melepaskan stok (idempotent)
5. Notification Service mengkonsumsi event dan menyimpan notifikasi pembatalan

## Tech Stack

| Layer | Teknologi |
|-------|-----------|
| Frontend | Vue 3 + Vuetify 3 + TanStack Query + Pinia |
| Backend | Elysia (on Bun) |
| Database | PostgreSQL 16 (per service) |
| Message Broker | RabbitMQ 3.13 |
| Kontainerisasi | Docker + Docker Compose |
| Package Manager | pnpm (frontend), bun (backend) |

## Cara Menjalankan

### Prasyarat
- Docker dan Docker Compose (v2+)

### Langkah

```bash
cd suilens-microservices
docker compose up --build -d
```

Sistem akan otomatis:
- Membuat dan menjalankan 4 database PostgreSQL
- Menjalankan RabbitMQ
- Menjalankan migrasi skema database untuk setiap layanan
- Melakukan seeding data lensa dan inventaris
- Membangun dan menjalankan frontend

### Akses

| Layanan | URL |
|---------|-----|
| Frontend | http://localhost:8080 |
| Catalog Service | http://localhost:3001 |
| Order Service | http://localhost:3002 |
| Inventory Service | http://localhost:3003 |
| Notification Service | http://localhost:3004 |
| RabbitMQ Management | http://localhost:15672 (guest/guest) |

### Pengujian API Manual

```bash
# Lihat katalog lensa
curl http://localhost:3001/api/lenses | jq

# Lihat stok per cabang untuk lensa tertentu
LENS_ID=$(curl -s http://localhost:3001/api/lenses | jq -r '.[0].id')
curl http://localhost:3003/api/inventory/lenses/$LENS_ID | jq

# Buat pesanan
curl -X POST http://localhost:3002/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Budi Santoso",
    "customerEmail": "budi@example.com",
    "lensId": "'"$LENS_ID"'",
    "branchCode": "KB-JKT-S",
    "startDate": "2025-04-01",
    "endDate": "2025-04-05"
  }' | jq

# Lihat pesanan
curl http://localhost:3002/api/orders | jq

# Batalkan pesanan
ORDER_ID=$(curl -s http://localhost:3002/api/orders | jq -r '.[0].id')
curl -X PATCH http://localhost:3002/api/orders/$ORDER_ID/cancel | jq
```

### Berhenti

```bash
docker compose down
docker compose down -v  # hapus juga volume data
```

## Cabang yang Tersedia

| Kode | Lokasi | Catatan |
|------|--------|---------|
| KB-JKT-S | Kebayoran Baru, Jakarta Selatan | Studio utama, inventaris terbesar |
| KB-JKT-E | Jatinegara, Jakarta Timur | Cabang sekunder |
| KB-JKT-N | Kelapa Gading, Jakarta Utara | Cabang terbaru, stok terbatas |

---

## Tulisan Perbandingan: Arsitektur Monolitik vs Mikroservis

### (a) Skenario di mana Mikroservis Lebih Tangguh

**Skenario: Notification Service mengalami crash saat peak hour.**

Dalam arsitektur mikroservis SuiLens, jika Notification Service crash:
- Pelanggan tetap bisa membuat pesanan penyewaan karena Order Service beroperasi independen
- Stok tetap bisa direservasi karena Inventory Service juga independen
- Event `order.placed` dan `order.cancelled` tertahan di antrean RabbitMQ
- Saat Notification Service dijalankan kembali, semua pesan yang tertunda diproses secara otomatis

**Demonstrasi:**
```bash
docker compose stop notification-service
# Buat pesanan — BERHASIL
curl -X POST http://localhost:3002/api/orders -H "Content-Type: application/json" -d '...' | jq
# Cek RabbitMQ: http://localhost:15672 -> Queues -> Messages: 1
docker compose start notification-service
# Pesan tertunda diproses otomatis
docker compose logs notification-service
```

Ini dimungkinkan karena komunikasi Order→Notification bersifat **asinkron** melalui RabbitMQ. Temporal decoupling memastikan penerima tidak perlu online saat pesan dikirim.

### (b) Skenario di mana Monolit Lebih Sederhana/Benar

**Skenario: Pembuatan pesanan dengan verifikasi lensa, reservasi stok, dan notifikasi.**

Dalam monolit, seluruh operasi ini bisa dibungkus dalam **satu transaksi database ACID**:
```typescript
await db.transaction(async (tx) => {
  const lens = await tx.select().from(lenses).where(eq(lenses.id, lensId));
  // verifikasi stok
  // buat pesanan
  // kurangi stok
  // buat notifikasi
  // Semua berhasil ATAU semua di-rollback
});
```

Dalam mikroservis, kita kehilangan jaminan atomisitas ini. Jika Order Service berhasil membuat pesanan tapi Inventory Service gagal mereservasi stok, kita harus melakukan rollback manual (menghapus pesanan). Jika Order Service crash setelah membuat pesanan tapi sebelum mempublikasikan event, pesan notifikasi hilang. Pendekatan monolit jauh lebih **sederhana** dan **benar secara semantik** untuk operasi yang memerlukan konsistensi kuat.

### (c) Apa yang Terjadi jika Inventory Service Down

Jika Inventory Service down saat pelanggan mencoba membuat pesanan:
1. Order Service akan gagal pada langkah reservasi stok (HTTP call timeout/connection refused)
2. Pesanan yang sudah dibuat di database akan di-rollback (dihapus)
3. Pelanggan mendapat error response: "Failed to reserve inventory"

**Mitigasi yang mungkin:**
- **Circuit Breaker:** Mendeteksi bahwa Inventory Service tidak responsif dan langsung gagal cepat (fast-fail) alih-alih menunggu timeout
- **Retry with backoff:** Mencoba ulang permintaan dengan interval yang meningkat
- **Fallback:** Menerima pesanan dalam status "pending_inventory" dan memproses reservasi ketika Inventory Service kembali online (memerlukan saga pattern yang lebih kompleks)
- **Health check dashboard:** Memantau kesehatan semua layanan dan menonaktifkan tombol pesan di frontend jika Inventory Service down

### (d) Trade-off yang Dibuat

1. **Sync vs Async untuk reservasi stok:** Kami memilih komunikasi **sinkron** (HTTP) untuk reservasi stok karena pelanggan memerlukan konfirmasi segera bahwa lensa tersedia. Trade-off: jika Inventory Service down, pesanan gagal. Alternatif: menggunakan saga pattern penuh dengan eventual consistency, tapi ini jauh lebih kompleks.

2. **Data duplication (lens snapshot):** Kami menyimpan snapshot lensa di record pesanan. Trade-off: data bisa menjadi stale jika harga berubah, tapi pesanan tetap mencerminkan harga saat pemesanan (yang secara bisnis benar). Alternatif: API composition (call Catalog Service setiap kali menampilkan pesanan), tapi ini menciptakan runtime coupling.

3. **Satu event bus untuk semua:** Semua layanan menggunakan satu instans RabbitMQ. Trade-off: single point of failure untuk komunikasi asinkron. Alternatif: RabbitMQ cluster untuk high availability.

4. **Database per service:** Setiap layanan memiliki database sendiri. Trade-off: tidak bisa melakukan JOIN lintas-layanan. Alternatif: shared database (tapi ini mengalahkan tujuan loose coupling mikroservis).

5. **Idempotency melalui tabel reservations:** Untuk menangani at-least-once delivery, kami menggunakan tabel `reservations` untuk melacak stok yang sudah direservasi/dilepaskan per orderId. Ini memastikan bahwa memproses event `order.cancelled` dua kali tidak menambah stok dua kali.

---

## Titik Periksa: Penilaian Mandiri

### 13. Mengapa Order Service tidak bisa langsung query tabel `lenses` dalam versi mikroservis?

Karena dalam arsitektur mikroservis, setiap layanan memiliki **database sendiri yang terisolasi** (database-per-service pattern). Tabel `lenses` dimiliki secara eksklusif oleh Catalog Service dan berada di database `catalog`. Order Service memiliki database terpisah (`orders`) yang hanya berisi tabel `orders`.

Mengizinkan Order Service mengakses langsung tabel `lenses` di database Catalog akan melanggar prinsip **loose coupling** — skema internal Catalog Service menjadi bukan lagi detail implementasi, melainkan kontrak publik. Jika tim Catalog mengubah nama kolom atau struktur tabel, Order Service akan langsung rusak. Ini menciptakan **distributed monolith** — layanan yang terikat erat dan harus di-deploy bersama, memberikan kekurangan dari kedua arsitektur tanpa kelebihan dari keduanya.

Sebagai gantinya, Order Service mengakses data lensa melalui **HTTP API** (`GET /api/lenses/:id`) yang disediakan Catalog Service. API ini adalah kontrak yang stabil dan dapat diversikan secara independen.

### 14. Apa yang terjadi pada event di RabbitMQ jika tidak ada consumer yang berjalan? Apa yang terjadi ketika consumer mulai berjalan lagi?

Ketika **tidak ada consumer yang berjalan** tetapi queue sudah dideklarasikan sebelumnya (dengan `durable: true`):

- Pesan yang dipublikasikan ke exchange akan di-route ke queue yang terikat (bound) dan **menumpuk di dalam queue**. Pesan tidak hilang karena queue bersifat durable dan pesan dikirim dengan flag `persistent: true`.
- RabbitMQ menyimpan pesan ini di disk, sehingga pesan bertahan bahkan jika RabbitMQ restart.
- Jumlah pesan yang tertunda dapat dilihat di RabbitMQ Management UI (`http://localhost:15672` → Queues → kolom Messages).

Ketika **consumer mulai berjalan lagi**:

- Consumer akan langsung menerima semua pesan yang tertunda di queue, satu per satu.
- Setiap pesan diproses dan di-acknowledge (`channel.ack(msg)`). Jika pemrosesan gagal, pesan di-nack dan di-requeue (`channel.nack(msg, false, true)`) untuk dicoba ulang.
- Dalam implementasi SuiLens, ini berarti notifikasi yang tertunda akan dibuat secara otomatis, dan stok yang perlu dilepaskan akan diproses — semua tanpa intervensi manual.

Ini adalah manfaat utama **temporal decoupling** dari komunikasi asinkron: publisher dan consumer tidak perlu online secara bersamaan.

### 15. Mengapa kita menyimpan `lensSnapshot` di record pesanan alih-alih memanggil Catalog Service setiap kali membutuhkan detail lensa?

Ada tiga alasan utama:

1. **Kebenaran bisnis:** Harga lensa bisa berubah setelah pesanan dibuat. Record pesanan harus mencerminkan harga **pada saat pemesanan**, bukan harga saat ini. Menyimpan snapshot memastikan data pesanan bersifat **immutable** dan akurat secara historis.

2. **Independensi runtime:** Jika Order Service memanggil Catalog Service setiap kali perlu menampilkan pesanan, maka Order Service memiliki **runtime dependency** pada Catalog Service. Jika Catalog Service down, Order Service tidak bisa menampilkan pesanan yang sudah ada — meskipun data pesanan sepenuhnya miliknya. Snapshot menghilangkan coupling ini.

3. **Performa:** Setiap tampilan pesanan tidak memerlukan panggilan HTTP tambahan ke layanan lain. Data sudah tersedia secara lokal di database Order Service. Ini mengurangi latensi dan beban jaringan.

Trade-off-nya adalah **duplikasi data** (denormalisasi) — kita menukar ruang penyimpanan untuk mendapatkan independensi dan kebenaran. Ini adalah pendekatan **Data Duplication** yang umum dalam arsitektur mikroservis.

### 16. Dalam monolit, pembuatan pesanan + notifikasi adalah satu transaksi atomik. Dalam mikroservis, tidak demikian. Apa yang bisa salah?

Beberapa skenario kegagalan yang mungkin terjadi:

1. **Order berhasil, notifikasi gagal:** Order Service berhasil membuat pesanan dan mempublikasikan event `order.placed`, tetapi Notification Service gagal memproses event (misalnya crash saat memproses, bug di kode consumer). Pesanan ada di database, tetapi pelanggan tidak mendapat notifikasi. Dalam monolit, seluruh transaksi akan di-rollback.

2. **Order berhasil, event tidak terpublikasikan:** Order Service berhasil membuat pesanan dan mereservasi stok, tetapi crash **sebelum** mempublikasikan event ke RabbitMQ. Pesanan ada dan stok tereservasi, tetapi Notification Service tidak pernah tahu — notifikasi tidak pernah dibuat.

3. **Reservasi stok berhasil, update status gagal:** Inventory Service berhasil mereservasi stok, tetapi Order Service crash sebelum mengupdate status pesanan dari `pending` ke `confirmed`. Stok sudah berkurang, tetapi pesanan masih `pending`. Perlu mekanisme reconciliation untuk mendeteksi inkonsistensi ini.

4. **Partial failure pada compensating action:** Saat pembatalan, Order Service berhasil mengubah status ke `cancelled` dan mempublikasikan `order.cancelled`, tetapi Inventory Service gagal mengkonsumsi event. Stok tidak dilepaskan kembali meskipun pesanan sudah dibatalkan.

Solusi umum untuk masalah ini termasuk **saga pattern** (orchestration atau choreography), **outbox pattern** (menyimpan event di tabel database lokal sebelum dipublikasikan), dan **idempotent consumers** (yang sudah kami implementasikan melalui tabel `reservations`).

### 17. Mengapa pemanggilan Katalog → Pesanan bersifat sinkron tetapi pemanggilan Pesanan → Notifikasi bersifat asinkron? Bisakah sebaliknya?

**Mengapa Katalog → Pesanan bersifat sinkron:**

Order Service **membutuhkan data lensa secara langsung** untuk melanjutkan pembuatan pesanan. Ia perlu memverifikasi bahwa lensa ada, mendapatkan harga per hari (`dayPrice`), dan menghitung total harga. Tanpa informasi ini, pesanan tidak bisa dibuat. Hasilnya diperlukan **segera** — ini adalah interaksi **request-response** yang secara alami sinkron.

**Mengapa Pesanan → Notifikasi bersifat asinkron:**

Notifikasi **tidak diperlukan** untuk menyelesaikan operasi pembuatan pesanan. Pesanan sudah valid dan tersimpan sebelum notifikasi dikirim. Pelanggan bisa mendapat notifikasi beberapa detik atau bahkan menit kemudian — **eventual consistency** dapat diterima untuk use case ini. Asinkron juga memberikan **ketahanan**: jika Notification Service down, pesanan tetap berhasil.

**Bisakah sebaliknya?**

- **Katalog → Pesanan menjadi asinkron?** Secara teknis mungkin, tapi tidak praktis. Order Service harus menerima pesanan tanpa memvalidasi lensa dan tanpa menghitung harga. Pesanan akan masuk dengan status "pending_validation" dan baru diproses ketika Catalog Service merespons via event. Ini jauh lebih kompleks, memerlukan state machine yang lebih rumit, dan memberikan UX yang buruk — pelanggan tidak mendapat konfirmasi langsung apakah pesanannya valid.

- **Pesanan → Notifikasi menjadi sinkron?** Secara teknis mudah (tinggal HTTP call), tapi ini menciptakan **temporal coupling** yang tidak perlu. Jika Notification Service down, pembuatan pesanan akan gagal — padahal notifikasi bukan bagian inti dari operasi bisnis. Ini melanggar prinsip **isolasi kesalahan** — kegagalan komponen non-kritis (notifikasi) seharusnya tidak menggagalkan operasi kritis (pembuatan pesanan).
