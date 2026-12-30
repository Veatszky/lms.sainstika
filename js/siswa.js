/* siswa.js — halaman siswa: Beranda, Mapel, Daftar bab, Cari, Halaman materi. */
'use strict';
var Halaman = {};
var Kelas = {
  id: function () { var id = LS.get('st_kelas', '') || this._id || ''; return Siswa.peta && Siswa.peta.kelas[id] ? id : ''; },
  pilih: function (id) { this._id = id; LS.set('st_kelas', id); }
};

/* ───────────── Potongan tampilan ───────────── */
function lencanaBaru() { return '<span class="lencana l-baru">' + ikon('kilau') + 'Baru diperbarui</span>'; }
function ikonMapel(m, besar) { return '<span class="kotak-ikon w-' + m.warna + (besar ? ' besar' : '') + '">' + ikon(m.ikon) + '</span>'; }
function remah(d) { return '<nav class="remah" aria-label="Lokasi">' + d.map(function (x) { return x[1] ? '<a href="' + x[1] + '">' + esc(x[0]) + '</a>' : '<span aria-current="page">' + esc(x[0]) + '</span>'; }).join('<i>/</i>') + '</nav>'; }
function kosong(o) { return '<div class="kosong kartu"><span class="kosong-ikon">' + ikon(o.ikon) + '</span><h2>' + esc(o.judul) + '</h2><p>' + esc(o.isi) + '</p>' + (o.tombol || '') + '</div>'; }
function kerangka(j) {
  function b(l, t) { return '<i class="kr" style="--l:' + l + ';--t:' + (t || 16) + 'px"></i>'; }
  var h = { beranda: b('100%', 150) + '<div class="grid3">' + Array(6).fill('<div class="kartu pad">' + b('40%', 30) + b('60%') + b('80%') + '</div>').join('') + '</div>',
    daftar: b('45%', 34) + Array(5).fill('<div class="kartu pad">' + b('55%', 18) + b('80%') + '</div>').join(''),
    materi: '<div class="baca"><div>' + b('75%', 34) + b('45%', 22) + b('100%') + b('94%') + b('98%') + b('60%') + b('100%', 90) + b('100%') + b('90%') + b('100%', 150) + '</div></div>' }[j];
  return '<div class="kerangka" aria-busy="true"><span class="sr">Memuat…</span>' + h + '<p class="sabar">Server sedang bersiap, sebentar ya…</p></div>';
}
var RAMAI_SVG = '<svg class="lukis" viewBox="0 0 160 110" aria-hidden="true"><path d="M44 88a24 24 0 0 1-2-48 34 34 0 0 1 65-6 26 26 0 0 1 9 54z" fill="var(--biru-tint)" stroke="var(--biru)" stroke-width="3"/><circle cx="80" cy="60" r="17" fill="var(--kartu)" stroke="var(--oranye)" stroke-width="4"/><path d="M80 50v11l7 4" fill="none" stroke="var(--teks)" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="26" r="5" fill="var(--merah)"/><circle cx="138" cy="24" r="4" fill="var(--oranye)"/></svg>';
function layarGagal(er) {
  var ramai = !er || er.code === 'RAMAI';
  return '<div class="tengah">' + RAMAI_SVG + '<h2>' + (ramai ? 'Server sedang ramai' : er.code === 'JARINGAN' ? 'Koneksi terputus' : 'Belum bisa dibuka') + '</h2><p>' + esc(er ? (ramai ? 'Banyak yang membuka bersamaan. Tunggu sebentar, lalu coba lagi.' : er.message) : 'Kami mencoba memuat ulang otomatis. Tunggu sebentar, ya.') + '</p>' +
    (er ? '' : '<span class="putar" aria-hidden="true"></span>') + '<button type="button" class="tbl utama lebar" data-aksi="cobaLagi">Coba lagi</button></div>';
}
/* Halaman yang butuh struktur: sudah ada → langsung; belum → kerangka lalu digambar ulang saat data tiba. */
var _gagal = null, _ramai = false;
function tungguPeta(jenis) {
  if (Siswa.peta) return null;
  if (_gagal) return { html: layarGagal(_gagal) };
  if (!Siswa.janji) Siswa.ambil().then(function () { _ramai = false; Router.segarkan(); }, function (e) { _gagal = e; _ramai = false; Router.segarkan(); });
  return { html: _ramai ? layarGagal(null) : kerangka(jenis) };
}

