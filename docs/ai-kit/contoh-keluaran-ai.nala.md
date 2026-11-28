# unit: X-02

judul: Logaritma
kelas: 10
ringkasan: Pengertian logaritma sebagai kebalikan dari perpangkatan, sifat dasar operasi logaritma, dan penerapannya pada pertumbuhan.
menit: 45
tujuan:

- Menjelaskan hubungan antara bentuk pangkat $a^c = b$ dan bentuk logaritma ${}^{a}\log(b) = c$.
- Menggunakan sifat dasar logaritma untuk menyederhanakan perhitungan.
- Memodelkan masalah pertumbuhan sederhana menggunakan logaritma.

## materi: Memahami Logaritma dari Bentuk Pangkat | subtopik: X-02.01 | menit: 12

Jika kamu tahu bahwa $2^3 = 8$, maka pertanyaan berikutnya adalah: pangkat berapa yang harus diberikan kepada $2$ supaya hasilnya $8$? Pertanyaan mencari nilai pangkat itulah yang ditulis menggunakan logaritma.

Secara umum, untuk bilangan pokok $a > 0$ dengan $a \neq 1$ dan bilangan $b > 0$, berlaku hubungan:

$$
a^c = b \iff {}^{a}\log(b) = c
$$

Di sini, $a$ disebut **basis** (bilangan pokok), $b$ disebut **numerus**, dan $c$ adalah hasil logaritma.

| Bentuk pangkat         | Bentuk logaritma                     | Nilai |
| ---------------------- | ------------------------------------ | ----- |
| $2^4 = 16$             | ${}^{2}\log(16)$                     | $4$   |
| $3^2 = 9$              | ${}^{3}\log(9)$                      | $2$   |
| $5^{-1} = \frac{1}{5}$ | ${}^{5}\log\left(\frac{1}{5}\right)$ | $-1$  |

:::tip Tiga sifat yang paling sering dipakai

- ${}^{a}\log(b \cdot c) = {}^{a}\log(b) + {}^{a}\log(c)$
- ${}^{a}\log\left(\frac{b}{c}\right) = {}^{a}\log(b) - {}^{a}\log(c)$
- ${}^{a}\log(b^n) = n \cdot {}^{a}\log(b)$
  :::

:::peringatan Syarat basis dan numerus
Basis $a$ harus positif dan tidak boleh bernilai $1$, sedangkan numerus $b$ harus selalu bernilai positif ($b > 0$).
:::

## contoh: Contoh Terbimbing Sifat Logaritma | subtopik: X-02.02 | menit: 10

:::contoh Menyederhanakan penjumlahan dan pengurangan logaritma
masalah: Hitung nilai dari ${}^{2}\log(12) + {}^{2}\log(4) - {}^{2}\log(6)$.
langkah: Gabungkan dua suku pertama terlebih dahulu menjadi ${}^{2}\log(12 \times 4) = {}^{2}\log(48)$.
alasan: Ketiga suku memiliki basis yang sama yaitu $2$, sehingga penjumlahan logaritma dapat diubah menjadi perkalian numerus.
langkah: Gabungkan dengan suku pengurangan menjadi ${}^{2}\log\left(\frac{48}{6}\right) = {}^{2}\log(8)$.
alasan: Pengurangan logaritma berbasis sama berubah menjadi pembagian numerus agar angkanya lebih kecil dan mudah dihitung.
langkah: Karena $8 = 2^3$, maka nilai akhirnya adalah ${}^{2}\log(2^3) = 3$.
kesalahan: Menjumlahkan dan mengurangkan numerus langsung menjadi ${}^{2}\log(12 + 4 - 6) = {}^{2}\log(10)$.
perbaikan: Penjumlahan logaritma berbasis sama berarti mengalikan numerus, bukan menjumlahkan numerusnya.
:::

## refleksi: Cek Pemahaman Konsep Logaritma | subtopik: X-02.03 | menit: 5

Sebelum berlatih soal, jawab pertanyaan berikut dengan kalimatmu sendiri:

1. Mengapa nilai ${}^{1}\log(5)$ tidak didefinisikan dalam matematika?
2. Jika diketahui ${}^{a}\log(x) = 3$, apa pengaruhnya terhadap nilai $x$ apabila $a$ diperbesar menjadi dua kali semula?
3. Kapan lebih menguntungkan menggabungkan dua logaritma menggunakan sifat perkalian daripada menghitung masing-masing nilainya?

