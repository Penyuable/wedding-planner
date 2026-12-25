
# PRODUCT REQUIREMENTS DOCUMENT
## Wedding Rundown & Event Planner

**Version:** 1.1  
**Status:** Ready for Product Design & Development  
**Platform:** Web, Android APK, iOS (Future)  
**Business Model:** Freemium / Subscription SaaS  
**Target Market:** Indonesia  
**Development Model:** Solo Developer + AI Coding Assistant

---

# 1. Product Vision

## 1.1. Product Description

Wedding Rundown & Event Planner adalah platform manajemen acara yang membantu Wedding Organizer, Event Organizer, calon pengantin, dan panitia mengelola seluruh persiapan hingga pelaksanaan acara dalam satu sistem.

Platform ini menggabungkan:
- Event management.
- Automated rundown scheduling.
- Task management.
- Preparation checklist.
- Budget management.
- Vendor management.
- Guest management.
- Team collaboration.
- Live event monitoring.
- Document management.

Pengguna tidak perlu menyusun seluruh jadwal secara manual. Sistem dapat membantu membuat rundown berdasarkan informasi acara, durasi kegiatan, urutan prosesi, ketersediaan waktu, dan kebutuhan setiap bagian.

## 1.2. Product Philosophy

**Plan less. Organize better. Deliver flawlessly.**

Filosofi produk:

1. Simple: fitur mudah ditemukan dan digunakan.
2. Structured: seluruh informasi tersusun secara sistematis.
3. Intelligent: otomatisasi membantu pekerjaan berulang.
4. Collaborative: seluruh anggota bekerja dengan informasi yang sama.
5. Reliable: perubahan jadwal dan tugas dapat dilacak.
6. Professional: tampilan dan dokumen layak digunakan dalam lingkungan bisnis.

## 1.3. Product Positioning

Bukan sekadar aplikasi pembuat rundown, tetapi platform operasional acara yang menghubungkan perencanaan, koordinasi, dan pelaksanaan.

## 1.4. Target Pengguna

| Segmen | Kebutuhan |
|---|---|
| Wedding Organizer | Mengelola banyak pernikahan |
| Event Organizer | Mengelola jadwal dan operasional acara |
| Event Planner | Mengatur seluruh persiapan |
| Calon pengantin | Mengelola persiapan pernikahan |
| Panitia | Mengetahui tugas dan tanggung jawab |
| Vendor | Mendapatkan informasi pekerjaan dan jadwal |

---

# 2. Platform & Technology Architecture

## 2.1. Platform

| Platform | Technology | Priority |
|---|---|---|
| Web | Next.js | P0 |
| Android | Flutter | P0 |
| Backend | NestJS | P0 |
| Database | PostgreSQL / Supabase | P0 |
| Authentication | Supabase Auth | P0 |
| Storage | Supabase Storage | P1 |
| Realtime | Supabase Realtime | P1 |
| Push Notification | Firebase Cloud Messaging | P1 |
| iOS | Flutter | P2 |

## 2.2. System Architecture

```text
                  USERS
                    |
          +---------+---------+
          |                   |
      NEXT.JS WEB         FLUTTER APP
          |                   |
          +---------+---------+
                    |
                NESTJS API
                    |
       +------------+------------+
       |            |            |
   PostgreSQL    Storage     Scheduling
   Supabase      Service       Engine
       |            |            |
       +------------+------------+
                    |
             Notification
                 Service
```

## 2.3. Repository Structure

```text
event-planner/
├── apps/
│   ├── web/
│   ├── mobile/
│   └── api/
├── packages/
│   └── api-contracts/
├── supabase/
│   ├── migrations/
│   └── seed/
├── docs/
│   ├── PRD.md
│   ├── API.md
│   ├── ERD.md
│   └── SCHEDULING-ENGINE.md
└── README.md
```

Backend menggunakan modular monolith. Seluruh platform menggunakan API yang sama agar aturan bisnis dan data tetap konsisten.

---

# 3. User Roles & Permissions

| Role | Permissions |
|---|---|
| Platform Admin | Mengelola platform |
| Organization Owner | Mengelola organisasi dan seluruh event |
| Event Manager | Mengelola event |
| Coordinator | Mengelola bagian tertentu |
| Staff | Melihat dan menjalankan tugas |
| Client | Memantau informasi yang dibagikan |
| Vendor | Mengakses jadwal dan tugas yang diberikan |

Akses ditentukan berdasarkan kombinasi role, organisasi, event membership, dan permission khusus.

Data keuangan, dokumen, kontak, dan informasi pribadi harus memiliki permission tersendiri.

---

# 4. Core Features

## 4.1. Authentication & Organization

**Priority: P0**

- Register dan login.
- Email verification.
- Password recovery.
- User profile.
- Organization creation.
- Invitation anggota.
- Multiple organization membership.
- Role management.
- Protected routes.

## 4.2. Dashboard

**Priority: P0**