/* Menu yang butuh kelas: pilih di tempat, lalu halaman yang sama terbuka. */
function pilihKelasDulu(h, teks) {
  h.html = '<h1>Pilih kelas dulu</h1><p class="ket-hal">' + teks + '</p><div class="grid3 rapat">' + Siswa.peta.semuaKelas.map(function (k) { return '<button type="button" class="kartu baris" data-aksi="pilihKelas" data-id="' + k.id + '"><strong>' + esc(k.nama) + '</strong>' + ikon('kanan', 'ujung') + '</button>'; }).join('') + '</div>'; return h;
}
function saringan(aksi, daftar, kini) { return '<div class="saring" role="group" aria-label="Saring">' + [{ id: '', nama: 'Semua' }].concat(daftar).map(function (m) { return '<button type="button" data-aksi="' + aksi + '" data-id="' + m.id + '" data-k="s-' + m.id + '" aria-pressed="' + (m.id === kini) + '">' + esc(m.nama) + '</button>'; }).join('') + '</div>'; }
function barisTugas(t, p, tanpaMapel) {
  var mp = p.mapel[t.mapel]; return '<a class="kartu baris tugas' + (lewat(t.tenggat) ? ' usai' : '') + '" href="#/tugas/' + t.id + '"><span class="mini besar w-' + mp.warna + '">' + ikon(mp.ikon) + '</span><span class="tk"><strong>' + esc(t.judul) + '</strong><small>' + (tanpaMapel ? 'Diberikan ' + lalu(t.rev).toLowerCase() : esc(mp.nama)) + '</small></span>' + lencanaTenggat(t.tenggat) + ikon('kanan', 'ujung') + '</a>';
}
/* Daftar tugas: yang masih berjalan di atas, yang lewat tenggat dipisah agar tidak mengganggu. */
function daftarTugas(ts, p, tanpaMapel) {
  var aktif = ts.filter(function (t) { return !lewat(t.tenggat); }), usai = ts.filter(function (t) { return lewat(t.tenggat); });
  return (aktif.length ? '<div class="tumpuk">' + aktif.map(function (t) { return barisTugas(t, p, tanpaMapel); }).join('') + '</div>' : '<p class="kartu pad hampa-baris">' + ikon('cekbulat') + 'Tidak ada tugas yang sedang berjalan.</p>') +
    (usai.length ? '<h2 class="judul-bagian">Sudah lewat tenggat</h2><div class="tumpuk">' + usai.slice(0, 30).map(function (t) { return barisTugas(t, p, tanpaMapel); }).join('') + '</div>' : '');
}
/* ───────────── Jadwal: dipakai halaman siswa dan halaman guru ───────────── */
/* Kegiatan di luar mengajar: [nama bawaan, warna, ikon, contoh nama] */
var KEGIATAN = { istirahat: ['Istirahat', 'abu', 'kopi', ''], ekskul: ['Ekskul', 'hijau', 'piala', 'Misalnya Pramuka'], upacara: ['Upacara', 'hijau', 'bendera', ''], rapat: ['Rapat', 'hijau', 'orang', 'Misalnya Rapat wali kelas'], lain: ['Lainnya', 'hijau', 'bintang', 'Misalnya Piket'] };
var TIPE_SENIN = { upacara: 'Ada upacara', biasa: 'Tanpa upacara' };
var _jadwal = { kelas: '', hari: 0, tipe: '' };              // hari yang dibuka di HP, dan tipe Senin yang sedang dilihat
function berlaku(j, tipe) { return j.hari !== 1 || !j.tipe || j.tipe === tipe; }
function infoJadwal(j, p) {
  if (j.jenis) { var g = KEGIATAN[j.jenis] || KEGIATAN.lain; return { nama: j.nama || g[0], ket: j.nama && j.nama !== g[0] && j.jenis !== 'lain' ? g[0] : '', warna: g[1], ikon: g[2], lengkap: j.nama || g[0] }; }
  var m = p.mapel[j.mapel], k = p.kelas[m.kelas]; return { nama: m.nama, ket: namaKelas(k), warna: m.warna, ikon: m.ikon, lengkap: m.nama + ', ' + k.nama };
}
function jamKini() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function sedangJalan(j, senin) { var t = jamKini(); return j.hari === hariIni() && berlaku(j, senin) && j.mulai <= t && j.selesai > t; }
/* Berubah tiap kali ada jadwal hari ini yang mulai atau selesai. Dipakai untuk menggambar ulang tepat waktu. */
function tandaWaktu(p) { var h = hariIni(), t = jamKini(), n = 0; p.semuaJadwal.forEach(function (j) { if (j.hari === h) n += (j.mulai <= t) + (!!j.selesai && j.selesai <= t); }); return h + ':' + n; }
function namaKelas(k) { return k.nama + (k.nama.toLowerCase().indexOf(k.jenjang.toLowerCase()) >= 0 ? '' : ' · ' + k.jenjang); }
/* Yang sedang atau akan berlangsung paling dekat, dihitung dari jam perangkat. Istirahat tidak dihitung sebagai "berikutnya". */
function jadwalTerdekat(js, p) {
  var h = hariIni(), jam = jamKini(), kini = null, best = null, n;
  js.forEach(function (j) {
    if (!berlaku(j, p.d.senin)) return;
    if (sedangJalan(j, p.d.senin)) { if (!kini || kini.jenis === 'istirahat') kini = j; return; }
    if (j.jenis === 'istirahat') return; n = (j.hari - h + 7) % 7; if (!n && j.mulai <= jam) n = 7;
    if (!best || n < best.jarak || (n === best.jarak && j.mulai < best.j.mulai)) best = { j: j, jarak: n };
  });
  if (kini) return { j: kini, sedang: true, label: kini.jenis ? 'Sedang berlangsung' : 'Sedang mengajar', kapan: 'Sampai ' + titik(kini.selesai) };
  if (!best) return null; n = best.jarak;
  return { j: best.j, sedang: false, label: 'Berikutnya', kapan: (n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : NAMA_HARI[best.j.hari]) + ' ' + titik(best.j.mulai) };
}
/* Papan seminggu. Laptop: satu kolom per hari. HP: satu hari per layar, dipilih lewat tab hari. */
function papanJadwal(js, p, guru) {
  var ini = hariIni(), aktif = p.d.senin, tipe = _jadwal.tipe || aktif, dua = guru || p.semuaJadwal.some(function (j) { return j.hari === 1 && j.tipe; });
  if (!dua) tipe = aktif; js = js.filter(function (j) { return berlaku(j, tipe); });
  var hari = [1, 2, 3, 4, 5, 6, 7].filter(function (n) { return n < 7 || js.some(function (j) { return j.hari === 7; }); }), buka = _jadwal.hari || ini; if (hari.indexOf(buka) < 0) buka = 1;
  function isi(n) { return js.filter(function (j) { return j.hari === n; }); }
  function kartu(j) {
    var i = infoJadwal(j, p), kini = tipe === aktif && sedangJalan(j, aktif), h = '<span class="jd-jam">' + rentang(j) + '</span>' + (kini ? '<span class="jd-kini">Sekarang</span>' : '') + '<strong>' + (j.jenis ? ikon(i.ikon) : '') + esc(i.nama) + '</strong>' + (i.ket ? '<small>' + esc(i.ket) + '</small>' : '') + (j.tempat ? '<small class="jd-tempat">' + ikon('tempat') + '<span>' + esc(j.tempat) + '</span></small>' : '') + (guru && j.hari === 1 && !j.tipe ? '<small>Di kedua tipe Senin</small>' : ''), c = 'jd w-' + i.warna + (j.jenis ? ' keg' : '') + (kini ? ' kini' : '');
    return guru ? '<li><button type="button" class="' + c + '" data-aksi="editJadwal" data-id="' + j.id + '" data-k="j-' + j.id + '">' + h + '</button></li>' : '<li class="' + c + '">' + h + '</li>';
  }
  return '<div class="hari-tab" role="group" aria-label="Pilih hari">' + hari.map(function (n) { return '<button type="button" data-aksi="pilihHari" data-id="' + n + '" data-k="ht-' + n + '" aria-pressed="' + (n === buka) + '" class="' + (n === ini ? 'ini ' : '') + (isi(n).length ? 'ada' : '') + '"><span aria-hidden="true">' + NAMA_HARI[n].slice(0, 3) + '</span><span class="sr">' + NAMA_HARI[n] + (n === ini ? ', hari ini' : '') + '</span></button>'; }).join('') + '</div>' +
    (dua ? '<div class="kartu bar-senin' + (buka === 1 ? '' : ' bukan-senin') + '"><b>Senin</b><div class="ruas" role="group" aria-label="Tipe hari Senin">' + Object.keys(TIPE_SENIN).map(function (t) { return '<button type="button" data-aksi="tipeSenin" data-id="' + t + '" data-k="ts-' + t + '" aria-pressed="' + (t === tipe) + '">' + TIPE_SENIN[t] + '</button>'; }).join('') + '</div>' +
    (tipe === aktif ? '<span class="lencana l-publish">' + ikon('cek') + 'Berlaku sekarang</span>' : guru ? '<button type="button" class="tbl" data-aksi="pakaiSenin" data-id="' + tipe + '">Pakai tipe ini</button>' : '<span class="lencana l-draft">Sedang tidak dipakai</span>') + '</div>' : '') +
    '<div class="minggu' + (guru ? ' penuh' : '') + '">' + hari.map(function (n) {
      var d = isi(n); return '<section class="kartu hari' + (n === ini ? ' ini' : '') + (n === buka ? ' buka' : '') + (d.length || guru ? '' : ' hampa') + '" data-hari="' + n + '" aria-label="' + NAMA_HARI[n] + '"><h2>' + NAMA_HARI[n] + (n === ini ? '<span class="lencana">Hari ini</span>' : '') + '</h2>' + (n === 1 && dua ? '<p class="tipe-hari">' + TIPE_SENIN[tipe] + '</p>' : '') +
        (d.length ? '<ol>' + d.map(kartu).join('') + '</ol>' : '<p class="kosong-hari">Belum ada jadwal.</p>') + (guru ? tombolHari(n, tipe) : '') + '</section>';
    }).join('') + '</div>';
}
function kotakTenggat(t) { return '<div class="kotak-tenggat' + (lewat(t) ? ' usai' : '') + '">' + ikon('jadwal') + '<span>' + (t ? '<small>' + (lewat(t) ? 'Tenggat sudah lewat' : 'Dikumpulkan paling lambat') + '</small><b>' + tenggatPanjang(t) + '</b>' : '<small>Tenggat</small><b>Tidak ditentukan</b>') + '</span>' + (t && !lewat(t) ? lencanaTenggat(t) : '') + '</div>'; }

