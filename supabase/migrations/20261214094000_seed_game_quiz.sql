-- ==========================================================================
-- ChassisLearnAr — Seed kuis game garasi
-- Empat kuis published, satu soal per komponen sebagai baseline MVP.
-- ==========================================================================

insert into public.kuis (id, judul, deskripsi, durasi_menit, published)
values
  ('10000000-0000-0000-0000-000000000001', 'Upgrade Suspensi', 'Kuis komponen suspensi Chassis Garage.', 5, true),
  ('10000000-0000-0000-0000-000000000002', 'Upgrade Rem', 'Kuis komponen rem Chassis Garage.', 5, true),
  ('10000000-0000-0000-0000-000000000003', 'Upgrade Kemudi', 'Kuis komponen kemudi Chassis Garage.', 5, true),
  ('10000000-0000-0000-0000-000000000004', 'Upgrade Roda', 'Kuis komponen roda Chassis Garage.', 5, true)
on conflict (id) do update set
  judul = excluded.judul,
  deskripsi = excluded.deskripsi,
  durasi_menit = excluded.durasi_menit,
  published = true;

insert into public.soal (
  id, kuis_id, pertanyaan, opsi, jawaban_benar, pembahasan, poin, urutan
)
values
  (
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'Komponen yang berfungsi meredam getaran dari jalan sebelum diteruskan ke rangka adalah...',
    '["Shock absorber","Busi","Radiator","Alternator"]'::jsonb,
    'Shock absorber',
    'Shock absorber bekerja bersama per suspensi untuk menyerap dan meredam getaran agar rangka tidak menerima guncangan langsung.',
    40,
    1
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000002',
    'Fungsi utama sistem rem pada kendaraan adalah...',
    '["Mengurangi kecepatan dan menghentikan kendaraan","Menambah tenaga putar mesin","Mendinginkan oli transmisi","Mengatur besar arus listrik"]'::jsonb,
    'Mengurangi kecepatan dan menghentikan kendaraan',
    'Rem mengurangi kecepatan hingga berhenti melalui gesekan pada komponen pengereman.',
    40,
    1
  ),
  (
    '20000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000003',
    'Komponen yang meneruskan putaran roda kemudi menuju roda depan adalah...',
    '["Batang kemudi (steering column)","Poros propeller","Knalpot","Alternator"]'::jsonb,
    'Batang kemudi (steering column)',
    'Batang kemudi meneruskan putaran roda kemudi ke mekanisme kemudi dan roda depan.',
    40,
    1
  ),
  (
    '20000000-0000-0000-0000-000000000004',
    '10000000-0000-0000-0000-000000000004',
    'Tekanan angin ban yang terlalu rendah dapat menyebabkan...',
    '["Ban cepat aus dan konsumsi bahan bakar meningkat","Kendaraan otomatis lebih ringan","Rem bekerja lebih dingin","Mesin menghasilkan tenaga lebih besar"]'::jsonb,
    'Ban cepat aus dan konsumsi bahan bakar meningkat',
    'Ban kurang angin memperbesar hambatan gelinding sehingga konsumsi bahan bakar meningkat.',
    40,
    1
  )
on conflict (id) do update set
  pertanyaan = excluded.pertanyaan,
  opsi = excluded.opsi,
  jawaban_benar = excluded.jawaban_benar,
  pembahasan = excluded.pembahasan,
  poin = excluded.poin,
  urutan = excluded.urutan;