Dashboard menampilkan informasi yang relevan dengan aktivitas pengguna.

### Dashboard Components

- Total Events.
- Upcoming Events.
- Active Events.
- Completed Events.
- Pending Tasks.
- Overdue Tasks.
- Upcoming Deadlines.
- Budget Overview.
- Recent Activities.

### Dashboard Layout

```text
Dashboard
─────────────────────────────────
Overview

[Total Events] [Upcoming] [Active]

Upcoming Events
─────────────────────────────────
Wedding - Alexander & Amanda
12 February 2027
Planning

My Tasks
─────────────────────────────────
Finalize decoration concept
Confirm catering vendor

Recent Activities
─────────────────────────────────
Rundown updated by Event Manager
```

Dashboard harus menggunakan informasi yang benar-benar berguna. Hindari card berlebihan dan visualisasi yang tidak memiliki fungsi operasional.

## 4.3. Event Management

**Priority: P0**

### Event Information

- Event name.
- Event category.
- Event date.
- Start and end time.
- Timezone.
- Venue.
- Address.
- Client information.
- Event description.
- Cover image.
- Event status.

### Event Categories

- Wedding.
- Engagement.
- Birthday.
- Corporate Event.
- Concert.
- Gathering.
- Seminar.
- Exhibition.
- Other.

### Event Status

- Draft.
- Planning.
- Ready.
- Ongoing.
- Completed.
- Cancelled.
- Archived.

### Features

- Create event.
- Edit event.
- Duplicate event.
- Archive event.
- Search and filter.
- Event detail.
- Event sessions.
- Event timeline.
- Event activity history.

## 4.4. Rundown Builder

**Priority: P0 — Core Feature**

Rundown Builder merupakan pusat pengelolaan jadwal acara.

### Rundown Data

| Field | Description |
|---|---|
| Activity | Nama kegiatan |
| Start time | Waktu mulai |
| End time | Waktu selesai |
| Duration | Durasi kegiatan |
| PIC | Penanggung jawab |
| Location | Lokasi |
| Division | Bagian terkait |
| Dependencies | Kegiatan yang harus selesai sebelumnya |
| Status | Status kegiatan |
| Notes | Catatan |
| Sort order | Urutan kegiatan |

### Features

- Add activity.
- Edit activity.
- Delete activity.
- Duplicate activity.
- Drag-and-drop reorder.
- Auto duration calculation.
- Conflict detection.
- Schedule gap detection.
- Session grouping.
- PIC assignment.
- Activity dependencies.
- Rundown templates.
- PDF export.
- Print layout.
- Version history.
- Realtime synchronization.

---

# 5. Smart Schedule Automation

**Priority: P0 — Core Differentiator**

Ini merupakan salah satu fitur utama produk.

Pengguna dapat menyusun jadwal secara otomatis tanpa harus memasukkan setiap waktu kegiatan satu per satu.

## 5.1. Feature Overview

Smart Schedule Automation adalah scheduling engine yang menyusun rundown berdasarkan:

- Jenis acara.
- Tanggal acara.
- Waktu mulai.
- Waktu selesai.
- Durasi kegiatan.
- Urutan prosesi.
- Kegiatan wajib.
- Kegiatan opsional.
- Waktu persiapan.
- Waktu perpindahan lokasi.
- Ketersediaan vendor.
- Ketersediaan PIC.
- Ketergantungan antarkegiatan.
- Buffer time.

Sistem menghasilkan jadwal awal yang dapat diperiksa, diedit, dan disetujui pengguna.

## 5.2. Automation Workflow

```text
CREATE EVENT
     |
     v
SELECT EVENT TYPE
     |
     v
INPUT EVENT TIME
     |
     v
SELECT EVENT TEMPLATE
     |
     v
CONFIGURE ACTIVITIES
     |
     v
SET DURATION & DEPENDENCIES
     |
     v
RUN SCHEDULING ENGINE
     |
     v
VALIDATE SCHEDULE
     |
     v
GENERATE RUNDOWN
     |
     v
USER REVIEW
     |
     v
SAVE & PUBLISH
```

## 5.3. Automation Input

Saat pengguna memilih fitur Generate Rundown, sistem menampilkan konfigurasi berikut.

### A. Event Configuration

- Event type.
- Event date.
- Event start time.
- Event end time.
- Venue.
- Number of sessions.

### B. Activity Configuration

Pengguna dapat memilih template kegiatan atau membuat kegiatan sendiri.

Contoh Wedding:

| Activity | Duration | Required |
|---|---:|---|
| Persiapan venue | 60 menit | Yes |
| Makeup preparation | 120 menit | Yes |
| Family preparation | 30 menit | Yes |
| Guest registration | 30 menit | Yes |
| Opening | 10 menit | Yes |
| Wedding ceremony | 60 menit | Yes |
| Photo session | 30 menit | Optional |
| Reception | 120 menit | Yes |
| Closing | 15 menit | Yes |

Durasi di atas merupakan contoh template dan dapat diubah pengguna.