/* ───────────── Beranda ───────────── */
var LUKIS = '<svg class="lukis-buku" viewBox="0 0 240 120" aria-hidden="true"><rect x="8" y="88" width="84" height="16" rx="4" fill="var(--biru)"/><rect x="14" y="70" width="74" height="16" rx="4" fill="var(--merah)"/><rect x="10" y="52" width="80" height="16" rx="4" fill="var(--oranye)"/><path d="M20 60h34M24 78h26M18 96h30" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/><rect x="112" y="34" width="100" height="64" rx="8" fill="var(--biru)"/><rect x="119" y="41" width="86" height="50" rx="4" fill="var(--kartu)"/><path d="M128 54h34M128 66h50M128 78h26" stroke="var(--biru)" stroke-width="4" stroke-linecap="round" opacity=".55"/><path d="M100 98h124l-7 8H107z" fill="var(--biru)"/><path d="M190 20h18M194 20v20l-19 36a6 6 0 0 0 5 9h38a6 6 0 0 0 5-9l-19-36V20" fill="var(--kartu)" stroke="var(--oranye)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M184 66h30l8 16h-46z" fill="var(--oranye)"/><circle cx="196" cy="74" r="3" fill="#fff"/><circle cx="206" cy="70" r="2" fill="#fff"/></svg>';
Halaman.beranda = function () {
  var h = { mode: 'siswa', nav: 'beranda', judul: 'Beranda' }, t = tungguPeta('beranda'); if (t) return Object.assign(h, t);
  var p = Siswa.peta, pilih = Kelas.id(), grup = {};
  p.semuaKelas.forEach(function (k) { (grup[k.jenjang] = grup[k.jenjang] || []).push(k); });
  /* Dua jalan pintas: tugas kelas sendiri dan pelajaran guru berikutnya. */
  function pintas() {
    var ts = pilih ? p.tugasKelas(pilih).filter(function (t) { return !lewat(t.tenggat); }) : [], jt = jadwalTerdekat(p.semuaJadwal, p), a = [];
    if (pilih) a.push('<a class="kartu pintas" href="#/tugas"><span class="kotak-ikon w-merah">' + ikon('tugas') + '</span><span class="tk"><small>Tugas ' + esc(p.kelas[pilih].nama) + '</small><strong>' + (ts.length ? esc(ts[0].judul) : 'Belum ada tugas') + '</strong>' + (ts.length ? lencanaTenggat(ts[0].tenggat) + (ts.length > 1 ? '<small class="lagi">+' + (ts.length - 1) + ' lagi</small>' : '') : '') + '</span>' + ikon('kanan', 'ujung') + '</a>');
    if (jt) { var i = infoJadwal(jt.j, p); a.push('<a class="kartu pintas" href="#/jadwal"><span class="kotak-ikon w-' + i.warna + '">' + ikon('jadwal') + '</span><span class="tk"><small>' + (!jt.sedang ? 'Jadwal guru berikutnya' : jt.j.jenis ? 'Kegiatan guru sekarang' : 'Guru sedang mengajar') + '</small><strong>' + esc(i.lengkap) + '</strong><span class="lencana ' + (jt.sedang ? 'l-publish' : 'l-biasa') + '">' + ikon('jam') + jt.kapan + '</span></span>' + ikon('kanan', 'ujung') + '</a>'); }
    return a.length ? '<div class="grid2 pintasan">' + a.join('') + '</div>' : '';
  }
  h.html = '<section class="sambut"><div><h1>Mau belajar apa hari ini?</h1><p>Pilih kelasmu, lalu langsung baca. Tanpa akun, tanpa unduhan.</p></div>' + LUKIS + '</section>' +
    (pilih ? '<section class="kartu lanjut"><div><small>Lanjutkan</small><b>' + esc(p.kelas[pilih].nama) + '</b></div><a class="tbl utama" href="#/kelas/' + pilih + '">Buka kelas</a></section>' : '') + pintas() +
    Object.keys(grup).map(function (j) {
      return '<section><h2 class="judul-bagian">' + esc(j) + '</h2><div class="grid3">' + grup[j].map(function (k) {
        var m = p.mapelDari(k.id), no = (k.nama.match(/\d+/) || [k.nama.slice(0, 2)])[0];
        return '<a class="kartu kelas' + (k.id === pilih ? ' dipilih' : '') + '" href="#/kelas/' + k.id + '"' + (k.id === pilih ? ' aria-current="true"' : '') + '><span class="kelas-atas"><b class="angka" aria-hidden="true">' + esc(no) + '</b>' + m.map(function (x) { return '<span class="mini w-' + x.warna + '">' + ikon(x.ikon) + '</span>'; }).join('') + '</span><strong>' + esc(k.nama) + '</strong><small>' + esc(m.map(function (x) { return x.nama; }).join(', ') || 'Belum ada mapel') + '</small>' + ikon(k.id === pilih ? 'cekbulat' : 'kanan', 'ujung') + '</a>';
      }).join('') + '</div></section>';
    }).join('') + (p.semuaKelas.length ? '' : kosong({ ikon: 'buku', judul: 'Belum ada kelas', isi: 'Guru belum menyiapkan kelas. Coba lagi nanti.' })) +
    '<p class="kaki"><a href="#/guru">Masuk guru</a></p>';
  return h;
};