## soal | level: FND | tipe: pilihan_ganda | tag: definisi-logaritma

Nilai dari ${}^{3}\log(81)$ adalah ...

- [ ] 3
- [x] 4
- [ ] 9
- [ ] 27

> pembahasan: Karena $3^4 = 81$, maka ${}^{3}\log(81) = 4$. Pilihan 27 keliru karena membagi $81$ dengan $3$.

## soal | level: APP | tipe: isian | tag: persamaan-logaritma, sifat-logaritma

Diketahui ${}^{2}\log(x) = 5$ dan ${}^{5}\log(y) = -1$. Tentukan nilai $x$ (bilangan bulat) dan $y$ (pecahan atau desimal).
kotak: x | 32
kotak: y | 1/5 || 0,2

> pembahasan: Dari definisi logaritma, $x = 2^5 = 32$ dan $y = 5^{-1} = \frac{1}{5} = 0{,}2$.

## soal | level: ADV | tipe: pilihan_ganda_kompleks | tag: sifat-logaritma, penalaran-aljabar | parsial: ya

Diketahui $p = {}^{2}\log(3)$ dan $q = {}^{3}\log(5)$. Pilih semua pernyataan yang benar.

- [x] ${}^{2}\log(9) = 2p$
- [x] ${}^{2}\log(5) = p \cdot q$
- [ ] ${}^{2}\log(15) = p \cdot q$
- [x] ${}^{2}\log\left(\frac{3}{2}\right) = p - 1$

> pembahasan: Menggunakan sifat pangkat, ${}^{2}\log(3^2) = 2p$. Dengan sifat rantai basis, ${}^{2}\log(5) = {}^{2}\log(3) \cdot {}^{3}\log(5) = pq$. Untuk pembagian, ${}^{2}\log\left(\frac{3}{2}\right) = {}^{2}\log(3) - {}^{2}\log(2) = p - 1$. Sementara ${}^{2}\log(15) = {}^{2}\log(3 \cdot 5) = p + pq$.

## soal | level: MST | tipe: isian | tag: pemodelan-pertumbuhan | acak: tidak

Sebuah koloni bakteri berjumlah $200$ sel pada pukul $08.00$ dan membelah menjadi dua kali lipat setiap jam. Setelah $t$ jam, banyak bakteri mencapai $6.400$ sel. Tentukan nilai $t$ (bilangan bulat) dan banyak bakteri satu jam sebelumnya.
kotak: t | 5
kotak: satu jam sebelumnya | 3200

> pembahasan: Model pertumbuhan memenuhi $200 \cdot 2^t = 6400$, sehingga $2^t = 32$ dan diperoleh $t = {}^{2}\log(32) = 5$ jam. Satu jam sebelumnya ($t = 4$), jumlah bakteri adalah $200 \cdot 2^4 = 3200$.

## soal | level: MST | tipe: uraian | tag: pemodelan-pertumbuhan, komunikasi-matematis

Seorang siswa menulis bahwa ${}^{2}\log(6) + {}^{2}\log(6) = {}^{2}\log(12)$. Jelaskan kesalahan pada langkah tersebut, tunjukkan hasil penyederhanaan yang benar beserta alasannya, dan berikan satu contoh nilai bilangan lain yang lebih mudah dihitung setelah digabungkan.

> pembahasan: Kesalahannya adalah menjumlahkan numerus saat dua logaritma dijumlahkan. Hasil yang benar adalah ${}^{2}\log(6 \times 6) = {}^{2}\log(36)$.
> rubrik:
> 1: Belum tepat — hanya menyebutkan salah atau benar tanpa menunjukkan sifat perkalian numerus maupun hasil ${}^{2}\log(36)$.
> 2: Memadai — mampu menunjukkan bahwa penjumlahan logaritma mengubah numerus menjadi $6 \times 6 = 36$, tetapi contoh tambahan belum jelas.
> 3: Baik — menjelaskan kesalahan konsep dengan jelas, memperoleh ${}^{2}\log(36)$ dengan alasan sifat logaritma, serta memberi contoh numerus lain yang tepat seperti ${}^{2}\log(4) + {}^{2}\log(8) = {}^{2}\log(32) = 5$.
