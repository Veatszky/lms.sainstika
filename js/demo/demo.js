/* demo.js — mode contoh. Memakai logika.js yang SAMA dengan server, tetapi datanya di perangkat ini.
   Dimuat hanya bila GAS_URL di js/config.js masih kosong. */
'use strict';
var Contoh = (function () {
  var KUNCI = { Kelas: 'id_kelas', Mapel: 'id_mapel', Bab: 'id_bab', Materi: 'id_materi', Tugas: 'id_tugas', Jadwal: 'id_jadwal', Setelan: 'kunci' }, T, isi, KP = 'st_contoh_3';
  function hari(n) { return new Date(Date.now() - n * 864e5).toISOString(); }
  function tanam() {
    T = { Kelas: [], Mapel: [], Bab: [], Materi: [], Tugas: [], Jadwal: [], Setelan: [] }; isi = {}; var n = 0; function id(h) { return h + '-' + (++n); }
    var MAPEL = { Matematika: ['biru', 'hitung'], Coding: ['merah', 'kode'], Informatika: ['merah', 'monitor'], IPAS: ['oranye', 'labu'] };
    CONTOH_KELAS.forEach(function (k, i) {
      var ik = id('kelas'); T.Kelas.push({ id_kelas: ik, nama: 'Kelas ' + k[0], jenjang: k[1], urutan: i + 1, aktif: true });
      Object.keys(k[2]).forEach(function (m, j) {
        var im = id('mapel'); T.Mapel.push({ id_mapel: im, id_kelas: ik, nama: m, warna: MAPEL[m][0], ikon: MAPEL[m][1], urutan: j + 1 });
        k[2][m].forEach(function (b, x) { var ib = id('bab'); T.Bab.push({ id_bab: ib, id_mapel: im, judul: b[0], urutan: x + 1 }); b[1].forEach(function (c, y) { var ic = id('materi'); T.Materi.push({ id_materi: ic, id_bab: ib, judul: c[0], ringkasan: c[1], status: c[4] || 'publish', urutan: y + 1, diperbarui: hari(c[2]) }); isi[ic] = c[3]; }); });
      });
    });
    function mapel(k, m) { var a = T.Kelas.filter(function (x) { return x.nama === 'Kelas ' + k; })[0]; return T.Mapel.filter(function (x) { return x.id_kelas === a.id_kelas && x.nama === m; })[0].id_mapel; }
    CONTOH_TUGAS.forEach(function (t) { var i = id('tugas'), d = t[3] === null ? '' : tanggal(t[3]) + 'T' + (t[4] || '23:59'); T.Tugas.push({ id_tugas: i, id_mapel: mapel(t[0], t[1]), judul: t[2], tenggat: d, status: t[7] || 'publish', diperbarui: hari(t[5]) }); isi[i] = t[6]; });
    CONTOH_JADWAL.forEach(function (j) { T.Jadwal.push({ id_jadwal: id('jadwal'), hari: j[0], mulai: j[1], selesai: j[2], id_mapel: j[4] ? mapel(j[3], j[4]) : '', tempat: j[5], jenis: j[4] ? '' : j[3], nama: j[7] || '', tipe: j[6] || '' }); });
  }
  function tanggal(n) { var d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var s = LS.get(KP); if (s && s.T) { T = s.T; isi = s.isi; } else tanam();
  function cari(t, id) { return T[t].filter(function (r) { return r[KUNCI[t]] === id; })[0] || null; }
  LMS.env = {
    kunciTabel: KUNCI, now: function () { return Date.now(); }, uuid: uuid, ingat: function (n, f) { return f(); },
    sidik: function (s) { for (var h = 5381, i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; },
    db: { all: function (t) { return T[t]; }, get: cari, insert: function (t, r) { T[t].push(r); }, update: function (t, id, u) { Object.assign(cari(t, id), u); }, remove: function (t, id) { T[t] = T[t].filter(function (r) { return r[KUNCI[t]] !== id; }); } },
    konten: { baca: function (id) { return isi[id] || ''; }, tulis: function (id, r, v) { isi[id] = v; }, hapus: function (id) { delete isi[id]; }, pindahRev: function () { } }
  };
  LMS.A['auth.login'] = { tulis: true, fn: function () { return { token: 'contoh', habis: Date.now() + 216e5 }; } };
  LMS.A['auth.gantiSandi'] = { tulis: true, guru: true, fn: function () { return { token: 'contoh', habis: Date.now() + 216e5 }; } };
  LMS.A['gambar.unggah'] = { tulis: true, guru: true, fn: function (p) { return { ref: 'data:image/' + (p.data.slice(0, 4) === '/9j/' ? 'jpeg' : 'webp') + ';base64,' + p.data }; } };
  function satu(aksi, p, token) {
    try { var a = LMS.A[aksi]; if (a.guru && token !== 'contoh') throw { code: 'PERLU_LOGIN', message: 'Masuk dulu.' }; var d = salinObjek(a.fn(p || {})); if (a.tulis) LS.set(KP, { T: T, isi: isi }); return { ok: true, data: d }; }
    catch (e) { return { ok: false, error: Object.assign({ code: e.code || 'SERVER', message: e.message }, e.tambahan) }; }
  }
  return {
    panggil: function (aksi, p, token) {
      p = salinObjek(p || {}); var r, q = p._sesudah; delete p._sesudah;
      if (aksi === 'batch') r = { ok: true, data: p.calls.map(function (c) { return satu(c.action, c.payload, token); }) };
      else { r = satu(aksi, p, token); if (r.ok && q) r.sesudah = q.map(function (c) { return satu(c[0], c[1], r.data.token || token); }); }
      return jeda(60 + Math.random() * 60).then(function () { return r; });
    }
  };
});
/* [kelas, mapel, judul, tenggat berapa hari lagi, jam, umur hari, petunjuk, status] */
var R = String.raw;
var CONTOH_TUGAS = [
  ['10', 'Matematika', 'Latihan Sifat Eksponen', 1, '15:00', 1, R`Kerjakan di buku latihan, tulis langkahnya satu per satu.

1. Sederhanakan $2^3 \times 2^5$
2. Sederhanakan $\dfrac{3^7}{3^4}$
3. Tentukan nilai $(5^2)^2 \div 5^3$

> **Cara mengumpulkan**
>
> Foto jawabanmu, lalu kumpulkan ke guru sebelum tenggat.
`],
  ['10', 'Informatika', 'Program Menghitung Predikat', 5, '', 2, `Buat program Python yang meminta nilai, lalu mencetak predikatnya.

| Nilai | Predikat |
| --- | --- |
| 90 ke atas | A |
| 80 sampai 89 | B |
| di bawah 80 | C |

Coba dengan nilai 95, 80, dan 60. Kumpulkan kodenya, bukan tangkapan layar.
`],
  ['10', 'Matematika', 'Rangkuman Bab Eksponen', null, '', 6, 'Rangkum sifat-sifat eksponen dalam satu halaman. Boleh dalam bentuk peta konsep.'],
  ['10', 'IPAS', 'Mengukur Meja Belajar', -4, '', 9, 'Ukur panjang, lebar, dan tinggi meja belajarmu dalam meter, lalu hitung luas permukaannya.'],
  ['10', 'Matematika', 'Kuis Logaritma', 9, '', 0, '', 'draft'],
  ['7', 'Matematika', 'Latihan Bilangan Bulat', 3, '', 1, R`Hitung hasilnya tanpa kalkulator.

1. $-12 + 7$
2. $15 - (-8)$
3. $(-6) \times (-9)$
`],
  ['7', 'Coding', 'Algoritma Membuat Teh', 6, '', 3, 'Tulis langkah membuat segelas teh manis. Bayangkan yang membacanya robot, jadi tidak boleh ada langkah yang terlewat.']
];
/* [hari 1=Senin, mulai, selesai, kelas, mapel, tempat, tipe Senin] atau [hari, mulai, selesai, jenis kegiatan, '', tempat, tipe Senin, nama] */
var CONTOH_JADWAL = [
  [1, '07:00', '07:45', 'upacara', '', 'Lapangan', 'upacara'], [1, '07:45', '09:15', '7', 'Matematika', 'SMP, Ruang 7A', 'upacara'], [1, '09:15', '09:30', 'istirahat', '', '', 'upacara'], [1, '09:30', '11:00', '10', 'Matematika', 'SMK, Ruang X-2', 'upacara'],
  [1, '07:00', '08:30', '7', 'Matematika', 'SMP, Ruang 7A', 'biasa'], [1, '08:30', '08:45', 'istirahat', '', '', 'biasa'], [1, '08:45', '10:15', '10', 'Matematika', 'SMK, Ruang X-2', 'biasa'],
  [2, '09:00', '10:30', '10', 'Informatika', 'SMK, Lab Komputer'], [2, '10:30', '10:45', 'istirahat', '', ''], [2, '13:00', '14:00', '7', 'Coding', 'SMP, Lab Komputer'], [3, '07:00', '08:30', '10', 'IPAS', 'SMK, Ruang X-2'], [3, '10:30', '10:45', 'istirahat', '', ''], [3, '14:00', '15:30', 'rapat', '', 'Ruang guru', '', 'Rapat guru'],
  [4, '07:45', '09:15', '7', 'Matematika', 'SMP, Ruang 7A'], [4, '10:15', '', '12', 'Matematika', 'SMK, Ruang XII-1'], [4, '10:30', '10:45', 'istirahat', '', ''], [5, '08:00', '09:30', '11', 'Matematika', 'SMK, Ruang XI-1'], [5, '15:00', '16:30', 'ekskul', '', 'Lapangan', '', 'Pramuka']
];
/* [judul, ringkasan, umur hari, isi, status] */
var CONTOH_KELAS = [
  ['7', 'SMP', {
    Matematika: [['Bilangan Bulat', [
      ['Operasi Hitung Bilangan Bulat', 'Menjumlah, mengurang, mengali, dan membagi bilangan positif dan negatif.', 3, R`Bilangan bulat terdiri dari bilangan negatif, nol, dan bilangan positif: $\dots, -3, -2, -1, 0, 1, 2, 3, \dots$

## Aturan tanda perkalian

| Tanda | Hasil | Contoh |
| --- | --- | --- |
| $(+) \times (+)$ | $+$ | $3 \times 4 = 12$ |
| $(+) \times (-)$ | $-$ | $3 \times (-4) = -12$ |
| $(-) \times (-)$ | $+$ | $(-3) \times (-4) = 12$ |

Aturan yang sama berlaku untuk pembagian.

## Mengurangi bilangan negatif

Mengurangi bilangan negatif sama dengan menjumlahkan lawannya:

$$a - (-b) = a + b$$

> **Contoh soal**
>
> Suhu di puncak gunung $-4^{\circ}\text{C}$, sedangkan di kaki gunung $23^{\circ}\text{C}$. Berapa selisihnya?
>
> 1. Selisih $= 23 - (-4)$
> 2. $23 - (-4) = 23 + 4$
> 3. Jadi selisihnya $27^{\circ}\text{C}$.
`]]]],
    Coding: [['Berpikir Seperti Programmer', [
      ['Mengenal Algoritma', 'Menyusun langkah yang jelas dan berurutan untuk menyelesaikan masalah.', 12, `**Algoritma** adalah urutan langkah yang jelas untuk menyelesaikan masalah. Resep masakan juga algoritma.

## Ciri algoritma yang baik

- Setiap langkah jelas, tidak bermakna ganda
- Langkahnya berurutan
- Pasti berhenti dan memberi hasil

## Dari langkah menjadi kode

\`\`\`python
# Menentukan bilangan terbesar dari dua bilangan
a = 12
b = 9

if a > b:
    print("Terbesar:", a)
else:
    print("Terbesar:", b)
\`\`\`
`]]]] }],
  ['8', 'SMP', {
    Matematika: [['Teorema Pythagoras', [
      ['Rumus Pythagoras', 'Menghitung panjang sisi segitiga siku-siku.', 20, R`Pada segitiga siku-siku dengan sisi siku-siku $a$ dan $b$ serta sisi miring $c$ berlaku:

$$a^2 + b^2 = c^2$$

> **Contoh soal**
>
> Panjang sisi siku-siku sebuah segitiga adalah 6 cm dan 8 cm. Berapa panjang sisi miringnya?
>
> 1. $c^2 = 6^2 + 8^2 = 36 + 64 = 100$
> 2. $c = \sqrt{100} = 10$
> 3. Jadi panjang sisi miringnya 10 cm.
`]]]], Coding: [] }],
  ['9', 'SMP', { Matematika: [['Persamaan Kuadrat', [
      ['Rumus ABC', 'Mencari akar persamaan kuadrat dengan satu rumus.', 30, R`Akar persamaan $ax^2 + bx + c = 0$ dengan $a \ne 0$ dapat dicari dengan:

$$x_{1,2} = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$

> **Contoh soal**
>
> Tentukan akar-akar $x^2 - 5x + 6 = 0$.
>
> 1. $a = 1$, $b = -5$, $c = 6$
> 2. $D = b^2 - 4ac = 25 - 24 = 1$
> 3. $x = \frac{5 \pm 1}{2}$, sehingga $x_1 = 3$ dan $x_2 = 2$.
`]]]], Coding: [] }],
  ['10', 'SMA/SMK', {
    Matematika: [['Eksponen dan Logaritma', [
      ['Sifat-Sifat Eksponen', 'Memahami aturan perkalian, pembagian, dan pemangkatan bilangan berpangkat.', 2, R`Eksponen atau bilangan berpangkat adalah cara ringkas untuk menuliskan perkalian berulang dari suatu bilangan yang sama. Dengan memahami sifatnya, perhitungan yang panjang bisa disederhanakan.

## Rumus dasar

$$a^m \times a^n = a^{m+n}$$

| Sifat | Rumus | Contoh |
| --- | --- | --- |
| Perkalian | $a^m \times a^n = a^{m+n}$ | $2^3 \times 2^4 = 2^7$ |
| Pembagian | $a^m : a^n = a^{m-n}$ | $5^6 : 5^2 = 5^4$ |
| Perpangkatan | $(a^m)^n = a^{m \times n}$ | $(3^2)^3 = 3^6$ |
| Pangkat nol | $a^0 = 1,\ a \ne 0$ | $7^0 = 1$ |

## Latihan terbimbing

> **Contoh soal**
>
> Sederhanakan dan tentukan hasil $2^3 \times 2^4$.
>
> 1. Bilangan pokoknya sama, yaitu **2**.
> 2. Jumlahkan pangkatnya: $3 + 4 = 7$.
> 3. Hasilnya $2^7 = 128$.

## Periksa dengan Python

~~~python
hasil = 2**3 * 2**4  # sama dengan 2**7
print(hasil)
~~~
`],
      ['Persamaan Eksponen Sederhana', 'Menyelesaikan persamaan dengan menyamakan bilangan pokok kedua ruas.', 15, R`Jika $a^{f(x)} = a^{g(x)}$ dengan $a > 0$ dan $a \ne 1$, maka $f(x) = g(x)$.

> **Contoh soal**
>
> Tentukan nilai $x$ yang memenuhi $2^{x+1} = 32$.
>
> 1. Samakan bilangan pokok: $32 = 2^5$
> 2. Maka $x + 1 = 5$
> 3. Jadi $x = 4$.
`],
      ['Pengertian Logaritma', 'Mengenal logaritma sebagai kebalikan dari perpangkatan.', 5, R`Logaritma adalah kebalikan dari perpangkatan. Untuk $a > 0$, $a \ne 1$, dan $b > 0$:

$$^a\!\log b = c \iff a^c = b$$

Contohnya $^2\!\log 8 = 3$ karena $2^3 = 8$.
`]]], ['Barisan dan Deret', [
      ['Barisan Aritmetika', 'Menentukan suku ke-n dari barisan dengan beda tetap.', 40, R`Barisan aritmetika memiliki **beda** yang tetap antara dua suku berurutan.

$$U_n = a + (n - 1)b$$

dengan $a$ suku pertama dan $b$ beda. Jumlah $n$ suku pertamanya:

$$S_n = \frac{n}{2}\left(2a + (n-1)b\right) = \frac{n}{2}(a + U_n)$$
`],
      ['Barisan Geometri', 'Menentukan suku ke-n dari barisan dengan rasio tetap.', 1, 'Masih disusun.', 'draft']]]],
    Informatika: [['Berpikir Komputasional', [
      ['Percabangan di Python', 'Mengambil keputusan dalam program dengan if, elif, dan else.', 4, `Program sering perlu memilih tindakan sesuai keadaan. Di Python kita memakai \`if\`, \`elif\`, dan \`else\`.

## Contoh

\`\`\`python
nilai = 82

if nilai >= 90:
    predikat = "A"
elif nilai >= 80:
    predikat = "B"
else:
    predikat = "C"

print("Predikat:", predikat)  # Predikat: B
\`\`\`

Perhatikan **indentasi**. Baris yang menjorok adalah isi dari percabangan di atasnya.
`]]]],
    IPAS: [['Pengukuran', [
      ['Besaran dan Satuan', 'Mengenal tujuh besaran pokok dan satuannya dalam SI.', 6, `Besaran pokok adalah besaran yang satuannya ditetapkan lebih dahulu dan tidak diturunkan dari besaran lain.

| Besaran pokok | Satuan SI | Lambang |
| --- | --- | --- |
| Panjang | meter | m |
| Massa | kilogram | kg |
| Waktu | sekon | s |
| Kuat arus listrik | ampere | A |
| Suhu | kelvin | K |
| Jumlah zat | mol | mol |
| Intensitas cahaya | kandela | cd |

## Besaran turunan

Kelajuan diturunkan dari panjang dan waktu:

$$v = \\frac{s}{t}$$

sehingga satuannya $\\text{m/s}$.
`]]]] }],
  ['11', 'SMA/SMK', { Matematika: [] }], ['12', 'SMA/SMK', { Matematika: [] }]
];
Contoh = Contoh();