/* ───────────── Mapel dalam kelas ───────────── */
Halaman.kelas = function (id) { if (Siswa.peta && Siswa.peta.kelas[id]) Kelas.pilih(id); return Halaman.mapel(id); };
Halaman.mapel = function (idKelas) {
  var h = { mode: 'siswa', nav: 'mapel', judul: 'Mapel' }, t = tungguPeta('daftar'); if (t) return Object.assign(h, t);
  var p = Siswa.peta, k = p.kelas[idKelas || Kelas.id()];
  if (!k) return pilihKelasDulu(h, 'Mapel tiap kelas berbeda.');
  var br = p.materiKelas(k.id).filter(function (m) { return baru(m.rev); }).sort(function (a, b) { return a.rev < b.rev ? 1 : -1; }).slice(0, 5);
  var tk = p.tugasKelas(k.id).filter(function (t) { return !lewat(t.tenggat); });
  function ringkas(m) { var b = p.materiMapel(m.id).length, t = p.tugasDari(m.id).filter(function (x) { return !lewat(x.tenggat); }).length; return b || t ? b + ' materi' + (t ? ', ' + t + ' tugas' : '') : 'Segera hadir'; }
  h.judul = k.nama;
  h.html = remah([['Beranda', '#/'], [k.nama]]) + '<div class="judul-hal"><h1>' + esc(k.nama) + '</h1><a class="tbl" href="#/">' + ikon('tukar') + 'Ganti kelas</a></div><div class="grid3">' +
    p.mapelDari(k.id).map(function (m) {
      return '<a class="kartu mapel w-' + m.warna + '" href="#/mapel/' + m.id + '">' + ikonMapel(m, 1) + '<span><strong>' + esc(m.nama) + '</strong><small>' + ringkas(m) + '</small></span>' + ikon('kanan', 'ujung') + '</a>';
    }).join('') + '</div>' +
    (tk.length ? '<div class="judul-baris"><h2 class="judul-bagian">Tugas terdekat</h2><a href="#/tugas">Semua tugas (' + tk.length + ')</a></div><div class="tumpuk">' + tk.slice(0, 3).map(function (t) { return barisTugas(t, p); }).join('') + '</div>' : '') +
    (br.length ? '<h2 class="judul-bagian">Baru diperbarui</h2><div class="tumpuk">' + br.map(function (m) {
      var mp = p.jalur(m).mapel; return '<a class="kartu baris baru" href="#/materi/' + m.id + '"><span class="mini w-' + mp.warna + '" title="' + esc(mp.nama) + '">' + ikon(mp.ikon) + '</span><strong>' + esc(m.judul) + '</strong><small>' + lalu(m.rev) + '</small>' + lencanaBaru() + '</a>';
    }).join('') + '</div>' : '');
  h.pasang = function () { Isi.duluan(tk.slice(0, 3).concat(br)); };
  return h;
};

