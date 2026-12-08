-- ============================================================================
-- EXPAND KELAS: 2 kelas paralel untuk setiap angkatan X, XI, XII
-- ============================================================================
-- Migration awal hanya menyemai satu kelas per angkatan. Migration ini
-- melengkapinya menjadi dua kelas paralel tanpa menghapus kelas lama.
-- `nama` bersifat unique, sehingga `on conflict do nothing` membuat migration
-- ini aman dijalankan pada database yang sudah berisi sebagian kelas.

insert into public.kelas (nama, tingkat)
values
  ('X TKRO 1',   'X'),
  ('X TKRO 2',   'X'),
  ('XI TKRO 1',  'XI'),
  ('XI TKRO 2',  'XI'),
  ('XII TKRO 1', 'XII'),
  ('XII TKRO 2', 'XII')
on conflict (nama) do nothing;