### C. Scheduling Preferences

- Buffer antaraktivitas.
- Waktu persiapan sebelum acara.
- Prioritas kegiatan.
- Preferensi urutan kegiatan.
- Waktu istirahat.
- Batas waktu selesai.
- Fixed-time activities.
- Location transition time.

## 5.4. Scheduling Engine

Sistem menggunakan rule-based scheduling engine sebagai fondasi, bukan AI generatif.

### Scheduling Rules

**Rule 1 — Fixed Time**

Kegiatan yang memiliki waktu tetap tidak boleh digeser secara otomatis.

Contoh:

- Akad nikah pukul 09.00.
- Pemberkatan pukul 10.00.
- Opening ceremony pukul 19.00.

**Rule 2 — Sequential Dependency**

Kegiatan yang bergantung pada kegiatan sebelumnya harus mengikuti urutan tersebut.

Contoh:

```text
Guest Registration
       |
       v
Guest Seating
       |
       v
Opening Ceremony
       |
       v
Main Ceremony
```

**Rule 3 — Duration**

Setiap kegiatan memiliki estimasi durasi.

```text
End Time = Start Time + Duration
```

**Rule 4 — Buffer Time**

Sistem memberikan jeda waktu untuk perpindahan atau persiapan.

Contoh:

- Aktivitas selesai 09.00.
- Buffer 10 menit.
- Aktivitas berikutnya dimulai 09.10.

**Rule 5 — Resource Conflict**

Sistem memeriksa apakah PIC, vendor, atau resource yang sama digunakan dalam dua kegiatan pada waktu bersamaan.

Konflik ditampilkan sebagai peringatan dan harus diselesaikan atau diberikan pengecualian oleh pengguna yang berwenang.

**Rule 6 — Event Boundary**

Seluruh kegiatan harus berada dalam rentang waktu acara, kecuali kegiatan persiapan atau pembongkaran yang secara eksplisit diizinkan berada di luar rentang tersebut.

**Rule 7 — Priority**

Jika jadwal tidak cukup, sistem tidak boleh diam-diam menghapus kegiatan wajib.

Sistem harus menunjukkan aktivitas yang tidak dapat ditempatkan dan alasannya.

## 5.5. Automatic Scheduling Logic

Contoh algoritma:

```text
INPUT:
- Event start
- Event end
- Activity list
- Activity duration
- Activity dependencies
- Fixed-time activities
- Buffer duration
- Resource availability

PROCESS:

1. Validate event configuration.
2. Validate activity duration.
3. Build dependency graph.
4. Identify fixed-time activities.
5. Sort activities by dependency and priority.
6. Reserve fixed-time slots.
7. Schedule remaining activities.
8. Apply buffer rules.
9. Check resource conflicts.
10. Check schedule boundaries.
11. Detect unscheduled activities.
12. Generate schedule result.

OUTPUT:
- Generated rundown
- Scheduling warnings
- Resource conflicts
- Unscheduled activities
- Schedule summary
```

Untuk versi pertama, algoritma dapat menggunakan topological sorting dan interval scheduling dengan validasi constraint. Jika constraint tidak terpenuhi, sistem memberikan hasil parsial beserta alasan, bukan memaksakan jadwal yang tidak valid.

## 5.6. Automation Result

Setelah proses selesai, pengguna mendapatkan:

- Rundown yang telah tersusun.
- Total durasi.
- Waktu mulai dan selesai.
- Kegiatan yang berhasil dijadwalkan.
- Kegiatan yang belum terjadwal.
- Konflik jadwal.
- Buffer time.
- Resource conflicts.
- Scheduling warnings.

### Example Result

```text
SCHEDULE GENERATED

Total Activities       12
Scheduled Activities   12
Unscheduled             0
Schedule Conflicts      0
Total Duration          6h 30m

Status: Ready for Review
```

## 5.7. Automatic Rescheduling

**Priority: P1**

Jika pengguna mengubah durasi atau waktu sebuah kegiatan, sistem dapat menawarkan penyesuaian kegiatan berikutnya.

Contoh:

Kegiatan A awalnya selesai pukul 09.00. Pengguna mengubah durasinya sehingga selesai pukul 09.20.

Sistem memeriksa:

- Apakah kegiatan berikutnya memiliki fixed time?
- Apakah ada dependency?
- Apakah PIC tersedia?
- Apakah venue tersedia?
- Apakah jadwal masih berada dalam batas acara?

Kemudian sistem memberikan dua opsi:

1. Terapkan perubahan pada kegiatan yang terdampak.
2. Pertahankan jadwal lain dan tampilkan konflik.

Tidak ada perubahan jadwal yang dipublikasikan tanpa persetujuan pengguna.

## 5.8. Scheduling Templates

Sistem menyediakan template berdasarkan jenis acara.

### Wedding Templates