/* ───────────── Daftar bab ───────────── */
var _babBuka = {};
Halaman.bab = function (id, tab) {
  var h = { mode: 'siswa', nav: 'mapel', judul: 'Daftar bab' }, t = tungguPeta('daftar'); if (t) return Object.assign(h, t);
  var p = Siswa.peta, m = p.mapel[id]; if (!m) { h.html = tidakAda('Mapel ini sudah tidak ada.'); return h; }
  var k = p.kelas[m.kelas], bab = p.babDari(id), buka = _babBuka[id] = _babBuka[id] || (bab[0] ? [bab[0].id] : []);
  var ts = p.tugasDari(id), nt = ts.filter(function (t) { return !lewat(t.tenggat); }).length, dasar = '#/mapel/' + id;
  h.judul = (tab ? 'Tugas ' : '') + m.nama + ' ' + k.nama;
  h.html = remah([[k.nama, '#/kelas/' + k.id], [m.nama]]) + '<header class="kepala-mapel w-' + m.warna + '">' + ikonMapel(m, 1) + '<div><h1>' + esc(m.nama) + '</h1><p>' + esc(k.nama) + '</p></div></header>' +
    '<nav class="tab-dua" aria-label="Isi mapel"><a href="' + dasar + '" data-ganti="1" data-k="tab-m"' + (tab ? '' : ' aria-current="page"') + '>' + ikon('mapel') + 'Materi<b>' + p.materiMapel(id).length + '</b></a><a href="' + dasar + '/tugas" data-ganti="1" data-k="tab-t"' + (tab ? ' aria-current="page"' : '') + '>' + ikon('tugas') + 'Tugas<b>' + nt + '</b></a></nav>' +
    (tab ? (ts.length ? daftarTugas(ts, p, true) : kosong({ ikon: 'tugas', judul: 'Belum ada tugas', isi: 'Tugas ' + m.nama + ' untuk ' + k.nama + ' akan muncul di sini.' })) :
    bab.length ? bab.map(function (b, i) {
      var ms = p.materiDari(b.id);
      return '<details class="kartu bab w-' + m.warna + '" data-bab="' + b.id + '"' + (buka.indexOf(b.id) >= 0 ? ' open' : '') + '><summary><h2>Bab ' + (i + 1) + ' ' + esc(b.judul) + '</h2><span class="lencana">' + ms.length + ' materi</span>' + ikon('bawah', 'ujung') + '</summary><ol>' +
        ms.map(function (x, n) { return '<li><a href="#/materi/' + x.id + '"><span class="no">' + (n + 1) + '</span><span class="tk"><strong>' + esc(x.judul) + '</strong>' + (baru(x.rev) ? lencanaBaru() : '') + (x.ringkasan ? '<small>' + esc(x.ringkasan) + '</small>' : '') + '</span>' + ikon('kanan', 'ujung') + '</a></li>'; }).join('') + '</ol></details>';
    }).join('') : kosong({ ikon: m.ikon, judul: 'Belum ada materi', isi: 'Materi ' + m.nama + ' untuk ' + k.nama + ' sedang disiapkan guru.', tombol: '<a class="tbl" href="#/kelas/' + k.id + '">Lihat mapel lain</a>' }));
  h.pasang = function (el) {
    if (tab) Isi.duluan(ts.slice(0, 4));
    $$('details', el).forEach(function (d) {
      if (d.open) Isi.duluan(p.materiDari(d.dataset.bab));
      d.addEventListener('toggle', function () { var i = buka.indexOf(d.dataset.bab); if (d.open) { if (i < 0) buka.push(d.dataset.bab); Isi.duluan(p.materiDari(d.dataset.bab)); } else if (i >= 0) buka.splice(i, 1); });
    });
    if (bab.length) saatSenggang(function () { Md.muat('').catch(function () { }); });
  };
  return h;
};
function tidakAda(teks) { return kosong({ ikon: 'cari', judul: 'Tidak ditemukan', isi: teks, tombol: '<a class="tbl utama" href="#/">Ke Beranda</a>' }); }

