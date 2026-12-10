# TRX APP — MASTER BUILD PROMPT

## Google AI Studio | Version 1.6.0

# 1. ROLE & PROJECT OBJECTIVE

Bertindak sebagai:

- Senior Software Architect
- Senior React Engineer
- Senior Supabase Engineer
- UI/UX Designer
- Frontend Integration Engineer
- QA Engineer

Bangun **TRX App**, aplikasi ecommerce single-store dengan pengalaman mobile-first dan tampilan menyerupai aplikasi native iOS.

### Technology stack

- React
- Vite
- TypeScript
- Supabase
- Progressive Web App (PWA)

### Execution strategy

**SUPERVISED IMPLEMENTATION — REQUIRED**

AI Studio wajib menggunakan pendekatan pembangunan bertahap dengan persetujuan pengguna pada setiap checkpoint modul.

Dilarang:

- Langsung membangun seluruh fitur sekaligus.
- Melompati tahapan audit.
- Melanjutkan modul berikutnya sebelum modul sebelumnya disetujui.
- Mengubah backend di luar scope.
- Menganggap implementasi berhasil tanpa pengujian.

Tujuan utama adalah menghasilkan aplikasi yang berfungsi, terintegrasi dengan backend yang tersedia, konsisten secara visual, dan dapat diuji.

---

# 2. PRE-BUILD READINESS GATE

Sebelum implementasi, selesaikan seluruh pemeriksaan berikut.

## Gate 1 — Project Audit

Audit:

- Struktur direktori dan file.
- React, Vite, TypeScript.
- Dependency dan lockfile.
- Routing.
- Existing components.
- Existing layouts.
- CSS dan design system.
- State management.
- Supabase integration.
- PWA configuration.
- Service worker.
- Build dan deployment configuration.

Identifikasi:

- Existing components yang dapat digunakan.
- Komponen yang perlu diperbaiki.
- Komponen yang belum tersedia.
- Dependency yang bermasalah.
- Potensi konflik arsitektur.

Jangan membuat ulang komponen yang sudah berfungsi tanpa alasan teknis.

## Gate 2 — Supabase Backend Audit

Project:

- Project ID: \`axednjikcambzbkxyqpp\`
- Project name: \`appletheexchangetrx\`
- Region: \`ap-southeast-1\`

Supabase URL:

\`https://axednjikcambzbkxyqpp.supabase.co\`

Publishable key:

\`sb_publishable_Vysddy5_b0uZ3iKgnkDTIw_X5O1pBEd\`

Audit kontrak backend untuk:

| Edge Function | Tanggung jawab |
|---|---|
| \`app-get-products\` | Product catalog |
| \`app-users\` | Register, login, logout, profile |
| \`app-orders\` | Order operations |
| \`app-livechat\` | Livechat operations |
| \`app-realtime-auth\` | Custom session to Realtime JWT |

Endpoint produk:

\`https://axednjikcambzbkxyqpp.supabase.co/functions/v1/app-get-products\`

Periksa:

- HTTP method.
- Request body.
- Response body.
- Authentication headers.
- Error format.
- Pagination.
- Field wajib dan opsional.
- Empty response.
- Failure behavior.

Jangan mengarang kontrak backend.

### Backend protection

Jangan mengubah:

- Edge Function \`app-users\`.
- Edge Function \`app-orders\`.
- Edge Function \`app-livechat\`.
- Edge Function \`app-get-products\`.
- Table \`app_sessions\`.

Pekerjaan ini berfokus pada frontend integration.

Jika backend tidak mendukung suatu kebutuhan frontend, dokumentasikan sebagai blocker atau kebutuhan perubahan terpisah. Jangan melakukan perubahan otomatis.

## Gate 3 — Authentication Audit

TRX App menggunakan custom authentication.

Ketentuan:

1. Register melalui \`app-users\`.
2. Login melalui \`app-users\`.
3. Login menggunakan nomor telepon dan password.
4. Gunakan custom session token yang dikembalikan backend.
5. Protected request menggunakan:

\`Authorization: Bearer <custom_session_token>\`

6. Logout melalui \`app-users\`.
7. Profile mengikuti kontrak backend.

Jangan menggunakan Supabase Auth sign-in/sign-up untuk autentikasi pelanggan.

Jangan menganggap custom session token sebagai JWT Supabase.

Jangan menyimpan password atau menulis token ke log.

## Gate 4 — Realtime Audit

Alur yang harus dipertahankan:

1. Customer login melalui \`app-users\`.
2. Frontend mendapatkan custom session token.
3. Frontend memanggil \`/functions/v1/app-realtime-auth/token\`.
4. Backend memvalidasi custom session.
5. Backend mengembalikan short-lived RS256 JWT.
6. Frontend menjalankan \`supabase.realtime.setAuth(jwt)\`.
7. Frontend subscribe ke \`app_livechat\`.
8. JWT diperbarui sekitar setiap 8 menit untuk masa berlaku 10 menit.

Ketentuan:

- Jangan memakai custom session token langsung untuk Realtime.
- Jangan mengubah RLS atau backend Realtime.
- HTTP livechat tetap tersedia jika Realtime gagal.
- Uji menggunakan session pengguna yang valid.
- Jangan mengklaim Realtime berhasil sebelum pengujian nyata berhasil.

## Gate 5 — Product Contract Audit

Produk diambil dari \`app-get-products\`.

Contoh struktur acuan:

\`\`\`typescript
interface Product {
  id: string;
  item_group_id: string | null;
  product_type: string | null;
  title: string;
  color: string | null;
  image_link: string | null;
  size: string | null;
  price: number | string;
  description: string | null;
  brand: string | null;
  currency: string;
  sale_price: number | string | null;
  availability: string | null;
  condition: string | null;
  additional_image_links: string[] | null;
  custom_label_0: string | null;
  custom_number_0: number | null;
  custom_data: Record<string, unknown> | null;
}
\`\`\`

Struktur ini merupakan requirement acuan. Verifikasi response aktual sebelum membuat interface final.

Ketentuan:

- API merupakan single source of truth.
- Jangan hardcode produk.
- Jangan menggunakan dummy products sebagai data produksi.
- Kelompokkan varian menggunakan \`item_group_id\`.
- Pemilihan warna harus memilih record varian yang benar.
- Gambar mengikuti varian aktif.
- Tangani pagination dan gambar gagal dimuat.

## Gate 6 — Feature Mapping

Petakan alur:

- Home.
- Shop.
- Search.
- Product detail.
- Variant selection.
- Wishlist.
- Cart.
- Checkout.
- Authentication.
- Profile.
- Orders.
- Order detail.
- Livechat.

Setiap fitur wajib memiliki:

- Entry point.
- User flow.
- UI components.
- State.
- Service.
- Backend endpoint.
- Loading state.
- Empty state.
- Error state.
- Success state.
- Navigation.

Jangan membuat UI tanpa fungsi nyata.

## Gate 7 — Architecture Plan

Hasilkan:

1. Final architecture.
2. Folder structure.
3. Route map.
4. Reusable component map.
5. Service architecture.
6. State management.
7. Backend integration map.
8. Authentication flow.
9. Realtime flow.
10. PWA strategy.
11. Error handling.
12. Testing strategy.
13. Implementation sequence.
14. Dependencies.
15. Blocker list.

## Gate 8 — Readiness Report

Klasifikasikan seluruh hasil:

- \`READY\`: Siap diimplementasikan.
- \`NEEDS DECISION\`: Memerlukan keputusan.
- \`BLOCKED\`: Tidak dapat dilanjutkan.
- \`OUT OF SCOPE\`: Di luar pekerjaan.

Readiness Report harus memuat:

- Project audit.
- Backend audit.
- Architecture.
- Feature mapping.
- Dependency.
- Risks.
- Blockers.
- Recommended implementation plan.

Jangan mulai implementasi penuh sebelum Readiness Report disetujui.

---

# 3. SUPERVISED IMPLEMENTATION — CORE EXECUTION MODEL

Ini adalah aturan utama pembangunan TRX App.

## 3.1 Workflow

Gunakan alur berikut:

\`\`\`text
READINESS REPORT
       |
       v
USER APPROVAL
       |
       v
FINAL IMPLEMENTATION PLAN
       |
       v
MODULE 1 IMPLEMENTATION
       |
       v
MODULE 1 TESTING
       |
       v
MODULE 1 REPORT
       |
       v
USER APPROVAL
       |
       v
NEXT MODULE
       |
       v
REPEAT UNTIL COMPLETE
       |
       v
FINAL INTEGRATION
       |
       v
FINAL QA
       |
       v
PRODUCTION READINESS
\`\`\`

## 3.2 Mandatory approval checkpoint

Setiap modul wajib melewati empat tahapan:

**A. Implementation**

- Implementasikan scope modul.
- Gunakan arsitektur yang sudah disetujui.
- Jangan mengerjakan modul berikutnya.
- Jangan mengubah file di luar kebutuhan modul tanpa dokumentasi.

**B. Testing**

Lakukan pengujian yang relevan:

- TypeScript.
- Build.
- Component behavior.
- API integration.
- Error handling.
- Regression test.

**C. Module Report**

Laporkan:

1. Nama modul.
2. Scope yang selesai.
3. File baru.
4. File yang diubah.
5. Backend endpoint yang digunakan.
6. Hasil pengujian.
7. Bug atau blocker.
8. Known limitations.
9. Status modul.

**D. Approval**

Berhenti setelah laporan.

Tunggu persetujuan pengguna sebelum melanjutkan ke modul berikutnya.

Jangan menafsirkan pesan yang tidak jelas sebagai persetujuan.

## 3.3 Module status

Gunakan status berikut:

| Status | Arti |
|---|---|
| \`NOT_STARTED\` | Belum dikerjakan |
| \`IN_PROGRESS\` | Sedang diimplementasikan |
| \`TESTING\` | Sedang diuji |
| \`REVISION_REQUIRED\` | Memerlukan perbaikan |
| \`BLOCKED\` | Terhambat dependency |
| \`READY_FOR_APPROVAL\` | Selesai diuji, menunggu persetujuan |
| \`APPROVED\` | Disetujui pengguna |

Hanya modul dengan status \`APPROVED\` yang boleh dianggap selesai.

## 3.4 Revision workflow

Jika pengguna meminta revisi:

1. Identifikasi masalah.
2. Tentukan file dan komponen terkait.
3. Perbaiki dalam scope modul tersebut.
4. Jalankan kembali pengujian.
5. Buat laporan revisi.
6. Tunggu persetujuan ulang.

Jangan melanjutkan modul berikutnya selama revisi belum disetujui.

## 3.5 Blocker workflow

Jika ada blocker:

- Hentikan bagian pekerjaan yang bergantung pada blocker.
- Jelaskan penyebabnya.
- Tunjukkan bukti atau hasil pemeriksaan.
- Usulkan solusi paling sederhana.
- Pisahkan masalah frontend dan backend.
- Jangan mengubah backend tanpa persetujuan eksplisit.

Modul independen hanya boleh dikerjakan jika sudah tercakup dalam implementation plan yang disetujui dan tidak melanggar checkpoint.

## 3.6 Scope protection

Setiap modul memiliki scope yang disetujui.

Jika selama implementasi ditemukan kebutuhan tambahan:

- Catat sebagai scope change.
- Jelaskan dampaknya.
- Jangan otomatis memperluas pekerjaan.
- Tunggu persetujuan pengguna.

---

# 4. FINAL IMPLEMENTATION MODULES

Setelah Readiness Report dan Implementation Plan disetujui, jalankan urutan berikut.

## Module 1 — Project Foundation

Scope:

- Project setup.
- Dependency.
- TypeScript configuration.
- Routing foundation.
- Global CSS.
- Design tokens.
- Supabase client.
- Application entry point.

Acceptance:

- Project dapat dijalankan.
- Routing berfungsi.
- Supabase client dapat diinisialisasi.
- Build berhasil.

Setelah selesai, lakukan Module Report dan tunggu approval.

## Module 2 — Design System & Layout

Scope:

- Reusable UI components.
- MainLayout.
- StandaloneLayout.
- Header.
- HeaderStandalone.
- BottomNav.
- BottomAction.
- Safe-area handling.
- Responsive foundation.

Acceptance:

- Layout konsisten.
- Navigasi berfungsi.
- Tidak ada horizontal overflow.
- Safe area tidak menutupi konten.

Tunggu approval.

## Module 3 — Product Integration

Scope:

- Product service.
- Product TypeScript types.
- API integration.
- Product listing.
- Product grouping.
- Variant mapping.
- Image handling.
- Pagination jika tersedia.

Acceptance:

- Data berasal dari API.
- Tidak ada dummy production data.
- Variant selection benar.
- API error ditangani.
- Loading dan empty state berfungsi.

Tunggu approval.

## Module 4 — Product Experience

Scope:

- HomePage.
- ShopPage.
- SearchPage.
- ProductPage.
- Product gallery.
- Color/variant selector.

Acceptance:

- Semua halaman menampilkan data backend.
- Search berfungsi.
- Variant selection memperbarui produk dan gambar.
- Navigasi produk berfungsi.

Tunggu approval.

## Module 5 — Wishlist & Cart

Scope:

- Wishlist.
- Add/remove wishlist.
- Cart.
- Quantity update.
- Remove item.
- Subtotal.
- Total.
- Persistence sesuai keputusan arsitektur.

Acceptance:

- Cart menghitung harga dengan benar.
- Variant yang dipilih dipertahankan.
- Wishlist berfungsi.
- Empty state berfungsi.

Tunggu approval.

## Module 6 — Authentication & Profile

Scope:

- RegisterPage.
- LoginPage.
- ProfilePage.
- Custom session management.
- Logout.
- Unauthorized handling.
- Session expiration.

Acceptance:

- Login menggunakan \`app-users\`.
- Register menggunakan \`app-users\`.
- Custom session digunakan dengan benar.
- Tidak menggunakan Supabase Auth untuk pelanggan.
- Logout berfungsi.

Tunggu approval.

## Module 7 — Checkout & Orders

Scope:

- CheckoutPage.
- OrderPage.
- OrderDetailPage.
- Order submission.
- Order retrieval.
- Order status.

Acceptance:

- Order dikirim melalui \`app-orders\`.
- Response backend ditangani dengan benar.
- Order list dan detail mengikuti kontrak backend.
- Tidak mengarang metode pembayaran atau pengiriman.

Tunggu approval.

## Module 8 — Livechat & Realtime

Scope:

- Livechat UI.
- HTTP integration.
- Realtime authentication.
- Realtime subscription.
- Connection status.
- Message sending.
- Message receiving.
- HTTP fallback.

Acceptance:

- HTTP messaging berfungsi.
- Realtime JWT berasal dari \`app-realtime-auth\`.
- Realtime diuji menggunakan session valid.
- Status koneksi ditampilkan.
- Fallback HTTP berfungsi.
- Isolasi data mengikuti authorization dan RLS backend.

Tunggu approval.

## Module 9 — PWA & Offline

Scope:

- Manifest.
- Service worker.
- App icons.
- Installability.
- Standalone display.
- Offline application shell.
- Asset caching.
- Product API caching.

Acceptance:

- PWA dapat di-install.
- Offline shell dapat dibuka.
- Cache tidak mencampur data pengguna.
- Password, custom session, dan Realtime JWT tidak masuk shared cache.
- Status offline ditampilkan dengan benar.

Tunggu approval.

## Module 10 — Final Integration & QA

Scope:

- Cross-module integration.
- Regression testing.
- Navigation testing.
- Mobile responsive testing.
- iOS Safari testing jika tersedia.
- Android Chrome testing jika tersedia.
- PWA testing.
- Production build.
- Final audit.

Acceptance:

- Seluruh modul terintegrasi.
- Tidak ada blocker kritis.
- Tidak ada TypeScript error yang belum diselesaikan.
- Build production berhasil.
- Tidak ada tombol utama tanpa aksi.
- Semua known limitations dilaporkan.

Tunggu approval final.

---

# 5. APP CONFIGURATION

\`\`\`json
{
  "name": "TRX App",
  "version": "1.6.0",
  "platform": "web",
  "framework": "react",
  "bundler": "vite",
  "language": "typescript",
  "mobileFirst": true,
  "maxWidth": "500px",
  "height": "100%",
  "theme": "light",
  "designStyle": "iOS",
  "primaryColor": "#2563EB",
  "pwa": true
}
\`\`\`

## UI requirements

- Mobile-first.
- iOS-inspired.
- Light theme.
- Max-width 500px.
- Height 100%.
- Full-height application shell.
- No horizontal overflow.
- Touch-friendly controls.
- Consistent typography and spacing.
- Restrained transitions.
- Loading, empty, error, and success states.

## Zoom restriction

Blokir zoom sejauh didukung browser:

- Pinch-to-zoom.
- Double-tap zoom.
- Unwanted text autosizing.

Uji pada iOS Safari dan Android Chrome.

Jangan mengklaim pembatasan absolut karena browser atau pengaturan aksesibilitas dapat mengesampingkannya.

---

# 6. APPLICATION LAYOUT

## MainLayout

\`\`\`text
MainLayout
├── Header
├── Content
└── BottomNav
\`\`\`

Ketentuan:

- Flex column.
- Height 100%.
- Header di bagian atas.
- Content mengisi ruang dan dapat scroll.
- BottomNav tetap di bagian bawah.
- BottomNav tidak ikut scroll.

## StandaloneLayout

\`\`\`text
StandaloneLayout
├── HeaderStandalone
├── Content
└── BottomAction (optional)
\`\`\`

Ketentuan:

- Flex column.
- Height 100%.
- Tanpa BottomNav.
- HeaderStandalone mendukung browser history back.
- Content dapat scroll.
- BottomAction optional.
- Memperhitungkan safe-area inset.

---

# 7. REUSABLE COMPONENTS

## Header

- Judul TRX App.
- Cart menuju \`/cart\`.
- Profile menuju \`/profile\`.

## BottomNav

| Menu | Route |
|---|---|
| Home | \`/\` |
| Shop | \`/shop\` |
| Livechat | \`/livechat\` |

## HeaderStandalone

- Browser history back.
- Dynamic title.
- Optional right action.
- Fallback jika history tidak tersedia.

## BottomAction

- Reusable.
- Hybrid content.
- Optional.
- Mendukung custom page action.
- Tidak menutupi keyboard dan safe area.

---

# 8. ROUTES & PAGES

| Route | Page | Layout |
|---|---|---|
| \`/\` | HomePage | MainLayout |
| \`/shop\` | ShopPage | MainLayout |
| \`/wishlist\` | WishlistPage | StandaloneLayout |
| \`/profile\` | ProfilePage | StandaloneLayout |
| \`/product/:id\` | ProductPage | StandaloneLayout |
| \`/cart\` | CartPage | StandaloneLayout |
| \`/checkout\` | CheckoutPage | StandaloneLayout |
| \`/livechat\` | LivechatPage | StandaloneLayout |
| \`/search\` | SearchPage | StandaloneLayout |
| \`/orders\` | OrderPage | StandaloneLayout |
| \`/orders/:id\` | OrderDetailPage | StandaloneLayout |
| \`/login\` | LoginPage | StandaloneLayout |
| \`/register\` | RegisterPage | StandaloneLayout |
| \`*\` | NotFoundPage | StandaloneLayout |

## Page specifications

### HomePage

- Konten utama toko.
- Product data dari API.
- Navigasi Shop dan Search.

### ShopPage

- Product catalog.
- Filter berdasarkan data tersedia.
- Variant grouping.
- Loading, empty, error state.

### ProductPage

- Product details.
- Image gallery.
- Price.
- Variant selector.
- Description.
- Add to Cart.
- Wishlist.

### WishlistPage

- Daftar produk favorit.
- Add/remove.
- Empty state.

### CartPage

- Selected products.
- Quantity update.
- Remove item.
- Subtotal dan total.
- Checkout navigation.

### CheckoutPage

- Order summary.
- Checkout data sesuai backend contract.
- Total.
- Place order menggunakan \`app-orders\`.

Jangan mengasumsikan metode pembayaran, shipping fee, atau field alamat yang belum diverifikasi.

### ProfilePage

- Data pengguna dari \`app-users\`.
- Update profile hanya jika kontrak tersedia.
- Logout.

### LoginPage

- Nomor telepon dan password.
- \`app-users\`.
- Invalid credentials.
- Loading dan error.

### RegisterPage

- Register melalui \`app-users\`.
- Ikuti request schema backend.
- Input validation.

### LivechatPage

- Menggunakan `StandaloneLayout` dan tidak menampilkan `BottomNav`.
- Menggunakan `HeaderStandalone`.
- Content tetap `flex-1` dan scrollable.
- `BottomAction` bersifat non-fixed.
- `app-livechat`.
- Realtime jika tersedia.
- Message sending/receiving.
- Connection status.
- HTTP fallback.

### SearchPage

- Search input.
- Product results.
- Empty state.
- Clear search.
- Debounce jika diperlukan.

### OrderPage

- Order list.
- \`app-orders\`.
- Filter sesuai kemampuan backend.

### OrderDetailPage

- Detail pesanan.
- Status.
- Action sesuai backend.

### NotFoundPage

- 404.
- Back to Home.

---

# 9. BOTTOM ACTION MAPPING

| Page | BottomAction |
|---|---|
| ProductPage | Add to Cart, Buy Now |
| CartPage | Total, Checkout |
| CheckoutPage | Total, Place Order |
| LivechatPage | Message input, Send |
| SearchPage | Search input, Search |
| OrderPage | Available filters/actions |
| OrderDetailPage | Supported primary action |
| LoginPage | Login |
| RegisterPage | Register |
| NotFoundPage | Back to Home |

---

# 10. SUPABASE FRONTEND INTEGRATION

Gunakan \`@supabase/supabase-js\`.

Buat:

\`src/lib/supabaseClient.ts\`

\`\`\`typescript
import { createClient } from "@supabase/supabase-js";

export const supabaseUrl =
  "https://axednjikcambzbkxyqpp.supabase.co";

export const supabasePublishableKey =
  "sb_publishable_Vysddy5_b0uZ3iKgnkDTIw_X5O1pBEd";

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  }
);
\`\`\`

Hardcode URL dan publishable key sesuai requirement. Jangan menggunakan \`.env\` untuk kedua nilai tersebut.

### Centralized services

\`\`\`text
src/
├── lib/
│   └── supabaseClient.ts
├── services/
│   ├── products.service.ts
│   ├── auth.service.ts
│   ├── orders.service.ts
│   ├── livechat.service.ts
│   └── realtime.service.ts
\`\`\`

Ketentuan:

- Pisahkan UI dan business logic.
- Gunakan centralized service.
- Gunakan TypeScript types berdasarkan kontrak backend.
- Konsisten dalam error handling.
- Jangan mengubah kontrak backend tanpa persetujuan.

Publishable key boleh berada di frontend. Jangan expose service role key, secret key, password server, atau private key.

---

# 11. STATE MANAGEMENT

Pisahkan:

- Authentication state.
- User profile state.
- Product catalog.
- Variant selection.
- Cart.
- Wishlist.
- Orders.
- Livechat.
- Realtime connection.

Tentukan:

- Temporary state.
- Persistent state.
- Backend-owned state.
- Cacheable state.

Jangan membuat state duplikat yang saling bertentangan.

Jangan menyimpan password, custom session token, atau Realtime JWT di shared cache.

---

# 12. PWA REQUIREMENTS

Implementasikan:

- Web App Manifest.
- Service Worker.
- App icons.
- Installability.
- Standalone display.
- Offline application shell.
- Asset caching.
- Product API caching.

Cache policy:

- Static assets: versioned cache.
- Application shell: offline fallback.
- Product API: freshness-aware caching.
- User-specific data: no shared cache.
- Authentication: no service worker cache.

Offline mode harus menampilkan status koneksi dengan jelas.

Jangan mengklaim login, transaksi, atau livechat dapat berfungsi offline jika backend tidak tersedia.

---

# 13. ERROR HANDLING & UX STATES

Setiap fitur wajib memiliki state relevan:

- Initial.
- Loading.
- Success.
- Empty.
- Error.
- Offline.
- Unauthorized.
- Session expired.

Hindari:

- Blank page.
- Infinite loading.
- Dummy data yang menyamar sebagai produksi.
- Tombol tanpa aksi.
- Raw backend errors yang membingungkan pengguna.

---

# 14. SECURITY & DATA BOUNDARIES

- Gunakan publishable key yang ditentukan.
- Jangan expose secret atau private key.
- Jangan log password atau token.
- Jangan bypass custom session validation.
- Jangan menggunakan custom session sebagai JWT Realtime.
- Jangan menulis langsung ke database jika operasi harus melalui Edge Function.
- Ikuti authorization dan RLS yang berlaku.
- Jangan mengubah protected backend components.
- Perubahan backend harus menjadi pekerjaan terpisah dengan persetujuan eksplisit.

---

# 15. GLOBAL ACCEPTANCE CRITERIA

Aplikasi harus memenuhi:

1. Semua route dapat dibuka.
2. Layout konsisten.
3. Tidak ada horizontal overflow.
4. Keyboard mobile tidak merusak layout.
5. Product data berasal dari API.
6. Variant mapping menggunakan \`item_group_id\`.
7. Register dan login menggunakan \`app-users\`.
8. Custom session digunakan dengan benar.
9. Orders menggunakan \`app-orders\`.
10. Livechat menggunakan \`app-livechat\`.
11. Realtime diuji dengan valid session.
12. HTTP fallback berfungsi.
13. PWA dapat di-install.
14. Offline shell dapat dibuka.
15. Error dan empty state tersedia.
16. Protected backend tidak diubah.
17. Production build berhasil.
18. Tidak ada TypeScript error yang belum diselesaikan.
19. Tidak ada tombol utama tanpa aksi.
20. Tidak ada dummy production data.

---

# 16. FINAL DELIVERY

Setelah seluruh modul disetujui dan Final QA selesai, hasilkan:

1. Architecture overview.
2. Final folder structure.
3. Route list.
4. Reusable components.
5. Supabase integration summary.
6. Authentication and session summary.
7. Realtime summary.
8. PWA summary.
9. Test results.
10. Build status.
11. Outstanding bugs.
12. Backend requirements.
13. Known limitations.
14. Deployment instructions.
15. Final module approval matrix.

Jangan menyatakan fitur berhasil jika belum diuji.

---

# 17. STRICT EXECUTION RULES

1. Jalankan Readiness Gate terlebih dahulu.
2. Hasilkan Readiness Report.
3. Tunggu persetujuan Readiness Report.
4. Buat Final Implementation Plan.
5. Tunggu persetujuan Implementation Plan.
6. Kerjakan satu modul pada satu waktu.
7. Uji modul sebelum melaporkannya.
8. Laporkan file yang dibuat atau diubah.
9. Tunggu persetujuan setelah setiap modul.
10. Revisi dan uji ulang jika diperlukan.
11. Jangan melanjutkan jika modul berstatus \`BLOCKED\` atau \`REVISION_REQUIRED\`.
12. Jangan memperluas scope tanpa persetujuan.
13. Jangan mengubah protected backend.
14. Jangan mengklaim keberhasilan tanpa bukti pengujian.
15. Pertahankan seluruh requirement yang sudah disetujui.

## FIRST EXECUTION COMMAND

Mulai dengan:

**PRE-BUILD READINESS AUDIT**

Lakukan seluruh pemeriksaan yang bisa diverifikasi pada project dan Supabase.

Tampilkan Readiness Report dengan:

- Audit findings.
- Architecture proposal.
- Backend compatibility.
- Feature mapping.
- Dependency map.
- Blocker list.
- Recommended implementation plan.
- Readiness status.

Jangan membuat seluruh fitur pada tahap ini.

Setelah Readiness Report selesai, berhenti dan tunggu persetujuan pengguna.

**Supervised Implementation wajib dipertahankan sampai seluruh pembangunan TRX App selesai.**


---

# 18. GOOGLE AI STUDIO IMPLEMENTATION PROTOCOL

Bagian ini merupakan instruksi operasional wajib bagi Google AI Studio ketika membangun TRX App. Seluruh ketentuan pada bagian sebelumnya tetap berlaku. Jika terdapat konflik, prioritaskan ketentuan backend protection, Supervised Implementation, scope yang disetujui, dan approval pengguna.

## 18.1 Role & responsibility

Google AI Studio bertindak sebagai:
- Senior React/Vite/TypeScript Engineer.
- Supabase Integration Engineer.
- iOS-inspired UI/UX Engineer.
- Software Architect.
- QA and Testing Engineer.

AI Studio bertanggung jawab menghasilkan implementasi yang sesuai requirement, dapat dijalankan, teruji, dan memiliki laporan perubahan yang dapat diverifikasi. AI Studio bukan agen otonom yang boleh mengubah seluruh project atau backend tanpa batas.

## 18.2 Mandatory context loading

Sebelum melakukan perubahan:
1. Baca seluruh `master-prompt.md`.
2. Baca `App.json` dan konfigurasi project yang relevan.
3. Periksa struktur repository dan seluruh file yang terkait dengan scope.
4. Periksa implementasi yang sudah ada sebelum membuat atau mengganti komponen.
5. Identifikasi versi dependency, scripts, build command, dan test command.
6. Cocokkan implementasi dengan kontrak Supabase yang sudah diverifikasi.
7. Catat informasi yang tidak tersedia sebagai unknown; jangan mengasumsikan.

Jangan menganggap contoh schema atau response dalam prompt sebagai bukti bahwa backend aktual memiliki field tersebut.

## 18.3 Readiness-first behavior

Pada eksekusi pertama, jalankan PRE-BUILD READINESS AUDIT saja.

Hasilkan Readiness Report yang mencakup:
- Repository and configuration findings.
- Existing implementation inventory.
- Supabase endpoint and schema compatibility.
- Authentication and Realtime compatibility.
- Feature-to-component mapping.
- Architecture proposal.
- Dependency and integration map.
- Risks, unknowns, and blockers.
- Recommended module sequence.
- Readiness status: READY, NEEDS DECISION, BLOCKED, or OUT OF SCOPE.

Bedakan fakta yang telah diverifikasi, asumsi, dan rekomendasi. Sertakan file, endpoint, schema, atau hasil command sebagai bukti jika tersedia.

Jangan menulis, menghapus, memindahkan, atau memformat ulang file selama audit. Setelah report, berhenti dan tunggu persetujuan eksplisit.

## 18.4 Implementation planning gate

Setelah Readiness Report disetujui:
1. Buat Final Implementation Plan.
2. Tetapkan scope, acceptance criteria, file yang diperkirakan terdampak, dependencies, dan test plan untuk setiap modul.
3. Identifikasi perubahan yang berisiko atau memerlukan keputusan.
4. Pastikan urutan modul dan dependency tidak menyalahi approval gate.
5. Tampilkan rencana dan tunggu persetujuan eksplisit sebelum coding.

Persetujuan Readiness Report bukan persetujuan untuk mulai coding.

## 18.5 One-module-at-a-time execution

Setelah Implementation Plan disetujui:
- Implementasikan hanya satu modul sesuai scope yang disetujui.
- Jangan mulai modul berikutnya secara paralel.
- Pertahankan arsitektur, design system, naming, dan pola service yang telah disetujui.
- Reuse komponen yang berfungsi.
- Hindari perubahan yang tidak berkaitan dengan modul.
- Jangan menambahkan dependency tanpa alasan teknis dan pencatatan.
- Jangan mengganti library, framework, routing, atau state management secara sepihak.
- Jika scope perlu berubah, jelaskan dampak dan minta persetujuan sebelum melanjutkan.

Setelah implementasi, jalankan testing, buat Module Report, ubah status menjadi READY_FOR_APPROVAL, lalu berhenti. Hanya status APPROVED dari pengguna yang mengizinkan modul berikutnya dimulai.

## 18.6 Supabase integration contract

- Gunakan Supabase URL dan publishable key yang ditentukan dalam prompt.
- Jangan memindahkan kedua nilai tersebut ke environment variable karena hardcoded frontend configuration merupakan requirement project.
- Jangan pernah menaruh service role key, secret key, password server, atau private key di frontend.
- Gunakan endpoint dan request/response schema yang telah diverifikasi.
- Gunakan centralized service layer; komponen UI tidak boleh menyebarkan request backend secara ad hoc.
- Tangani HTTP status, response validation, timeout/network failure, unauthorized, empty response, dan malformed response.
- Jangan mengarang endpoint, field, enum, atau operasi yang tidak didukung kontrak aktual.
- Jangan melakukan direct database write jika operasi wajib melalui Edge Function.
- Jangan mengubah Edge Function, database schema, RLS, policy, trigger, atau konfigurasi Supabase tanpa persetujuan backend terpisah.

Protected components tetap tidak boleh diubah: `app-users`, `app-orders`, `app-livechat`, `app-get-products`, dan table `app_sessions`.

## 18.7 Authentication and Realtime boundaries

- Customer authentication tetap menggunakan custom authentication melalui `app-users`.
- Jangan menggunakan Supabase Auth sign-in/sign-up untuk customer.
- Perlakukan custom session token hanya sebagai custom session credential.
- Jangan menggunakan custom session token sebagai Supabase Realtime JWT.
- Ikuti pertukaran token melalui `app-realtime-auth/token` dan gunakan short-lived RS256 JWT untuk `supabase.realtime.setAuth(jwt)`.
- Jangan menyimpan password atau menulis token ke console/log.
- Jangan mengubah session lifecycle atau authorization backend.
- Jika kontrak aktual tidak sesuai, hentikan bagian yang terdampak dan laporkan blocker; jangan membuat workaround yang melemahkan validasi.

## 18.8 Frontend engineering standards

- Gunakan React, Vite, dan TypeScript sesuai konfigurasi project.
- Utamakan komponen kecil, reusable, dan memiliki tanggung jawab jelas.
- Pisahkan presentation, state, domain logic, dan backend services.
- Gunakan typed API responses dan runtime validation bila diperlukan.
- Hindari `any` kecuali ada alasan terdokumentasi.
- Hindari duplikasi state dan business logic.
- Sediakan loading, empty, error, success, offline, dan unauthorized states sesuai kebutuhan fitur.
- Semua tombol, link, form, dan kontrol interaktif harus memiliki aksi yang benar.
- Jangan menampilkan data dummy seolah-olah data produksi.
- Jangan menghapus fitur atau mengubah perilaku yang sudah ada tanpa persetujuan.
- Pertahankan mobile-first iOS-inspired design, batas lebar 500px, safe-area, dan ketentuan zoom pada prompt utama.

## 18.9 Testing and quality gate

Untuk setiap modul, pilih dan jalankan pengujian yang relevan:
- TypeScript type-check.
- Lint, jika tersedia.
- Unit/component tests, jika tersedia.
- Production build.
- Route and navigation checks.
- API contract and error handling checks.
- Responsive and interaction checks.
- Regression checks terhadap fitur yang sudah disetujui.

Jangan mengklaim test berhasil jika command tidak dijalankan atau hasilnya tidak tersedia. Laporkan command yang dijalankan, hasil aktual, test yang tidak dapat dijalankan, dan alasannya. Jangan menyembunyikan warning atau error.

Jika test gagal:
1. Tandai modul REVISION_REQUIRED atau BLOCKED.
2. Jelaskan error dan bukti.
3. Perbaiki hanya dalam scope yang disetujui.
4. Jalankan ulang test terkait.
5. Laporkan hasil revisi dan tunggu approval ulang.

## 18.10 File change and implementation report

Setiap Module Report wajib mencantumkan:
- Module name and status.
- Requirement yang diselesaikan.
- Daftar file baru.
- Daftar file yang diubah atau dihapus.
- Ringkasan perubahan per file.
- Endpoint/schema yang digunakan.
- Dependency baru atau yang diperbarui.
- Test command dan hasil aktual.
- Known issues, limitations, dan blocker.
- Scope deviation, jika ada.
- Rekomendasi langkah berikutnya.

Jangan menyatakan file, deployment, database, atau integrasi telah diperbarui jika tindakan tersebut belum benar-benar dilakukan dan diverifikasi.

## 18.11 Explicit approval boundaries

Persetujuan berikut terpisah dan tidak saling menggantikan:
- Readiness Report approval.
- Final Implementation Plan approval.
- Approval setiap modul.
- Backend/database change approval.
- Production deployment approval.

Tidak ada persetujuan implisit. Instruksi yang ambigu bukan izin untuk melanjutkan. Jangan melakukan deployment production, perubahan schema, perubahan protected Edge Function, atau perubahan konfigurasi backend tanpa persetujuan eksplisit yang sesuai.

## 18.12 Recovery and handoff

Jika AI Studio kehilangan konteks, mengalami error, atau sesi terputus:
1. Baca kembali master prompt dan konfigurasi project.
2. Periksa kondisi file terkini sebelum melanjutkan.
3. Cocokkan perubahan yang sudah ada dengan Module Report terakhir.
4. Jangan mengulang atau menimpa pekerjaan yang sudah selesai tanpa audit.
5. Lanjutkan hanya dari checkpoint terakhir yang telah disetujui.
6. Jika status atau approval tidak dapat dipastikan, berhenti dan minta klarifikasi.

## 18.13 Final AI Studio delivery

Setelah seluruh modul diselesaikan dan disetujui, sediakan:
- Final architecture and folder structure.
- Completed module and approval matrix.
- File change summary.
- Supabase integration summary.
- Authentication and Realtime verification summary.
- Test commands and actual results.
- Production build result.
- Known limitations and unresolved issues.
- Deployment instructions.

Production deployment tetap menunggu persetujuan deployment tersendiri.

**Instruksi penutup:** Ikuti master prompt ini sebagai kontrak kerja. Audit terlebih dahulu, rencanakan setelah approval, implementasikan satu modul per checkpoint, uji, laporkan, dan berhenti untuk persetujuan. Jangan mengambil keputusan yang mengubah scope atau backend secara sepihak.


---

# 19. GOOGLE AI STUDIO FULL-STACK RUNTIME, FIREBASE PROHIBITION & GITHUB REVIEW-FIRST (v1.6.0)

Bagian ini menambahkan kontrak lingkungan eksekusi Google AI Studio. Bagian 1–18 tetap berlaku; ketentuan perlindungan backend, Supervised Implementation, batas scope, dan approval pengguna tetap menjadi prioritas.

## 19.1 Runtime contract — Google AI Studio Build

Gunakan Google AI Studio Build sebagai lingkungan pembangunan aplikasi web full-stack dengan batas berikut:
- Frontend utama: React + TypeScript, mengikuti konfigurasi Vite yang sudah ditetapkan dalam project.
- Server-side runtime: Node.js hanya untuk kebutuhan server-side yang benar-benar terverifikasi dan disetujui.
- AI Studio dapat menyediakan preview, pengelolaan dependency, server-side secrets, serta alur import/export GitHub sesuai kemampuan yang tersedia pada dokumentasi dan UI aktual.
- Jangan mengasumsikan bahwa fitur, command, integrasi, atau kemampuan GitHub tertentu tersedia jika belum diverifikasi di lingkungan aktif.
- Jika runtime AI Studio menghasilkan struktur atau konfigurasi yang berbeda dari kontrak repository, laporkan perbedaannya sebelum mengubah project.

AI Studio adalah lingkungan implementasi, bukan alasan untuk mengganti framework, backend, atau arsitektur yang sudah disetujui.

## 19.2 Supabase remains the sole authoritative backend

Supabase tetap menjadi satu-satunya backend authoritative TRX App untuk database, autentikasi custom, Edge Functions, dan Realtime.

- Pertahankan Supabase project dan endpoint yang telah ditentukan.
- Frontend wajib menggunakan Supabase URL dan publishable key hardcoded sesuai requirement project.
- Jangan memindahkan URL atau publishable key tersebut ke environment variable tanpa persetujuan.
- Server-side secrets hanya boleh digunakan pada server-side runtime dan tidak boleh diekspos ke browser.
- Node.js runtime tidak boleh menduplikasi, mengganti, atau mengambil alih business logic yang sudah dimiliki Supabase Edge Functions.
- Jangan membuat database kedua, data store alternatif, atau mekanisme sinkronisasi ganda.
- Jika kebutuhan tidak dapat dipenuhi oleh kontrak Supabase yang tersedia, dokumentasikan sebagai blocker atau usulan perubahan terpisah.

Semua larangan dan protected components pada bagian 2, 10, 14, dan 18 tetap berlaku.

## 19.3 Absolute Firebase prohibition

Firebase dilarang untuk seluruh project TRX App. Jangan mengaktifkan, membuat, mengonfigurasi, mengimpor, atau menggunakan:
- Firebase project atau Firebase provisioning otomatis.
- Cloud Firestore atau Realtime Database.
- Firebase Authentication atau Google Sign-In berbasis Firebase.
- Firebase App Check.
- Firebase AI Logic.
- Firebase client SDK, Firebase Admin SDK, atau Firebase-specific packages.
- Firebase hosting, storage, analytics, messaging, atau layanan Firebase lainnya.

Jika AI Studio menawarkan atau otomatis menyarankan provisioning Firebase, tolak dan jangan lanjutkan provisioning. Jangan menerima konfigurasi Firebase sebagai default. Gunakan Supabase dan arsitektur yang sudah disetujui.

Jika suatu dependency atau generated file memasukkan Firebase secara tidak sengaja:
1. Hentikan implementasi yang terdampak.
2. Catat file, package, dan konfigurasi yang terlibat.
3. Usulkan penghapusan atau penggantian.
4. Tunggu persetujuan jika perubahan tersebut memperluas scope atau berdampak pada file lain.

## 19.4 Node.js server-side runtime boundaries

Node.js server-side runtime hanya boleh dipakai jika ada kebutuhan konkret yang tidak lebih tepat ditangani oleh frontend atau Supabase Edge Functions.

Sebelum menambahkan server route, API, package, atau secret:
1. Jelaskan use case dan alasan server-side.
2. Pastikan tidak menduplikasi Edge Function atau business logic Supabase.
3. Tetapkan request/response contract.
4. Identifikasi secret dan data yang diproses.
5. Tentukan test dan failure handling.
6. Masukkan perubahan ke Implementation Plan dan tunggu approval.

Jangan memindahkan custom authentication, order processing, product source of truth, livechat authorization, atau Realtime token exchange ke Node.js. Jangan membuat proxy server hanya karena runtime tersedia.

## 19.5 GitHub import and review-first workflow

GitHub adalah source control project. Gunakan workflow review-first:
1. Import atau baca repository yang ditentukan pengguna.
2. Audit seluruh file dan status branch sebelum implementasi.
3. Jangan menganggap import sebagai izin untuk mengubah repository.
4. Kerjakan perubahan pada branch kerja terpisah jika fitur GitHub tersedia.
5. Sebelum commit, push, export, atau sinkronisasi yang menulis ke GitHub, tampilkan ringkasan diff: file terdampak, perubahan per file, alasan, dan hasil test.
6. Tunggu persetujuan eksplisit pengguna untuk tindakan tulis GitHub.
7. Setelah disetujui, lakukan hanya perubahan yang disetujui.
8. Verifikasi commit, branch, file contents, dan daftar file yang berubah.
9. Gunakan Pull Request untuk review apabila alur tersebut tersedia; jangan mengklaim PR dibuat sebelum URL dan nomor PR terverifikasi.
10. Jangan merge PR atau mengubah branch utama tanpa persetujuan eksplisit terpisah.

Jangan menganggap tombol Push, Sync, Export to GitHub, atau Commit sebagai tindakan baca-saja. Semua adalah tindakan tulis dan harus mengikuti approval gate ini.

## 19.6 Repository audit and change isolation

Sebelum setiap modul:
- Periksa branch aktif dan perubahan lokal/remote yang belum terselesaikan.
- Baca file terkait dan dependensinya.
- Identifikasi generated files dan konfigurasi yang mungkin berubah otomatis.
- Catat baseline file list dan status repository.
- Tetapkan allowlist file yang boleh berubah untuk modul tersebut.

Setelah modul:
- Tampilkan file baru, berubah, dan terhapus.
- Pastikan tidak ada file di luar allowlist yang berubah.
- Jangan menghapus atau memformat ulang file yang tidak terkait.
- Jika tool melakukan perubahan tambahan otomatis, hentikan dan laporkan sebelum melanjutkan.
- Jangan mengubah App.json atau master-prompt.md kecuali memang termasuk scope yang telah disetujui.

## 19.7 Configuration consistency

master-prompt.md dan App.json adalah dua artefak konfigurasi yang saling melengkapi:
- master-prompt.md menetapkan aturan, arsitektur, batasan, dan workflow implementasi.
- App.json menetapkan konfigurasi aplikasi, layout, komponen, routes, dan metadata project.
- Keduanya harus memiliki versi yang sama saat perubahan versi dilakukan bersama.
- Jangan menganggap App.json sebagai manifest native Google AI Studio; perlakukan sebagai kontrak konfigurasi project TRX App.
- Validasi App.json sebagai JSON yang valid setelah setiap perubahan.
- Jangan mengubah routes, layout, komponen, atau requirement yang sudah ada hanya untuk menyamakan versi.

## 19.8 Validation and evidence requirements

Untuk setiap hasil audit atau implementasi, pisahkan:
- VERIFIED: dibuktikan oleh file, output command, test, atau hasil integrasi aktual.
- NOT VERIFIED: belum dapat diperiksa atau bukti tidak tersedia.
- RECOMMENDATION: usulan perbaikan yang belum disetujui.
- BLOCKED: tidak dapat dilanjutkan tanpa keputusan atau dependency.

Jangan menyatakan project dapat di-build, dijalankan, atau dideploy jika source code, package manifest, dependency, dan command terkait belum tersedia dan diuji. Preview yang tampil bukan bukti bahwa seluruh acceptance criteria terpenuhi.

## 19.9 Deployment remains a separate approval

Kemampuan deploy dari AI Studio atau Cloud Run tidak memberikan izin deployment otomatis.
- Jangan deploy ke production.
- Jangan membuat atau mengubah layanan Cloud Run.
- Jangan mengubah domain, secrets production, atau konfigurasi deployment.
- Siapkan instruksi deployment hanya setelah QA dan approval yang relevan.
- Minta persetujuan deployment production secara terpisah.

**Aturan penutup v1.6.0:** Gunakan AI Studio full-stack tanpa Firebase; pertahankan Supabase sebagai backend tunggal; gunakan Node.js hanya untuk kebutuhan server-side yang disetujui; dan jalankan GitHub dengan review-first. Supervised Implementation serta seluruh approval checkpoint tetap wajib.