- Traditional Wedding.
- Modern Wedding.
- Intimate Wedding.
- Garden Wedding.
- Hotel Ballroom Wedding.
- Church Wedding.
- Akad and Reception.
- Engagement Ceremony.

### Other Event Templates

- Corporate Gathering.
- Seminar.
- Conference.
- Birthday.
- Concert.
- Product Launch.
- Exhibition.

Template harus dapat diedit, disimpan, diduplikasi, dan digunakan kembali.

## 5.9. Acceptance Criteria

- Pengguna dapat membuat rundown tanpa mengisi jam setiap kegiatan secara manual.
- Sistem dapat menghitung waktu mulai dan selesai secara otomatis.
- Sistem menghormati fixed-time activities.
- Sistem memeriksa dependencies.
- Sistem mendeteksi konflik.
- Sistem tidak menghapus kegiatan wajib.
- Pengguna dapat mengubah hasil otomatis.
- Pengguna dapat melakukan generate ulang.
- Hasil generate tidak langsung dipublikasikan.
- Perubahan dapat ditinjau sebelum disimpan.

---

# 6. Live Event Mode

**Priority: P1**

Mode khusus operasional pada hari acara.

### Features

- Current activity.
- Next activity.
- Countdown.
- Actual start time.
- Actual end time.
- Delay indicator.
- Mark as completed.
- Skip activity.
- Add operational notes.
- Update status.
- Realtime synchronization.

### Operational View

```text
EVENT IN PROGRESS

CURRENT ACTIVITY

Wedding Ceremony
09:00 – 10:00

Status: In Progress

NEXT ACTIVITY

Photo Session
10:00 – 10:30

[Mark as Completed]
[Report Delay]
```

Jadwal rencana dan realisasi harus disimpan terpisah agar laporan keterlambatan tetap akurat.

---

# 7. Task Management & Preparation

**Priority: P0**

### Task Management

- Create task.
- Assign task.
- Due date.
- Priority.
- Status.
- Description.
- Checklist.
- Comments (P1).
- Attachments (P1).
- Overdue tracking.

### Task Status

- To Do.
- In Progress.
- In Review.
- Completed.
- Cancelled.

### Preparation Checklist

Template berdasarkan periode persiapan:

- 12–6 bulan sebelum acara.
- 6–3 bulan sebelum acara.
- 3–1 bulan sebelum acara.
- 1 minggu sebelum acara.
- 1 hari sebelum acara.
- Hari pelaksanaan.

Pengguna dapat mengubah checklist dan menambahkan tugas khusus.

---

# 8. Budget & Expense Management

**Priority: P0**

### Features

- Total budget.
- Estimated expenses.
- Actual expenses.
- Remaining budget.
- Payment status.
- Partial payment.
- Payment deadlines.
- Vendor expenses.
- Expense categories.
- Financial summary.

### Formula

```text
Remaining Budget =
Total Budget - Actual Expenses

Budget Utilization =
Actual Expenses / Total Budget × 100%
```

### Categories

- Venue.
- Catering.
- Decoration.
- Makeup.
- Photography.
- Videography.
- Entertainment.
- Attire.
- Transportation.
- Accommodation.
- Other.

---

# 9. Vendor & Guest Management

**Priority: P1**

### Vendor Management

- Vendor directory.
- Vendor category.
- Contact details.
- Service details.
- Contract information.
- Event assignment.
- Payment status.
- Schedule.
- Vendor notes.

### Guest Management

- Guest list.
- Guest categories.
- RSVP.
- Invitation status.
- Table assignment.
- Guest count.
- CSV import.
- PDF export.
- QR check-in.

---

# 10. Team Collaboration

**Priority: P0**

- Organization members.
- Event members.
- Invitation system.
- Role assignment.
- Task assignment.
- Activity log.
- Event announcements.
- Event notes.

### Activity Log

Setiap perubahan penting menyimpan:

- Actor.
- Action.
- Entity.
- Previous value.
- New value.
- Timestamp.

---

# 11. Calendar & Document Management

**Priority: P1**

### Calendar

- Monthly view.
- Weekly view.
- Daily view.
- Event schedules.
- Task deadlines.
- Payment deadlines.
- Vendor schedules.

### Documents

- PDF.
- DOCX.
- XLSX.
- JPG.
- PNG.

Fitur:

- Upload.
- Preview.
- Download.
- Categorization.
- Permission control.
- Delete.

---

# 12. Notification System

**Priority: P1**

### Notification Events

- New event invitation.
- Task assignment.
- Task deadline.
- Rundown updated.
- Schedule changed.
- Activity delayed.
- Payment deadline.
- Vendor confirmation.

### Channels

- In-app.
- Android push.
- Email.
- WhatsApp (P2).
- iOS push (P2).

Notifikasi harus dapat dikonfigurasi berdasarkan role dan preferensi pengguna.

---

# 13. Product UI/UX Design System

**Priority: P0**

## 13.1. Design Direction

Aplikasi harus memiliki tampilan:

- Minimalist.
- Modern.
- Elegant.
- Professional.
- Clean.
- Functional.
- Consistent.

Referensi pendekatan desain adalah modern productivity SaaS, bukan desain undangan pernikahan yang penuh ornamen.

## 13.2. Visual Principles

1. Hindari penggunaan emoji sebagai elemen navigasi.
2. Gunakan ikon Lucide secara konsisten.
3. Hindari dekorasi yang tidak memberikan fungsi.
4. Hindari terlalu banyak card.
5. Gunakan whitespace secara proporsional.
6. Gunakan tipografi dengan hierarki yang jelas.
7. Gunakan warna sebagai penanda status, bukan dekorasi.
8. Hindari gradient berlebihan.
9. Hindari animasi yang mengganggu pekerjaan.
10. Semua komponen harus memiliki tujuan yang jelas.

## 13.3. Color Palette

| Token | Hex |
|---|---|
| Primary | `#A77B63` |
| Primary Hover | `#8F6652` |
| Background | `#FAF9F7` |
| Surface | `#FFFFFF` |
| Border | `#EAE7E3` |
| Text Primary | `#292724` |
| Text Secondary | `#77736E` |
| Success | `#27845B` |
| Warning | `#B7791F` |
| Danger | `#C24141` |
| Information | `#3B72A5` |

Warna status digunakan secara konsisten dan tetap harus memiliki label teks agar tidak bergantung pada warna saja.

## 13.4. Typography

- Inter: seluruh interface.
- Playfair Display: opsional untuk halaman publik dan editorial.
- Hindari penggunaan terlalu banyak jenis font.
- Gunakan ukuran font yang konsisten.

## 13.5. Iconography

Library: Lucide Icons.

Ketentuan:

- Gunakan stroke konsisten.
- Tidak menggunakan emoji untuk menggantikan ikon.
- Ikon harus mudah dipahami.
- Setiap ikon dengan fungsi yang tidak jelas harus memiliki tooltip atau label.
- Jangan menampilkan ikon dekoratif tanpa kebutuhan.

## 13.6. Web Layout

```text
┌───────────────────────────────────────────┐
│ Header / Search / Profile                 │
├──────────────┬────────────────────────────┤
│              │                            │
│ Dashboard    │ Page Title                 │
│ Events       │ Description                │
│ Rundown      │                            │
│ Tasks        │ Main Content                │
│ Budget       │                            │
│ Vendors      │                            │
│ Calendar     │                            │
│ Documents    │                            │
│ Settings     │                            │
│              │                            │
└──────────────┴────────────────────────────┘
```

Sidebar dapat diciutkan dan memiliki ukuran yang proporsional.

## 13.7. Mobile Layout

Bottom navigation:

- Home.
- Events.
- Tasks.
- Notifications.
- Profile.

Rundown menggunakan tampilan timeline vertikal yang mudah dibaca.

Action utama harus mudah dijangkau dengan satu tangan.

## 13.8. Responsive Requirements

- Desktop: full dashboard.
- Tablet: collapsible navigation.
- Mobile: compact navigation.
- Android: touch-friendly controls.
- Web mobile: fungsi utama tetap tersedia.

## 13.9. UI States

Setiap halaman wajib memiliki:

- Loading state.
- Empty state.
- Error state.
- Success feedback.
- Disabled state.
- Permission denied state.
- Offline state (jika relevan).

---

# 14. Product Copywriting & Content Guidelines

**Priority: P0**

Copywriting harus menjadi bagian dari desain produk, bukan sekadar teks tambahan.

## 14.1. Brand Voice

Karakter komunikasi:

- Profesional.
- Tenang.
- Jelas.
- Ringkas.
- Informatif.
- Tidak terlalu formal.
- Tidak berlebihan.
- Tidak menggunakan bahasa promosi berlebihan di dalam dashboard.

Bahasa utama adalah Bahasa Indonesia. Istilah teknis yang umum seperti Dashboard, Event, Rundown, Vendor, dan Task dapat dipertahankan jika lebih mudah dipahami pengguna.

## 14.2. Copywriting Principles

Hindari:

- Kalimat panjang.
- Bahasa terlalu teknis.
- Emoji berlebihan.
- Penggunaan tanda seru berulang.
- Kalimat yang tidak memberikan informasi.
- Label tombol yang ambigu.
- Empty state yang hanya mengatakan "Tidak ada data".

Gunakan:

- Kata kerja yang jelas.
- Kalimat aktif.
- Instruksi yang spesifik.
- Konteks yang membantu pengguna.
- Feedback yang menjelaskan hasil tindakan.

## 14.3. Brand Copywriting

### Primary Headline

**Setiap Acara, Terencana dengan Lebih Baik.**

### Supporting Headline

Kelola rundown, tim, anggaran, dan seluruh persiapan acara dalam satu platform. Lebih terstruktur sejak perencanaan hingga hari pelaksanaan.

### CTA

- Mulai Gratis.
- Buat Acara.
- Lihat Cara Kerja.
- Coba Template Rundown.

