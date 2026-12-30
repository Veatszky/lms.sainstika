/* demo.js — mode contoh. Memakai logika.js yang SAMA dengan server, tetapi datanya di perangkat ini.
   Dimuat hanya bila GAS_URL di js/config.js masih kosong. */
'use strict';
var Contoh = (function () {
  var KUNCI = { Kelas: 'id_kelas', Mapel: 'id_mapel', Bab: 'id_bab', Materi: 'id_materi' }, T, isi, KP = 'st_contoh_1';
  function hari(n) { return new Date(Date.now() - n * 864e5).toISOString(); }
  function tanam() {
    T = { Kelas: [], Mapel: [], Bab: [], Materi: [] }; isi = {}; var n = 0; function id(h) { return h + '-' + (++n); }
    var MAPEL = { Matematika: ['biru', 'hitung'], Coding: ['merah', 'kode'], Informatika: ['merah', 'monitor'], IPAS: ['oranye', 'labu'] };
    CONTOH_KELAS.forEach(function (k, i) {
      var ik = id('kelas'); T.Kelas.push({ id_kelas: ik, nama: 'Kelas ' + k[0], jenjang: k[1], urutan: i + 1, aktif: true });
      Object.keys(k[2]).forEach(function (m, j) {
        var im = id('mapel'); T.Mapel.push({ id_mapel: im, id_kelas: ik, nama: m, warna: MAPEL[m][0], ikon: MAPEL[m][1], urutan: j + 1 });
        k[2][m].forEach(function (b, x) { var ib = id('bab'); T.Bab.push({ id_bab: ib, id_mapel: im, judul: b[0], urutan: x + 1 }); b[1].forEach(function (c, y) { var ic = id('materi'); T.Materi.push({ id_materi: ic, id_bab: ib, judul: c[0], ringkasan: c[1], status: c[4] || 'publish', urutan: y + 1, diperbarui: hari(c[2]) }); isi[ic] = c[3]; }); });
      });
    });
  }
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
/* [judul, ringkasan, umur hari, isi, status] */
var R = String.raw;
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