/* ───────────── Cari ───────────── */
var _cari = { q: '', mapel: '' };
Halaman.cari = function () {
  var h = { mode: 'siswa', nav: 'cari', judul: 'Cari materi' }, t = tungguPeta('daftar'); if (t) return Object.assign(h, t);
  var p = Siswa.peta, k = p.kelas[Kelas.id()]; if (!k) return pilihKelasDulu(h, 'Pencarian berjalan di dalam satu kelas.');
  var mapel = p.mapelDari(k.id); if (!mapel.some(function (m) { return m.id === _cari.mapel; })) _cari.mapel = '';
  h.html = '<div class="judul-hal kiri"><h1>Cari Materi</h1><a class="lencana l-kelas" href="#/">' + esc(k.nama) + '</a></div><p class="ket-hal">Temukan judul materi di ' + esc(k.nama) + '.</p>' +
    '<div class="cari-besar">' + ikon('cari') + '<input id="kotakCari" type="search" enterkeyhint="search" autocomplete="off" maxlength="80" placeholder="Cari judul materi" aria-label="Cari judul materi di ' + esc(k.nama) + '" value="' + esc(_cari.q) + '"><button type="button" class="ikon-tbl" data-aksi="bersihCari" aria-label="Hapus pencarian">' + ikon('silang') + '</button></div>' +
    '<div class="saring" role="group" aria-label="Saring mapel">' + [{ id: '', nama: 'Semua' }].concat(mapel).map(function (m) { return '<button type="button" data-aksi="saringCari" data-id="' + m.id + '" aria-pressed="' + (m.id === _cari.mapel) + '">' + esc(m.nama) + '</button>'; }).join('') + '</div><div id="hasilCari" aria-live="polite"></div>';
  function hasil() {
    var q = _cari.q.trim().toLowerCase(), kata = q.split(/\s+/).filter(Boolean), daftar = p.materiKelas(k.id).filter(function (m) { var j = m.judul.toLowerCase(); return (!_cari.mapel || p.jalur(m).mapel.id === _cari.mapel) && kata.every(function (w) { return j.indexOf(w) >= 0; }); });
    var el = $('#hasilCari'); if (!el) return; $('.cari-besar').classList.toggle('terisi', !!_cari.q);
    el.innerHTML = daftar.length ? '<p class="ket-hal">' + (q ? 'Menampilkan ' + daftar.length + ' hasil untuk “' + esc(_cari.q.trim()) + '”' : 'Semua materi (' + daftar.length + ')') + '</p><div class="tumpuk">' + daftar.slice(0, 60).map(function (m) {
      var j = p.jalur(m); return '<a class="kartu baris hasil" href="#/materi/' + m.id + '"><span class="mini besar w-' + j.mapel.warna + '">' + ikon(j.mapel.ikon) + '</span><span class="tk"><strong>' + sorot(m.judul, kata) + '</strong><small><b class="w-' + j.mapel.warna + '">' + esc(j.mapel.nama) + '</b> · ' + esc(j.bab.judul) + '</small></span>' + ikon('kanan', 'ujung') + '</a>';
    }).join('') + '</div>' : kosong({ ikon: 'cari', judul: 'Materi tidak ditemukan', isi: q ? 'Coba kata yang lebih pendek atau periksa ejaannya.' : 'Belum ada materi yang terbit di sini.', tombol: '<a class="tbl" href="#/mapel">Lihat semua mapel</a>' });
    if (q && daftar.length <= 3) Isi.duluan(daftar);
  }
  h.pasang = function (el, diam) {
    hasil(); var i = $('#kotakCari'); if (!diam && matchMedia('(hover: hover)').matches) i.focus({ preventScroll: true });
    i.addEventListener('input', function () { _cari.q = i.value; hasil(); });
  };
  h.hasil = hasil; return h;
};
function sorot(s, kata) {
  if (!kata.length) return esc(s);
  return s.split(new RegExp('(' + kata.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'ig')).map(function (x, i) { return i % 2 ? '<mark>' + esc(x) + '</mark>' : esc(x); }).join('');
}