### Alternative Headlines

1. Semua Persiapan Acara, dalam Satu Tempat.
2. Rencanakan dengan Terstruktur. Jalankan dengan Percaya Diri.
3. Dari Persiapan hingga Pelaksanaan, Semua Terkelola.
4. Lebih Sedikit Koordinasi Manual. Lebih Banyak Kendali.

## 14.4. Landing Page Copywriting

### Hero Section

**Rencanakan Acara dengan Lebih Terstruktur.**

Satu platform untuk mengatur rundown, mengelola tim, memantau anggaran, dan memastikan setiap detail acara berjalan sesuai rencana.

CTA:
- Mulai Gratis
- Pelajari Fitur

### Feature Section

**Seluruh Kebutuhan Acara dalam Satu Sistem.**

**Rundown yang Lebih Terorganisir**

Susun setiap kegiatan berdasarkan waktu, durasi, dan penanggung jawab. Perbarui jadwal tanpa kehilangan informasi penting.

**Penjadwalan Otomatis**

Biarkan sistem membantu menyusun rundown berdasarkan kebutuhan acara, urutan kegiatan, dan ketersediaan waktu.

**Koordinasi Tim yang Lebih Jelas**

Bagikan tanggung jawab, tetapkan deadline, dan pantau progres setiap pekerjaan.

**Anggaran yang Terkendali**

Catat estimasi dan pengeluaran aktual agar setiap biaya dapat dipantau dengan lebih mudah.

**Siap Digunakan di Hari Acara**

Pantau kegiatan yang sedang berlangsung, lihat jadwal berikutnya, dan catat perubahan secara langsung.

### Closing Section

**Persiapan yang Baik Membuat Perbedaan.**

Mulai kelola acara dengan lebih terstruktur. Bangun rencana, koordinasikan tim, dan pantau setiap tahap dalam satu platform.

CTA: Buat Acara Pertama

## 14.5. Dashboard Copywriting

| Element | Copy |
|---|---|
| Page title | Dashboard |
| Description | Pantau seluruh aktivitas dan persiapan acara Anda. |
| Total Events | Total Acara |
| Upcoming Events | Acara Mendatang |
| Active Events | Acara Berlangsung |
| Pending Tasks | Tugas Tertunda |
| Recent Activity | Aktivitas Terbaru |
| My Tasks | Tugas Saya |
| View All | Lihat Semua |
| Create Event | Buat Acara |

## 14.6. Empty State Copywriting

| Situation | Copy |
|---|---|
| No events | Belum ada acara. Buat acara pertama untuk mulai mengelola persiapannya. |
| No rundown | Rundown belum dibuat. Susun jadwal secara manual atau gunakan penjadwalan otomatis. |
| No tasks | Belum ada tugas. Tambahkan pekerjaan dan tentukan penanggung jawabnya. |
| No vendors | Belum ada vendor. Tambahkan vendor yang terlibat dalam acara ini. |
| No documents | Belum ada dokumen. Simpan file penting agar mudah ditemukan oleh tim. |
| No notifications | Tidak ada pemberitahuan baru. |
| No guests | Daftar tamu belum tersedia. Tambahkan tamu atau impor dari file. |

## 14.7. Button Copywriting

Gunakan label spesifik:

| Avoid | Use |
|---|---|
| Submit | Simpan Perubahan |
| OK | Mengerti |
| Go | Lihat Acara |
| Add | Tambah Kegiatan |
| Generate | Susun Rundown |
| Update | Perbarui Jadwal |
| Done | Tandai Selesai |
| Cancel | Batalkan |

## 14.8. Automation Copywriting

### Automation Introduction

**Susun Rundown Secara Otomatis**

Masukkan waktu acara, pilih kegiatan, dan tentukan durasinya. Sistem akan membantu menyusun urutan jadwal berdasarkan aturan yang Anda tetapkan.

CTA: Mulai Menyusun

### Configuration

**Atur Kebutuhan Acara**

Tentukan kegiatan yang perlu dimasukkan, durasi, waktu tetap, dan jeda antaraktivitas.

### Processing

**Sedang Menyusun Jadwal**

Sistem sedang memeriksa urutan kegiatan, durasi, dan ketersediaan waktu.

### Success

**Rundown Berhasil Disusun**

Jadwal awal telah dibuat. Periksa kembali waktu dan penanggung jawab sebelum menyimpan.

### Partial Success

**Sebagian Kegiatan Belum Terjadwal**

Rentang waktu yang tersedia belum cukup untuk seluruh kegiatan. Tinjau aktivitas yang belum mendapatkan jadwal.

### Conflict

**Ditemukan Jadwal yang Bertabrakan**

Beberapa kegiatan menggunakan waktu atau penanggung jawab yang sama. Sesuaikan jadwal sebelum dipublikasikan.

### Rescheduling

**Sesuaikan Jadwal Berikutnya**

