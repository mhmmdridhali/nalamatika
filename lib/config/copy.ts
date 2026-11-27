export const APP_COPY = {
  brandName: 'Nalamatika',
  tagline: 'Belajar matematika SMA selangkah demi selangkah',
  nav: {
    login: 'Masuk',
    startLearning: 'Mulai belajar',
    catalog: 'Lihat katalog unit',
  },
  landing: {
    badge: 'Fondasi Rilis 1 · Kelas X–XII',
    subtitle:
      'Latihan bertahap dari pemahaman dasar hingga penguasaan terpadu, lengkap dengan pembahasan langkah demi langkah dan laporan perkembangan untuk guru dan orang tua.',
    levelsHeading: 'Empat level penguasaan setiap unit',
    levels: [
      {
        code: 'FND',
        label: 'Foundation',
        subLabel: 'Dasar',
        description: 'Membangun pemahaman konsep awal, notasi, dan prosedur dasar.',
      },
      {
        code: 'APP',
        label: 'Application',
        subLabel: 'Penerapan',
        description: 'Menerapkan konsep pada variasi soal kontekstual dan tabel atau grafik.',
      },
      {
        code: 'ADV',
        label: 'Advanced',
        subLabel: 'Lanjutan',
        description: 'Mengembangkan penalaran multilangkah dan pemilihan strategi.',
      },
      {
        code: 'MST',
        label: 'Mastery',
        subLabel: 'Penguasaan',
        description: 'Memecahkan masalah terbuka, pemodelan, dan tantangan lintas topik.',
      },
    ],
    statusTitle: 'Status penyiapan platform',
    statusDescription:
      'Fondasi sistem sedang disiapkan. Katalog unit Kelas X–XII dan akun belajar akan hadir pada tahap berikutnya.',
  },
} as const;