/* ───────────── Halaman materi ───────────── */
var _gagalIsi = {}, _tunggu = {};
Halaman.materi = function (id) { return bacaan('materi', id); };
Halaman.bacaTugas = function (id) { return bacaan('tugas', id); };
function bacaan(jenis, id) {
  var tugas = jenis === 'tugas', sebut = tugas ? 'Tugas' : 'Materi';
  var h = { mode: 'siswa', nav: tugas ? 'tugas' : 'mapel', judul: sebut, kepala: { href: tugas ? '#/tugas' : '#/mapel', teks: sebut } }, t = tungguPeta('materi'); if (t) return Object.assign(h, t);
  var p = Siswa.peta, m = p[jenis][id];
  if (!m) { h.html = tidakAda(sebut + ' ini tidak ditemukan atau sedang ditarik oleh guru.'); if (Siswa.t && Date.now() - Siswa.t > 5000) Siswa.segarkan(0); return h; }
  var j = p.jalur(m), no = tugas ? 0 : p.babDari(j.mapel.id).indexOf(j.bab) + 1, urut = tugas ? [] : p.materiMapel(j.mapel.id), i = urut.indexOf(m), seb = urut[i - 1], ber = urut[i + 1];
  if (!Kelas.id()) Kelas.pilih(j.kelas.id);
  if (!tugas && _babBuka[j.mapel.id] && _babBuka[j.mapel.id].indexOf(j.bab.id) < 0) _babBuka[j.mapel.id].push(j.bab.id);
  h.judul = m.judul; h.kepala = tugas ? { href: '#/tugas', teks: 'Tugas ' + j.mapel.nama } : { href: '#/mapel/' + j.mapel.id, teks: 'Bab ' + no + ' ' + j.bab.judul };
  var data = Isi.ada(id), tepat = data && data.rev >= m.rev, gagal = _gagalIsi[id];
  function tetangga(x, ke) { return x ? '<a class="kartu tetangga ' + ke + '" href="#/materi/' + x.id + '"><small>' + (ke === 'maju' ? 'Berikutnya' : 'Sebelumnya') + '</small><strong>' + esc(x.judul) + '</strong>' + ikon(ke) + '</a>' : '<span></span>'; }
  if (!tepat && !gagal && _tunggu[id] !== m.rev) {                                       // belum punya versi terbaru → ambil; versi lama (bila ada) tetap terbaca
    var lamaAda = !!data; _tunggu[id] = m.rev;
    Isi.ambil(id).then(function (d) { _ramai = false; if (d.rev !== m.rev) Siswa.segarkan(0); if (Router.kini.id === id) { Router.segarkan(true); if (lamaAda) pesan(sebut + ' ini baru saja diperbarui guru', 'info'); } },
      function (e) { _ramai = false; delete _tunggu[id]; if (e.code === 'TIDAK_ADA') Siswa.segarkan(0); if (lamaAda) return; _gagalIsi[id] = e; if (Router.kini.id === id) Router.segarkan(true); });
  }
  h.id = id; h.rev = m.rev;
  if (gagal) { h.html = layarGagal(gagal); return h; }
  if (!data) { h.html = _ramai ? layarGagal(null) : kerangka('materi'); return h; }
  if (!Md.siap(data.isi)) { h.html = kerangka('materi'); Md.muat(data.isi).then(function () { if (Router.kini.id === id) Router.segarkan(true); }, function (e) { _gagalIsi[id] = e; if (Router.kini.id === id) Router.segarkan(true); }); return h; }
  h.html = '<div class="baca"><article>' + remah([[j.kelas.nama, '#/kelas/' + j.kelas.id], [j.mapel.nama, '#/mapel/' + j.mapel.id + (tugas ? '/tugas' : '')], [tugas ? 'Tugas' : 'Bab ' + no]]) + '<h1>' + esc(m.judul) + '</h1><div class="meta"><a class="lencana w-' + j.mapel.warna + '" href="#/mapel/' + j.mapel.id + '">' + esc(j.mapel.nama) + '</a><span>Diperbarui ' + tgl(m.rev) + '</span>' + (baru(m.rev) && !tugas ? lencanaBaru() : '') + '</div>' + (tugas ? kotakTenggat(m.tenggat) : '') + '<div id="tempatIsi"></div>' +
    '<div class="akhir"><button type="button" class="tbl" data-aksi="bagikan">' + ikon('bagikan') + 'Bagikan ke WhatsApp</button></div>' + (tugas ? '' : '<nav class="grid2 pindah" aria-label="Materi lain">' + tetangga(seb, 'mundur') + tetangga(ber, 'maju') + '</nav>') + '</article><aside class="daftar-isi" hidden><b>Di halaman ini</b></aside></div>';
  h.pasang = function (el) {
    var isi = Md.buat(data.isi); $('#tempatIsi', el).replaceWith(isi);
    if (!isi.childNodes.length) isi.innerHTML = '<p>' + (tugas ? 'Guru tidak menambahkan petunjuk tertulis.' : 'Materi ini belum berisi.') + '</p>';
    var h2 = $$('h2', isi), a = $('.daftar-isi', el);
    if (h2.length > 1) {
      a.hidden = false; h2.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.dataset.aksi = 'lompat'; b.dataset.ke = x.id; var c = x.cloneNode(true); $$('.katex-mathml', c).forEach(function (k) { k.remove(); }); b.textContent = c.textContent; a.appendChild(b); });
      if (window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) $$('button', a).forEach(function (b) { b.classList.toggle('aktif', b.dataset.ke === e.target.id); }); }); }, { rootMargin: '-10% 0px -70% 0px' }); h2.forEach(function (x) { io.observe(x); }); h.tutup = function () { io.disconnect(); }; }
      $('button', a).classList.add('aktif');
    }
    Isi.duluan([ber, seb]);
  };
  h.sama = function () { var n = Siswa.peta[jenis][id]; return !!(tepat && n && n.rev === m.rev && n.judul === m.judul); };   // segarkan diam: jangan ganggu yang sedang membaca
  return h;
}