Perubahan ini memengaruhi kegiatan lain. Tinjau penyesuaian yang disarankan sebelum menerapkannya.

---

# 15. Database Design

## 15.1. Core Tables

```text
profiles
organizations
organization_members
events
event_members
event_sessions
rundowns
rundown_templates
rundown_template_activities
schedule_constraints
schedule_generations
schedule_generation_items
tasks
task_checklists
checklist_templates
budgets
expenses
vendors
event_vendors
payments
guests
documents
notifications
activity_logs
subscriptions
```

## 15.2. Scheduling Data Model

### schedule_constraints

```text
id
event_id
activity_id
constraint_type
constraint_value
priority
created_at
updated_at
```

Constraint types:

- FIXED_START.
- FIXED_END.
- MUST_FOLLOW.
- MUST_PRECEDE.
- RESOURCE_AVAILABILITY.
- LOCATION.
- BUFFER.
- EVENT_BOUNDARY.

### schedule_generations

```text
id
event_id
generated_by
algorithm_version
configuration
generation_status
conflict_count
unscheduled_count
created_at
```

### schedule_generation_items

```text
id
generation_id
activity_id
proposed_start
proposed_end
proposed_order
scheduling_status
warning_details
```

### Database Rules

- UUID primary keys.
- Foreign key constraints.
- Numeric untuk nominal keuangan.
- Timestamps menggunakan timestamptz.
- Index untuk event_id, organization_id, status, dan waktu.
- Soft delete untuk data utama.
- Audit trail untuk perubahan penting.
- RLS dan authorization backend.
- Semua perubahan melalui migration.

---

# 16. API Requirements

Base URL:

```text
/api/v1
```

### Authentication

```text
POST /auth/register
POST /auth/login
POST /auth/logout
GET  /auth/me
```

### Events

```text
GET    /events
POST   /events
GET    /events/:id
PATCH  /events/:id
DELETE /events/:id
POST   /events/:id/duplicate
```

### Rundown

```text
GET    /events/:id/rundowns
POST   /events/:id/rundowns
PATCH  /rundowns/:id
DELETE /rundowns/:id
PATCH  /events/:id/rundowns/reorder
POST   /events/:id/rundowns/export
```

### Scheduling Automation

```text
POST /events/:id/schedule/generate
GET  /events/:id/schedule/generations
GET  /schedule/generations/:id
POST /schedule/generations/:id/validate
POST /schedule/generations/:id/apply
POST /events/:id/schedule/reschedule
```

### Tasks

```text
GET    /events/:id/tasks
POST   /events/:id/tasks
PATCH  /tasks/:id
DELETE /tasks/:id
```

### Budget

```text
GET  /events/:id/budgets
POST /events/:id/budgets
GET  /events/:id/expenses
POST /events/:id/expenses
GET  /events/:id/budget-summary
```

### Additional

```text
GET /dashboard/overview
GET /calendar
GET /notifications
GET /events/:id/activity-logs
```

### API Requirements

- Validation menggunakan DTO.
- Pagination.
- Filtering.
- Sorting.
- Standard error response.
- Authorization.
- Rate limiting.
- API documentation dengan Swagger.
- Idempotency untuk operasi yang berisiko terduplikasi.
- Scheduling generation harus dapat dilacak dan diulang dengan konfigurasi yang sama.

---

# 17. Non-Functional Requirements

## Performance

- Target API p95 di bawah 500 ms untuk endpoint CRUD sederhana pada beban awal.
- Pagination default 20 data.
- Debounced search.
- Lazy loading.
- Image optimization.
- Query indexing.
- Background processing untuk pekerjaan berat.

## Security

- Authentication.
- Role-based access control.
- Organization isolation.
- Input validation.
- Rate limiting.
- HTTPS.
- Secure token handling.
- File validation.
- Private storage.
- Audit logging.
- Database backup.
- Data privacy.

## Reliability

- Error handling.
- Loading and empty states.
- Retry policy.
- Request timeout.
- Database backup.
- Monitoring.
- Integration testing.
- Recovery procedure.

---

# 18. Monetization

Harga merupakan hipotesis awal untuk validasi pasar.

| Feature | Free | Pro | Business |
|---|---|---|---|
| Harga | Gratis | Rp49.000/bln | Rp149.000/bln |
| Active events | 1 | 10 | 30 |
| Members/event | 3 | 10 | 30 |
| Rundown | Ya | Ya | Ya |
| Auto scheduling | Terbatas | Ya | Ya |
| Templates | Basic | Premium | Premium |
| Task management | Ya | Ya | Ya |
| Budget | Basic | Ya | Ya |
| Vendor | Tidak | Ya | Ya |
| Guest management | Tidak | Ya | Ya |
| PDF export | Ya | Ya | Ya |
| Custom branding | Tidak | Tidak | Ya |
| Advanced reports | Tidak | Tidak | Ya |

### Additional Revenue

- Lifetime event package.
- Premium rundown templates.
- Custom branding.
- White-label.
- Vendor marketplace.
- Enterprise licensing.

---

# 19. Development Roadmap

Asumsi: satu developer, 2–3 jam per hari, dibantu Codex.

| Phase | Scope | Estimasi |
|---|---|---|
| 0 | Product validation & design | 1 minggu |
| 1 | Architecture & authentication | 1–2 minggu |
| 2 | Event management | 1 minggu |
| 3 | Rundown builder | 1–2 minggu |
| 4 | Scheduling engine | 1–2 minggu |
| 5 | Task & budget | 1–2 minggu |
| 6 | PDF & collaboration | 1 minggu |
| 7 | Flutter Android | 2–3 minggu |
| 8 | Testing & beta | 2 minggu |

Estimasi keseluruhan: sekitar 10–14 minggu, dengan kemungkinan penyesuaian berdasarkan hasil pengujian.

---

# 20. MVP Scope

## Included — P0

- Authentication.
- Organization.
- Dashboard.
- Event management.
- Event sessions.
- Rundown builder.
- Smart schedule generation.
- Schedule validation.
- Basic rescheduling.
- Task management.
- Preparation checklist.
- Basic budget management.
- Team invitation.
- Basic permissions.
- PDF export.
- Web responsive.
- Flutter Android APK.

## Deferred — P1/P2

- Advanced realtime.
- Offline editing.
- Vendor marketplace.
- Guest QR check-in.
- WhatsApp integration.
- Internal chat.
- AI assistant.
- Payment gateway.
- Advanced analytics.
- iOS release.

---

# 21. Testing & Quality Assurance

### Scheduling Engine Tests

Wajib mencakup:

1. Semua kegiatan dapat ditempatkan.
2. Kegiatan fixed-time tidak berubah.
3. Dependency terpenuhi.
4. Durasi tidak negatif.
5. Jadwal tidak melewati event boundary tanpa izin.
6. Resource conflict terdeteksi.
7. Buffer time diterapkan.
8. Kegiatan wajib tidak dihilangkan.
9. Kegiatan yang tidak dapat ditempatkan dilaporkan.
10. Rescheduling tidak mengubah data tanpa persetujuan.

### Platform Tests

- Authentication testing.
- Permission testing.
- API integration testing.
- Web responsive testing.
- Flutter device testing.
- PDF export testing.
- Database migration testing.
- Security testing.

---

# 22. Success Metrics

Target awal tiga bulan setelah beta:

| Metric | Target |
|---|---:|
| Registered users | 100 |
| Active organizations | 30 |
| Paying customers | 10 |
| Events created | 50 |
| Successful schedule generation | 90%+ |
| Critical security incidents | 0 |
| Crash-free sessions | 99%+ |

Keberhasilan penjadwalan harus diukur berdasarkan validitas constraint, bukan hanya apakah sistem berhasil menghasilkan jadwal.

---

# 23. Future Development

## Phase 2

- Vendor management.
- Guest management.
- Calendar.
- Live event mode.
- Push notification.
- Advanced scheduling.
- Document management.
- Client portal.

## Phase 3

- Digital invitations.
- RSVP.
- QR check-in.
- Seating arrangement.
- Contract management.
- Payment gateway.
- iOS publication.

## Phase 4

- AI-assisted rundown recommendations.
- AI event summary.
- AI budget analysis.
- AI checklist suggestions.
- WhatsApp automation.
- Vendor marketplace.
- White-label.

AI merupakan fitur tambahan untuk membantu rekomendasi. Scheduling engine tetap menggunakan aturan yang dapat diperiksa dan dikontrol pengguna.

---

# 24. Definition of Done

Fitur hanya dianggap selesai jika:

- Functional requirements terpenuhi.
- UI sesuai design system.
- Copywriting konsisten.
- Input validation tersedia.
- Permission diuji.
- Loading dan error state tersedia.
- API terdokumentasi.
- Database migration tersedia.
- Automated tests lulus.
- Tidak ada critical bug.
- Web dan mobile berfungsi sesuai scope.

---

# 25. Final Product Identity

**Product Name:** Wedding Rundown & Event Planner

**Primary Tagline:**

Setiap Acara, Terencana dengan Lebih Baik.

**Product Description:**

Platform manajemen acara untuk menyusun rundown, mengatur tim, memantau anggaran, dan mengelola seluruh persiapan dalam satu sistem. Dengan penjadwalan otomatis dan informasi yang terpusat, setiap proses menjadi lebih terstruktur sejak perencanaan hingga hari pelaksanaan.

**Core Value Proposition:**

- Plan: Susun seluruh kebutuhan acara.
- Schedule: Atur jadwal secara otomatis.
- Coordinate: Hubungkan seluruh anggota tim.
- Monitor: Pantau progres dan pelaksanaan.
- Deliver: Jalankan acara dengan persiapan yang lebih terstruktur.

**Product Philosophy:**

Plan with clarity. Coordinate with confidence. Deliver with precision.