/* ───────────── Tugas ───────────── */
var _tugas = { mapel: '' };
Halaman.tugas = function () {
  var h = { mode: 'siswa', nav: 'tugas', judul: 'Tugas' }, t = tungguPeta('daftar'); if (t) return Object.assign(h, t);
  var p = Siswa.peta, k = p.kelas[Kelas.id()]; if (!k) return pilihKelasDulu(h, 'Tugas tiap kelas berbeda.');
  var mapel = p.mapelDari(k.id); if (!mapel.some(function (m) { return m.id === _tugas.mapel; })) _tugas.mapel = '';
  var ts = p.tugasKelas(k.id).filter(function (x) { return !_tugas.mapel || x.mapel === _tugas.mapel; });
  h.html = '<div class="judul-hal kiri"><h1>Tugas</h1><a class="lencana l-kelas" href="#/">' + esc(k.nama) + '</a></div><p class="ket-hal">Diurutkan dari tenggat yang paling dekat.</p>' + (mapel.length > 1 ? saringan('saringTugas', mapel, _tugas.mapel) : '') +
    (ts.length ? daftarTugas(ts, p) : kosong({ ikon: 'tugas', judul: 'Belum ada tugas', isi: 'Tugas untuk ' + (_tugas.mapel ? p.mapel[_tugas.mapel].nama + ' ' : '') + k.nama + ' akan muncul di sini.', tombol: '<a class="tbl" href="#/mapel">Baca materi</a>' }));
  h.pasang = function () { Isi.duluan(ts.slice(0, 5)); };
  return h;
};

/* ───────────── Jadwal guru ───────────── */
Halaman.jadwal = function () {
  var h = { mode: 'siswa', nav: 'jadwal', judul: 'Jadwal Guru' }, t = tungguPeta('daftar'); if (t) return Object.assign(h, t);
  var p = Siswa.peta, semua = p.semuaJadwal, ada = {}; semua.forEach(function (j) { ada[j.jenis ? 'kegiatan' : p.mapel[j.mapel].kelas] = 1; });
  if (!semua.length) { h.html = '<h1>Jadwal Guru</h1><p class="ket-hal"></p>' + kosong({ ikon: 'jadwal', judul: 'Jadwal belum diisi', isi: 'Jadwal guru akan muncul di sini.' }); return h; }
  if (!ada[_jadwal.kelas]) _jadwal.kelas = '';
  var pilihan = p.semuaKelas.filter(function (k) { return ada[k.id]; }).map(function (k) { return [k.id, k.nama]; }); if (ada.kegiatan) pilihan.push(['kegiatan', 'Kegiatan saja']);
  var js = semua.filter(function (j) { return !_jadwal.kelas || (j.jenis ? 'kegiatan' : p.mapel[j.mapel].kelas) === _jadwal.kelas; }), dekat = jadwalTerdekat(js, p), i = dekat && infoJadwal(dekat.j, p);
  h.html = '<div class="judul-hal kepala-jadwal"><h1>Jadwal Guru</h1>' + (pilihan.length > 1 ? '<select id="jKelas" aria-label="Tampilkan jadwal">' + [['', 'Semua']].concat(pilihan).map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === _jadwal.kelas ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>' : '') + '</div>' +
    (dekat ? '<section class="kartu dekat w-' + i.warna + '"><span class="kotak-ikon besar">' + ikon(dekat.j.jenis ? i.ikon : 'jadwal') + '</span><div><small>' + dekat.label + '</small><b>' + esc(i.lengkap) + '</b>' + (dekat.j.tempat ? '<small>' + esc(dekat.j.tempat) + '</small>' : '') + '</div><span class="lencana ' + (dekat.sedang ? 'l-publish' : 'l-biasa') + '">' + ikon('jam') + dekat.kapan + '</span></section>' : '') + papanJadwal(js, p);
  h.pasang = function (el) { var x = $('#jKelas', el); if (x) x.addEventListener('change', function () { _jadwal.kelas = x.value; Router.tampil(true); }); };
  return h;
};
