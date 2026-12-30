/* guru.js — halaman guru. Diunduh hanya saat alamat #/guru dibuka.
   Perubahan struktur dan status langsung terlihat di layar, server menyusul di latar.
   Bila server menolak, layar kembali ke data terakhir yang benar-benar tersimpan. */
'use strict';
var Guru = {
  peta: null, v: '', t: 0, dasar: null, janji: null, antre: 0, rantai: Promise.resolve(),
  token: function () { var s = SS.get('st_sesi'); if (s && s.habis > Date.now()) { API.token = s.token; return s.token; } if (s) SS.del('st_sesi'); API.token = ''; return ''; },
  simpanSesi: function (d) { SS.set('st_sesi', { token: d.token, habis: d.habis }); API.token = d.token; if (d.perangkat) LS.set('st_perangkat', d.perangkat); this.ingatkan(); },
  ingatkan: function () {
    clearTimeout(this._w); var s = SS.get('st_sesi'); if (!s) return; var sisa = s.habis - Date.now() - 6e5;
    if (sisa > 0) this._w = setTimeout(function () { pesan('Sesi berakhir 10 menit lagi. Simpan pekerjaan Anda.', 'awas'); }, sisa);
  },
  masuk: function (sandi) {
    var s = this; return API.tulis('auth.login', { sandi: sandi, perangkat: LS.get('st_perangkat', '') }, [['guru.peta', {}]]).then(function (r) { s.simpanSesi(r.data); if (r.sesudah[0] && r.sesudah[0].ok) s.terima(r.sesudah[0].data); });
  },
  keluar: function () { SS.del('st_sesi'); SS.del('st_guru'); API.token = ''; this.peta = this.dasar = null; this.v = ''; clearTimeout(this._w); },
  pakai: function (d) { this.peta = new Peta(d); },
  terima: function (r) {
    this.t = Date.now(); if (r.sama && this.dasar) return false;
    var beda = this.v !== r.v; this.v = r.v; this.dasar = JSON.stringify(r.peta); if (!this.antre) this.pakai(r.peta); SS.set('st_guru', { v: r.v, peta: r.peta }); return beda;
  },
  ambil: function () {
    var s = this; if (this.janji) return this.janji;
    return this.janji = API.baca('guru.peta', { v: this.v }).then(function (r) { s.janji = null; return s.antre ? false : s.terima(r); }, function (e) { s.janji = null; throw e; });
  },
  segarkan: function (umur) { if (this.antre || Date.now() - this.t < (umur === undefined ? 30000 : umur)) return; this.ambil().then(function (b) { if (b) Router.segarkan(); }).catch(function (e) { if (e.code === 'PERLU_LOGIN') Guru.habis(); }); },
  habis: function () { SS.del('st_sesi'); API.token = ''; if (Router.kini.mode === 'guru') { pesan('Sesi berakhir. Masuk lagi untuk melanjutkan.', 'awas'); Router.ke('#/guru', true); } },
  /* Aksi tulis yang sesinya habis: minta sandi di tempat, lalu ulangi. Tulisan di editor tidak hilang. */
  tulis: function (aksi, p, sesudah) {
    var s = this; this.token();
    return API.tulis(aksi, p, sesudah).catch(function (e) {
      if (/Aksi tidak dikenal/.test(e.message)) e.message = 'Backend di Apps Script belum versi ' + VERSI_BACKEND + '. Perbarui kodenya, lalu Deploy sebagai Versi baru.';
      if (e.code !== 'PERLU_LOGIN') throw e;
      return dialogMasuk().then(function (ok) { if (!ok) throw e; return API.tulis(aksi, p, sesudah); });
    });
  },
  /* Ubah layar SEKARANG, kirim ke server berurutan di latar. */
  langsung: function (aksi, p, ubah) {
    var s = this; ubah(this.peta.d); this.pakai(this.peta.d); this.antre++; Siswa.t = 0; Router.segarkan();
    this.rantai = this.rantai.then(function () { return s.tulis(aksi, p, s.antre === 1 ? [['guru.peta', {}]] : null); }).then(function (r) {
      s.antre--; var q = r.sesudah[0]; if (!s.antre) { if (q && q.ok) { if (s.terima(q.data)) Router.segarkan(); } else s.segarkan(0); }
    }, function (e) {
      s.antre--; pesan(e.message || 'Gagal menyimpan. Coba lagi.', 'galat'); s.v = ''; if (!s.antre) { s.pakai(JSON.parse(s.dasar)); Router.segarkan(); s.segarkan(0); }
    });
    return this.rantai;
  }
};
(function () { var g = SS.get('st_guru'); if (Guru.token() && g) { Guru.v = g.v; Guru.dasar = JSON.stringify(g.peta); Guru.pakai(g.peta); } Guru.ingatkan(); })();
window.addEventListener('beforeunload', function (e) { if (Guru.antre) { e.preventDefault(); e.returnValue = ''; } });

function wajibMasuk() { if (Guru.token()) return true; setTimeout(function () { Router.ke('#/guru', true); }, 0); return false; }
var _gagalGuru = null;
function tungguGuru(h) {
  if (Guru.peta) return null;
  if (_gagalGuru) { h.html = layarGagal(_gagalGuru); _gagalGuru = null; return h; }
  if (!Guru.janji) Guru.ambil().then(function () { Router.segarkan(true); }, function (e) { if (e.code === 'PERLU_LOGIN') return Guru.habis(); _gagalGuru = e; Router.segarkan(true); });
  h.html = kerangka('daftar'); return h;
}
function galatIsian(form, kolom, teks) {
  $$('.salah', form).forEach(function (x) { x.classList.remove('salah'); }); $$('.galat-isian', form).forEach(function (x) { x.innerHTML = ''; });
  if (!kolom) return; var i = form.querySelector('[name="' + kolom + '"]'); if (!i) return pesan(teks, 'galat');
  var w = i.closest('.isian,.pilihan,.ed-judul,.ed-tulis') || i.parentNode; w.classList.add('salah'); var g = $('.galat-isian', w) || form.querySelector('.galat-isian'); if (g) g.innerHTML = ikon('galat') + esc(teks); i.focus();
}
function sibuk(b, teks) { var lama = b.innerHTML; b.disabled = true; b.textContent = teks; return function () { b.disabled = false; b.innerHTML = lama; }; }

/* ───────────── Login ───────────── */
function isianSandi(nama, label, auto) { return '<label class="isian"><span>' + label + '</span><span class="sandi"><input type="password" name="' + nama + '" autocomplete="' + auto + '" maxlength="100" required><button type="button" class="ikon-tbl" data-aksi="lihatSandi" aria-label="Tampilkan kata sandi">' + ikon('mata') + '</button></span><span class="galat-isian" role="alert"></span></label>'; }
function pasangLogin(f, selesai) {
  function kunci(detik) { var t = Date.now() + detik * 1000, b = $('[type=submit]', f), c = $('.catatan', f); (function hitung() { if (!f.isConnected) return; var s = Math.ceil((t - Date.now()) / 1000); b.disabled = s > 0; c.hidden = s <= 0; if (s > 0) { $('span', c).textContent = 'Terlalu banyak percobaan. Coba lagi dalam ' + (s > 60 ? Math.ceil(s / 60) + ' menit.' : s + ' detik.'); setTimeout(hitung, 1000); } })(); }
  f.addEventListener('submit', function (e) {
    e.preventDefault(); galatIsian(f); if (!f.sandi.value) return galatIsian(f, 'sandi', 'Kata sandi wajib diisi'); var beres = sibuk($('[type=submit]', f), 'Memeriksa…');
    Guru.masuk(f.sandi.value).then(function () { beres(); selesai(); }, function (er) { beres(); if (er.code === 'TERKUNCI') { f.sandi.value = ''; kunci(er.isi.detik || 900); } else { galatIsian(f, 'sandi', er.message); f.sandi.select(); } });
  });
}
var ISI_LOGIN = isianSandi('sandi', 'Kata sandi', 'current-password') + '<div class="catatan" hidden>' + ikon('jam') + '<span></span></div>';
Halaman.login = function () {
  if (Guru.token()) { setTimeout(function () { Router.ke('#/guru/materi', true); }, 0); return null; }
  return {
    mode: 'polos', judul: 'Masuk guru', segarkan: function () { },
    html: '<div class="login"><form class="kartu" novalidate><div class="merek"><span>' + ikon('toga') + '</span><b>SainsTika</b></div><h1>Masuk Guru</h1>' + ISI_LOGIN + '<button type="submit" class="tbl utama lebar">Masuk</button>' + (API.contoh() ? '<p class="catatan">' + ikon('info') + '<span>Mode contoh: sandi apa pun diterima.</span></p>' : '') + '<a class="balik" href="#/">Kembali ke halaman siswa</a></form></div>',
    pasang: function (el) { var f = $('form', el); pasangLogin(f, function () { Router.ke('#/guru/materi', true); }); f.sandi.focus(); saatSenggang(function () { Md.muat('$').catch(function () { }); }); }
  };
};
function dialogMasuk() {
  return dialog('<h2>Sesi berakhir</h2><p>Masukkan kata sandi untuk melanjutkan. Tulisan Anda tidak hilang.</p><form novalidate>' + ISI_LOGIN + '<div class="dialog-aksi"><button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama">Masuk</button></div></form>', function (d) { var f = $('form', d); pasangLogin(f, function () { d.tutup('ya'); }); f.sandi.focus(); });
}

/* ───────────── Daftar materi dan daftar tugas ───────────── */
var JENIS = {
  materi: { nama: 'Materi', nav: 'guruMateri', daftar: '#/guru/materi', tulis: '#/guru/tulis', baru: 'Tulis materi', lihat: '#/materi/', cad: 'st_cad_baru', awal: 'Tulis materi pertama, simpan sebagai draft, lalu terbitkan saat siap.' },
  tugas: { nama: 'Tugas', nav: 'guruTugas', daftar: '#/guru/tugas', tulis: '#/guru/tulis-tugas', baru: 'Buat tugas', lihat: '#/tugas/', cad: 'st_cad_baru_tugas', awal: 'Pilih kelas dan mapel, tulis petunjuknya, lalu terbitkan. Siswa langsung melihatnya di menu Tugas.' }
};
function saringKosong() { return { q: '', kelas: '', mapel: '', status: '', hal: 1 }; }
var SARING = { materi: saringKosong(), tugas: saringKosong() }, S = SARING.materi, PER = 10;
function opsi(daftar, pilih, kosongTeks) { return '<option value="">' + kosongTeks + '</option>' + daftar.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === pilih ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
function lencanaStatus(s) { return s === 'publish' ? '<span class="lencana l-publish">' + ikon('cek') + 'Terbit</span>' : '<span class="lencana l-draft">' + ikon('pensil') + 'Draft</span>'; }
Halaman.guruMateri = function () { return daftarGuru('materi'); };
Halaman.guruTugas = function () { return daftarGuru('tugas'); };
function daftarGuru(jenis) {
  var J = JENIS[jenis], tugas = jenis === 'tugas'; if (!wajibMasuk()) return null; var h = { mode: 'guru', nav: J.nav, judul: J.nama, jenis: jenis }; if (tungguGuru(h)) return h;
  var p = Guru.peta, semuaIsi = p.d[jenis]; S = SARING[jenis];
  /* Mapel disaring per nama agar "Matematika" cukup muncul sekali untuk semua kelas. */
  function namaMapel() { var n = {}; p.d.mapel.forEach(function (m) { if (!S.kelas || m.kelas === S.kelas) n[m.nama] = 1; }); return Object.keys(n).sort(); }
  h.html = '<div class="judul-hal"><h1>' + J.nama + '</h1><a class="tbl utama" href="' + J.tulis + '">' + ikon('tambah') + J.baru + '</a></div><div class="kartu alat-saring"><div class="cari-kecil">' + ikon('cari') + '<input type="search" id="gCari" placeholder="Cari judul" aria-label="Cari judul" value="' + esc(S.q) + '"></div>' +
    '<select id="gKelas" aria-label="Kelas"></select><select id="gMapel" aria-label="Mapel"></select><select id="gStatus" aria-label="Status">' + opsi([['publish', 'Terbit'], ['draft', 'Draft']], S.status, semua('status')) + '</select><button type="button" class="tbl" data-aksi="aturUlang">Atur ulang</button></div><div id="gDaftar"></div>';
  function semua(t) { return innerWidth < 640 ? t.charAt(0).toUpperCase() + t.slice(1) : 'Semua ' + t; }
  function daftar() {
    $('#gKelas').innerHTML = opsi(p.semuaKelas.map(function (k) { return [k.id, k.nama]; }), S.kelas, semua('kelas'));
    var nm = namaMapel(); if (nm.indexOf(S.mapel) < 0) S.mapel = ''; $('#gMapel').innerHTML = opsi(nm.map(function (n) { return [esc(n), n]; }), S.mapel, semua('mapel'));
    var q = S.q.trim().toLowerCase(), ada = semuaIsi.filter(function (m) { var j = p.jalur(m); return (!q || m.judul.toLowerCase().indexOf(q) >= 0) && (!S.kelas || j.kelas.id === S.kelas) && (!S.mapel || j.mapel.nama === S.mapel) && (!S.status || m.status === S.status); }).sort(tugas ? urutTugas : function (a, b) { return a.rev < b.rev ? 1 : a.rev > b.rev ? -1 : 0; });
    var n = Math.max(1, Math.ceil(ada.length / PER)); S.hal = Math.min(S.hal, n); var a = (S.hal - 1) * PER, el = $('#gDaftar');
    if (!semuaIsi.length) return void (el.innerHTML = kosong({ ikon: tugas ? 'tugas' : 'pensil', judul: 'Belum ada ' + jenis, isi: J.awal, tombol: '<a class="tbl utama" href="' + J.tulis + '">' + J.baru + '</a>' }));
    if (!ada.length) return void (el.innerHTML = kosong({ ikon: 'cari', judul: 'Tidak ada yang cocok', isi: 'Ubah kata pencarian atau saringannya.', tombol: '<button type="button" class="tbl" data-aksi="aturUlang">Atur ulang</button>' }));
    var no = []; for (var i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - S.hal) <= 1) no.push(i); else if (no[no.length - 1] !== 0) no.push(0);
    el.innerHTML = '<div class="kartu tabel"><table><thead><tr><th>Judul</th><th>Kelas</th><th>Mapel</th><th>' + (tugas ? 'Tenggat' : 'Bab') + '</th><th>Status</th><th>Diperbarui</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' + ada.slice(a, a + PER).map(function (m) {
      var j = p.jalur(m); return '<tr><td class="td-judul"><a href="' + J.tulis + '/' + m.id + '">' + esc(m.judul) + '</a></td><td class="td-jalur">' + esc(j.kelas.nama + ' · ' + j.mapel.nama + (tugas ? '' : ' · ' + j.bab.judul)) + (tugas ? '<br>' + lencanaTenggat(m.tenggat) : '') + '</td><td class="td-kelas">' + esc(j.kelas.nama) + '</td><td class="td-mapel"><span class="mini w-' + j.mapel.warna + '">' + ikon(j.mapel.ikon) + '</span>' + esc(j.mapel.nama) + '</td><td class="' + (tugas ? 'td-tenggat">' + lencanaTenggat(m.tenggat) : 'td-bab">' + esc(j.bab.judul)) + '</td><td class="td-status">' + lencanaStatus(m.status) + '</td><td class="td-tgl">' + tgl(m.rev, { day: 'numeric', month: 'short', year: 'numeric' }) + '</td><td class="td-aksi"><a class="ikon-tbl" href="' + J.tulis + '/' + m.id + '" aria-label="Edit ' + esc(m.judul) + '">' + ikon('pensil') + '</a><button type="button" class="ikon-tbl" data-aksi="menuMateri" data-id="' + m.id + '" data-k="menu-' + m.id + '" aria-haspopup="menu" aria-label="Aksi lain untuk ' + esc(m.judul) + '">' + ikon('titik') + '</button></td></tr>';
    }).join('') + '</tbody></table><div class="halaman"><span>Menampilkan ' + (a + 1) + ' sampai ' + Math.min(a + PER, ada.length) + ' dari ' + ada.length + ' ' + jenis + '</span>' + (n > 1 ? '<div><button type="button" data-aksi="keHal" data-n="' + (S.hal - 1) + '"' + (S.hal < 2 ? ' disabled' : '') + ' aria-label="Halaman sebelumnya">' + ikon('kiri') + '</button>' + no.map(function (x) { return x ? '<button type="button" data-aksi="keHal" data-n="' + x + '"' + (x === S.hal ? ' aria-current="page"' : '') + '>' + x + '</button>' : '<span>…</span>'; }).join('') + '<button type="button" data-aksi="keHal" data-n="' + (S.hal + 1) + '"' + (S.hal >= n ? ' disabled' : '') + ' aria-label="Halaman berikutnya">' + ikon('kanan') + '</button></div>' : '') + '</div></div>';
  }
  h.daftar = daftar;
  h.pasang = function () {
    daftar(); $('#gCari').addEventListener('input', function () { S.q = this.value; S.hal = 1; daftar(); });
    ['Kelas', 'Mapel', 'Status'].forEach(function (x) { $('#g' + x).addEventListener('change', function () { S[x.toLowerCase()] = this.value; S.hal = 1; daftar(); }); });
  };
  return h;
}
Aksi.keHal = function (b) { S.hal = +b.dataset.n; Router.kini.daftar(); };
Aksi.aturUlang = function () { S = SARING[Router.kini.jenis] = saringKosong(); Router.tampil(true); };
Aksi.menuMateri = function (b) {
  var jenis = Router.kini.jenis, J = JENIS[jenis], m = Guru.peta[jenis][b.dataset.id], r = b.getBoundingClientRect(), d = document.createElement('dialog'); d.className = 'menu-apung';
  d.innerHTML = '<button type="button" data-p="status">' + ikon(m.status === 'publish' ? 'arsip' : 'cekbulat') + (m.status === 'publish' ? 'Tarik ke draft' : 'Terbitkan') + '</button>' + (m.status === 'publish' ? '<button type="button" data-p="salin">' + ikon('tautan') + 'Salin tautan</button>' : '') + '<button type="button" class="hapus" data-p="hapus">' + ikon('sampah') + 'Hapus</button>';
  d.addEventListener('close', function () { d.remove(); });
  d.addEventListener('click', function (e) {
    var x = e.target.closest('[data-p]'); d.close(); if (!x) return;
    if (x.dataset.p === 'salin') return void salinTeks(location.href.split('#')[0] + J.lihat + m.id).then(function (ok) { pesan(ok ? 'Tautan disalin' : 'Tautan gagal disalin', ok ? 'info' : 'galat'); });
    if (x.dataset.p === 'hapus') return void hapusMateri(m, jenis);
    var s = m.status === 'publish' ? 'draft' : 'publish';
    Guru.langsung(jenis + '.status', { id: m.id, status: s }, function (dt) { dt[jenis].forEach(function (y) { if (y.id === m.id) y.status = s; }); }); pesan(J.nama + (s === 'publish' ? ' diterbitkan' : ' ditarik ke draft'));
  });
  document.body.appendChild(d); d.showModal(); var t = d.offsetHeight; d.style.left = Math.max(8, r.right - 214) + 'px'; d.style.top = (r.bottom + t + 8 > innerHeight ? r.top - t - 4 : r.bottom + 4) + 'px';
};
function hapusMateri(m, jenis) {
  return konfirmasi({ judul: 'Hapus ' + jenis + ' ini?', isi: '“' + m.judul + '” akan dihapus dan tidak bisa dibaca siswa lagi.', ya: 'Hapus', bahaya: true }).then(function (ya) {
    if (!ya) return false; LS.del('st_cad_' + m.id); Guru.langsung(jenis + '.hapus', { id: m.id }, function (d) { d[jenis] = d[jenis].filter(function (x) { return x.id !== m.id; }); }); pesan(JENIS[jenis].nama + ' dihapus'); return true;
  });
}

/* ───────────── Jadwal: mengajar dan kegiatan lain ───────────── */
var _isianJadwal = { kelas: '', mapel: '', tempat: '' };        // isian terakhir, agar mengisi satu minggu tidak mengulang dari nol
Halaman.guruJadwal = function () {
  if (!wajibMasuk()) return null; var h = { mode: 'guru', nav: 'guruJadwal', judul: 'Jadwal Saya' }; if (tungguGuru(h)) return h;
  h.html = '<div class="judul-hal"><h1>Jadwal Saya</h1><button type="button" class="tbl utama bukan-hp" data-aksi="tambahJadwal" data-hari="' + hariIni() + '">' + ikon('tambah') + 'Tambah jadwal</button></div><p class="ket-hal">Berulang setiap minggu dan terlihat oleh siswa. Klik jadwal untuk mengubahnya.</p>' + papanJadwal(Guru.peta.semuaJadwal, Guru.peta, true);
  return h;
};
function jadwalSenin(tipe) { return Guru.peta.semuaJadwal.filter(function (j) { return j.hari === 1 && j.tipe === tipe; }); }
function lawanTipe(t) { return t === 'biasa' ? 'upacara' : 'biasa'; }
function tombolHari(n, tipe) {
  var l = lawanTipe(tipe), ini = n === 1 ? jadwalSenin(tipe).length : 0, lain = n === 1 ? jadwalSenin(l).length : 0, umum = n === 1 ? jadwalSenin('').length : 0;
  function tbl(aksi, ik, teks) { return '<button type="button" class="tbl tambah" ' + aksi + '>' + ikon(ik) + '<span>' + teks + '</span></button>'; }
  return (umum && !ini && !lain ? tbl('data-aksi="salinSenin" data-id=""', 'salin', 'Bedakan jam dua tipe Senin') : !ini && lain ? tbl('data-aksi="salinSenin" data-id="' + tipe + '"', 'salin', 'Salin dari Senin ' + (l === 'biasa' ? 'tanpa upacara' : 'upacara')) : '') +
    '<button type="button" class="tbl tambah" data-aksi="tambahJadwal" data-hari="' + n + '" data-k="h-' + n + '" aria-label="Tambah jadwal ' + NAMA_HARI[n] + '">' + ikon('tambah') + 'Tambah</button>';
}
/* Satu pintu untuk menambah, mengubah, dan menghapus beberapa jadwal sekaligus. */
function kirimJadwal(daftar, hapus, teks) {
  Guru.langsung('jadwal.kelola', { hapus: hapus, daftar: daftar.map(function (j) { var q = Object.assign({}, j, { id_mapel: j.mapel }); delete q.mapel; return q; }) }, function (dt) {
    dt.jadwal = dt.jadwal.filter(function (j) { return hapus.indexOf(j.id) < 0; });
    daftar.forEach(function (j) { var y = Object.assign({}, j); delete y.baru; var ada = dt.jadwal.filter(function (z) { return z.id === j.id; })[0]; if (ada) Object.assign(ada, y); else dt.jadwal.push(y); });
  }); pesan(teks);
}
Aksi.pakaiSenin = function (b) { var t = b.dataset.id; _jadwal.tipe = ''; Guru.langsung('jadwal.senin', { tipe: t }, function (d) { d.senin = t; }); pesan('Senin ' + TIPE_SENIN[t].toLowerCase() + ' berlaku mulai sekarang'); };
/* Membuat tipe Senin yang satunya dari jadwal yang sudah ada, jamnya digeser sekaligus.
   data-id berisi tipe tujuan. Kosong berarti jadwal Senin yang ada belum bertipe: jadwal itu ikut diberi tipe. */
Aksi.salinSenin = function (b) {
  var tujuan = b.dataset.id, asal = jadwalSenin(tujuan ? lawanTipe(tujuan) : '');
  function menit(t) { return +t.slice(0, 2) * 60 + +t.slice(3); }
  var u = asal.filter(function (j) { return j.jenis === 'upacara' && j.selesai; })[0], lama = u ? menit(u.selesai) - menit(u.mulai) : 45;
  function pilihTipe(t) { return '<label><input type="radio" name="asli" value="' + t + '"' + (t === 'upacara' ? ' checked' : '') + '>' + TIPE_SENIN[t] + '</label>'; }
  dialog('<h2>' + (tujuan ? 'Salin ke Senin ' + TIPE_SENIN[tujuan].toLowerCase() : 'Bedakan dua tipe Senin') + '</h2><form novalidate class="form-jadwal">' +
    (tujuan ? '' : '<fieldset class="pilihan"><legend>Jadwal Senin yang sekarang untuk</legend>' + pilihTipe('upacara') + pilihTipe('biasa') + '</fieldset>') +
    '<div class="dua"><label class="isian"><span id="sLabel"></span><select name="arah"><option value="-1">Lebih awal</option><option value="1">Lebih lambat</option><option value="0">Tetap sama</option></select></label><label class="isian"><span>Menit</span><input type="number" name="menit" min="0" max="300" step="5" inputmode="numeric" value="' + lama + '"><span class="galat-isian" role="alert"></span></label></div><p class="catatan">' + ikon('info') + '<span id="sContoh"></span></p>' +
    '<div class="dialog-aksi"><button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama">' + (tujuan ? 'Salin' : 'Simpan') + '</button></div></form>', function (d) {
    var f = $('form', d);
    function ke() { return tujuan || lawanTipe(f.asli.value); }
    function hitung() {
      var g = f.arah.value * (Math.round(+f.menit.value) || 0), k = ke(), luar = false;
      function geser(t) { if (!t) return ''; var m = menit(t) + g; if (m < 0 || m > 1439) { luar = true; return t; } return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
      var js = asal.filter(function (j) { return k === 'upacara' || j.jenis !== 'upacara'; }).map(function (j) { return Object.assign({}, j, { id: uuid(), baru: true, tipe: k, mulai: geser(j.mulai), selesai: geser(j.selesai), dari: j }); });
      return { js: js, luar: luar };
    }
    function atur() {
      f.menit.disabled = f.arah.value === '0'; var h = hitung(), c = h.js.filter(function (j) { return !j.jenis; })[0] || h.js[0], t = TIPE_SENIN[ke()].toLowerCase(); $('#sLabel', d).textContent = 'Jam ' + t;
      $('#sContoh', d).textContent = c ? 'Akan dibuat ' + h.js.length + ' jadwal ' + t + '. Contoh: ' + infoJadwal(c, Guru.peta).lengkap + ', ' + (c.mulai === c.dari.mulai ? 'tetap ' + titik(c.mulai) : 'dari ' + titik(c.dari.mulai) + ' menjadi ' + titik(c.mulai)) + '.' : 'Belum ada jadwal yang bisa disalin.';
    }
    f.arah.value = ke() === 'biasa' ? '-1' : '1'; atur();
    f.addEventListener('change', function (e) { if (e.target.name === 'asli') f.arah.value = ke() === 'biasa' ? '-1' : '1'; atur(); }); f.menit.addEventListener('input', atur);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); galatIsian(f); var h = hitung(); if (h.luar) return galatIsian(f, 'menit', 'Ada jam yang melewati tengah malam'); if (!h.js.length) return;
      var kirim = h.js.map(function (j) { var q = Object.assign({}, j); delete q.dari; return q; });
      if (!tujuan) kirim = asal.map(function (j) { return Object.assign({}, j, { tipe: f.asli.value }); }).concat(kirim);
      d.tutup(); kirimJadwal(kirim, [], tujuan ? kirim.length + ' jadwal disalin' : 'Dua tipe Senin siap dipakai');
    });
  });
};
Aksi.tambahJadwal = function (b) { formJadwal(null, +b.dataset.hari); };
Aksi.editJadwal = function (b) { formJadwal(Guru.peta.jadwal[b.dataset.id]); };
function daftarHari(js) { return js.map(function (j) { return NAMA_HARI[j.hari] + (j.tipe ? ' ' + TIPE_SENIN[j.tipe].toLowerCase() : ''); }).join(', '); }
function formJadwal(x, hari) {
  var p = Guru.peta, baruX = !x, L = _isianJadwal, tempat = {}, lihat = _jadwal.tipe || p.d.senin; p.semuaJadwal.forEach(function (j) { if (j.tempat) tempat[j.tempat] = 1; });
  x = x || { hari: hari, mulai: '', selesai: '', mapel: L.mapel, tempat: L.tempat, jenis: '', nama: '', tipe: lihat };
  /* Istirahat Senin sampai Jumat = lima jadwal yang isinya sama. Ubah satu, yang lain bisa ikut. */
  var kembar = baruX ? [] : p.semuaJadwal.filter(function (j) { return j.id !== x.id && j.jenis === x.jenis && j.mulai === x.mulai && j.selesai === x.selesai && (x.jenis ? j.nama === x.nama : j.mapel === x.mapel); });
  function radio(nama, d, kini, tipe) { return d.map(function (o) { return '<label><input type="' + (tipe || 'radio') + '" name="' + nama + '" value="' + o[0] + '"' + (o[0] === kini ? ' checked' : '') + '>' + o[1] + '</label>'; }).join(''); }
  dialog('<h2>' + (baruX ? 'Tambah' : 'Edit') + ' jadwal</h2><form novalidate class="form-jadwal"><div class="ruas" role="group" aria-label="Macam jadwal">' + radio('macam', [['ajar', 'Mengajar'], ['kegiatan', 'Kegiatan lain']], x.jenis ? 'kegiatan' : 'ajar') + '</div>' +
    '<fieldset class="pilihan jenis" data-keg><legend>Jenis</legend>' + radio('jenis', Object.keys(KEGIATAN).map(function (k) { return [k, ikon(KEGIATAN[k][2]) + KEGIATAN[k][0]]; }), x.jenis || 'istirahat') + '</fieldset><label class="isian" id="jNama"><span>Nama kegiatan</span><input name="nama" maxlength="60" autocomplete="off" value="' + esc(x.jenis && x.nama !== KEGIATAN[x.jenis][0] ? x.nama : '') + '"><span class="galat-isian" role="alert"></span></label>' +
    '<div class="dua susun" data-ajar><label class="isian"><span>Kelas</span><select name="kelas"></select><span class="galat-isian" role="alert"></span></label><label class="isian"><span>Mapel</span><select name="id_mapel"></select><span class="galat-isian" role="alert"></span></label></div>' +
    '<fieldset class="pilihan tujuh"><legend>Hari' + (baruX ? ' <i>boleh lebih dari satu</i>' : '') + '</legend>' + radio('hari', [1, 2, 3, 4, 5, 6, 7].map(function (n) { return [n, '<span aria-hidden="true">' + NAMA_HARI[n].slice(0, 3) + '</span><span class="sr">' + NAMA_HARI[n] + '</span>']; }), x.hari, baruX ? 'checkbox' : 'radio') + '<span class="galat-isian" role="alert"></span></fieldset>' +
    '<fieldset class="pilihan rata" id="jTipe"><legend>Senin yang mana?</legend>' + radio('tipe', [['upacara', 'Ada upacara'], ['biasa', 'Tanpa upacara'], ['', 'Keduanya']], x.tipe) + '</fieldset>' +
    '<div class="dua"><label class="isian"><span>Mulai</span><input type="time" name="mulai" value="' + x.mulai + '"><span class="galat-isian" role="alert"></span></label><label class="isian"><span>Selesai <i>opsional</i></span><input type="time" name="selesai" value="' + x.selesai + '"><span class="galat-isian" role="alert"></span></label></div>' +
    '<label class="isian"><span>Tempat <i>opsional</i></span><input name="tempat" maxlength="80" autocomplete="off" list="dTempat" placeholder="Misalnya Ruang 8A" value="' + esc(x.tempat) + '"><datalist id="dTempat">' + Object.keys(tempat).map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist></label>' +
    (kembar.length ? '<label class="centang"><input type="checkbox" name="semua"' + (x.jenis ? ' checked' : '') + '><span>Berlaku juga untuk jadwal yang sama di ' + daftarHari(kembar) + '</span></label>' : '') + '<p class="catatan" id="jBentrok" hidden>' + ikon('info') + '<span></span></p>' +
    '<div class="dialog-aksi">' + (baruX ? '' : '<button type="button" class="tbl hapus-kiri" id="jHapus" aria-label="Hapus jadwal">' + ikon('sampah') + '<span>Hapus</span></button>') + '<button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama">Simpan</button></div></form>', function (d) {
    var f = $('form', d);
    function keg() { return f.macam.value === 'kegiatan'; }
    function hariPilih() { return $$('[name=hari]:checked', f).map(function (i) { return +i.value; }); }
    function ikut() { return f.semua && f.semua.checked ? kembar : []; }
    function isiPilihan(kelas, mapel) {
      var ms = kelas ? p.mapelDari(kelas) : []; if (!mapel && ms.length === 1) mapel = ms[0].id;
      f.kelas.innerHTML = opsi(p.semuaKelas.map(function (k) { return [k.id, k.nama]; }), kelas, 'Pilih kelas'); f.id_mapel.innerHTML = opsi(ms.map(function (m) { return [m.id, m.nama]; }), mapel, kelas && !ms.length ? 'Belum ada mapel' : 'Pilih mapel'); f.id_mapel.disabled = !kelas;
    }
    function atur() {
      var k = keg(), jn = f.jenis.value, hr = hariPilih(); $('[data-keg]', f).hidden = !k; $('[data-ajar]', f).hidden = k; $('#jTipe', f).hidden = hr.indexOf(1) < 0;
      $('#jNama', f).hidden = !k || !KEGIATAN[jn][3]; f.nama.placeholder = KEGIATAN[jn][3];
      /* Jam yang bertabrakan cukup diberi tahu. Kelas gabungan memang bisa berlangsung bersamaan. */
      var a = f.mulai.value, b = f.selesai.value || a, t = f.tipe.value, abai = ikut(), n = a && p.semuaJadwal.filter(function (j) { return j.id !== x.id && abai.indexOf(j) < 0 && hr.indexOf(j.hari) >= 0 && (j.hari !== 1 || !t || berlaku(j, t)) && (j.mulai === a || (j.mulai < b && (j.selesai || j.mulai) > a)); })[0], w = $('#jBentrok', f);
      w.hidden = !n; if (n) $('span', w).textContent = 'Bersamaan dengan ' + infoJadwal(n, p).lengkap + ', ' + NAMA_HARI[n.hari] + ' ' + rentang(n) + '. Tetap bisa disimpan.';
    }
    var m0 = p.mapel[x.mapel]; isiPilihan(m0 ? m0.kelas : p.kelas[L.kelas] ? L.kelas : '', m0 ? m0.id : ''); atur(); $('input:checked', f).focus({ preventScroll: true });
    f.addEventListener('change', function (e) { if (e.target.name === 'kelas') { var lama = p.mapel[x.mapel], sama = p.mapelDari(f.kelas.value).filter(function (m) { return lama && m.nama === lama.nama; })[0]; isiPilihan(f.kelas.value, sama ? sama.id : ''); } atur(); });
    if (!baruX) $('#jHapus', d).addEventListener('click', function () { var g = [x].concat(ikut()); d.tutup(); konfirmasi({ judul: g.length > 1 ? 'Hapus ' + g.length + ' jadwal ini?' : 'Hapus jadwal ini?', isi: infoJadwal(x, p).lengkap + ', ' + rentang(x) + '. Hari: ' + daftarHari(g) + '.', ya: 'Hapus', bahaya: true }).then(function (ya) { if (ya) kirimJadwal([], g.map(function (j) { return j.id; }), g.length > 1 ? g.length + ' jadwal dihapus' : 'Jadwal dihapus'); }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); galatIsian(f); var k = keg(), jn = k ? f.jenis.value : '', hr = hariPilih(), t = f.tipe.value, o = { mulai: f.mulai.value, selesai: f.selesai.value, tempat: f.tempat.value.trim(), jenis: jn, nama: k ? (KEGIATAN[jn][3] && f.nama.value.trim()) || (jn === 'lain' ? '' : KEGIATAN[jn][0]) : '', mapel: k ? '' : f.id_mapel.value };
      if (k && !o.nama) return galatIsian(f, 'nama', 'Isi nama kegiatannya'); if (!k && !f.kelas.value) return galatIsian(f, 'kelas', 'Pilih kelas'); if (!k && !o.mapel) return galatIsian(f, 'id_mapel', 'Pilih mapel');
      if (!hr.length) return galatIsian(f, 'hari', 'Pilih minimal satu hari'); if (!o.mulai) return galatIsian(f, 'mulai', 'Isi jam mulai'); if (o.selesai && o.selesai <= o.mulai) return galatIsian(f, 'selesai', 'Harus setelah jam mulai');
      function satu(id, h, tp, b) { var q = Object.assign({ id: id, hari: h, tipe: h === 1 ? tp : '' }, o); if (b) q.baru = true; return q; }
      var kirim = baruX ? hr.map(function (h) { return satu(uuid(), h, t, true); }) : [satu(x.id, hr[0], t)].concat(ikut().map(function (j) { return satu(j.id, j.hari, j.tipe); }));
      if (!k) _isianJadwal = { kelas: f.kelas.value, mapel: o.mapel, tempat: o.tempat }; if (hr.indexOf(_jadwal.hari || hariIni()) < 0) _jadwal.hari = hr[0]; if (hr.indexOf(1) >= 0 && t) _jadwal.tipe = t === p.d.senin ? '' : t;
      d.tutup(); kirimJadwal(kirim, [], (kirim.length > 1 ? kirim.length + ' jadwal ' : 'Jadwal ') + (baruX ? 'ditambahkan' : 'diperbarui'));
    });
  });
}

/* ───────────── Struktur kelas ───────────── */
var P = { kelas: '', mapel: '', kolom: 'kelas' };
var NAMA = { kelas: 'Kelas', mapel: 'Mapel', bab: 'Bab' }, ISIAN = { kelas: 'nama', mapel: 'nama', bab: 'judul' }, INDUK = { mapel: 'kelas', bab: 'mapel', materi: 'bab' };
function saudara(t, id) { var p = Guru.peta; return t === 'kelas' ? p.semuaKelas : t === 'mapel' ? p.mapelDari(id) : t === 'bab' ? p.babDari(id) : p.materiDari(id); }
function naikTurun(t, x, i, n) { return '<span class="naik-turun"><button type="button" data-aksi="geser" data-t="' + t + '" data-id="' + x.id + '" data-ke="-1" data-k="n-' + x.id + '"' + (i ? '' : ' disabled') + ' aria-label="Naikkan">' + ikon('atas') + '</button><button type="button" data-aksi="geser" data-t="' + t + '" data-id="' + x.id + '" data-ke="1" data-k="t-' + x.id + '"' + (i < n - 1 ? '' : ' disabled') + ' aria-label="Turunkan">' + ikon('bawah') + '</button></span>'; }
Halaman.guruStruktur = function () {
  if (!wajibMasuk()) return null; var h = { mode: 'guru', nav: 'guruStruktur', judul: 'Struktur Kelas' }; if (tungguGuru(h)) return h;
  var p = Guru.peta, lebar = matchMedia('(min-width: 1024px)').matches;
  if (!p.kelas[P.kelas]) { P.kelas = (p.semuaKelas[0] || {}).id || ''; if (P.kolom !== 'kelas') P.kolom = 'kelas'; }
  if (!p.mapel[P.mapel] || p.mapel[P.mapel].kelas !== P.kelas) { P.mapel = (p.mapelDari(P.kelas)[0] || {}).id || ''; if (P.kolom === 'bab') P.kolom = 'mapel'; }
  function butir(t, x, i, n) {
    var anak = t === 'kelas' ? p.mapelDari(x.id).length + ' mapel' : t === 'mapel' ? p.babDari(x.id).length + ' bab' + (p.tugasDari(x.id).length ? ', ' + p.tugasDari(x.id).length + ' tugas' : '') : p.materiDari(x.id).length + ' materi', nm = x[ISIAN[t]];
    return '<div class="butir' + (P[t] === x.id ? ' aktif' : '') + (t === 'kelas' && !x.aktif ? ' mati' : '') + '" data-t="' + t + '" data-id="' + x.id + '"><span class="pegang" draggable="true" title="Seret untuk mengubah urutan">' + ikon('geser') + '</span>' + naikTurun(t, x, i, n) +
      '<button type="button" class="butir-nama" data-aksi="' + (t === 'bab' ? 'urutMateri' : 'pilihButir') + '" data-t="' + t + '" data-id="' + x.id + '" data-k="p-' + x.id + '"' + (t === 'bab' ? ' title="Lihat dan urutkan materi"' : P[t] === x.id ? ' aria-current="true"' : '') + '>' + (t === 'mapel' ? '<span class="mini w-' + x.warna + '">' + ikon(x.ikon) + '</span>' : '') + '<span><b>' + esc((t === 'bab' ? i + 1 + '. ' : '') + nm) + '</b><small>' + anak + '</small></span></button>' +
      (t === 'kelas' ? '<label class="saklar" title="' + (x.aktif ? 'Terlihat oleh siswa' : 'Disembunyikan dari siswa') + '"><input type="checkbox" role="switch" data-saklar="' + x.id + '" data-k="s-' + x.id + '"' + (x.aktif ? ' checked' : '') + ' aria-label="Tampilkan ' + esc(nm) + ' ke siswa"><i></i></label>' : '') +
      '<button type="button" class="ikon-tbl" data-aksi="editButir" data-t="' + t + '" data-id="' + x.id + '" aria-label="Edit ' + esc(nm) + '">' + ikon('pensil') + '</button><button type="button" class="ikon-tbl" data-aksi="hapusButir" data-t="' + t + '" data-id="' + x.id + '" aria-label="Hapus ' + esc(nm) + '">' + ikon('sampah') + '</button></div>';
  }
  function kolom(t, induk, mundur) {
    var d = t === 'kelas' || induk ? saudara(t, induk && induk.id) : [];
    return '<section class="kartu kolom"' + (P.kolom === t ? '' : ' style="display:none"') + '><div class="kolom-atas">' + (mundur ? '<button type="button" class="ikon-tbl" data-aksi="kolomKe" data-t="' + mundur + '" aria-label="Kembali ke ' + mundur + '">' + ikon('mundur') + '</button>' : '') + '<h2>' + NAMA[t] + '</h2><span class="lencana l-draft">' + d.length + '</span>' + (induk ? '<span class="lencana">' + esc(induk.nama) + '</span>' : '') + '</div>' +
      (d.map(function (x, i) { return butir(t, x, i, d.length); }).join('') || '<p class="hampa">' + (t === 'kelas' || induk ? 'Belum ada ' + t + '.' : 'Pilih ' + INDUK[t] + ' dulu.') + '</p>') + (t === 'kelas' || induk ? '<button type="button" class="tbl tambah" data-aksi="tambahButir" data-t="' + t + '">' + ikon('tambah') + 'Tambah ' + t + '</button>' : '') + '</section>';
  }
  h.html = '<h1>Struktur Kelas</h1><p class="ket-hal">Atur kelas, mapel, dan bab. ' + (lebar ? 'Seret atau pakai panah untuk mengubah urutan.' : 'Pakai panah untuk mengubah urutan.') + ' Klik bab untuk mengurutkan materinya.</p><div class="tiga">' + kolom('kelas') + kolom('mapel', p.kelas[P.kelas], 'kelas') + kolom('bab', p.mapel[P.mapel], 'mapel') + '</div>';
  h.pasang = function (el) {
    el.addEventListener('change', function (e) {
      var id = e.target.dataset.saklar; if (!id) return; var k = Guru.peta.kelas[id], on = e.target.checked;
      Guru.langsung('kelas.simpan', { id: id, nama: k.nama, jenjang: k.jenjang, aktif: on }, function (d) { d.kelas.forEach(function (x) { if (x.id === id) x.aktif = on; }); }); pesan(k.nama + (on ? ' ditampilkan ke siswa' : ' disembunyikan dari siswa'), 'info');
    });
    var bawa = null; function bersih() { $$('.sasaran,.seret', el).forEach(function (x) { x.classList.remove('sasaran', 'seret'); }); }
    el.addEventListener('dragstart', function (e) { var b = e.target.closest('.butir'); if (!b) return; bawa = b; b.classList.add('seret'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.dataset.id); e.dataTransfer.setDragImage(b, 12, 20); });
    el.addEventListener('dragover', function (e) { var b = e.target.closest('.butir'); if (!bawa || !b || b.dataset.t !== bawa.dataset.t) return; e.preventDefault(); $$('.sasaran', el).forEach(function (x) { x.classList.remove('sasaran'); }); if (b !== bawa) b.classList.add('sasaran'); });
    el.addEventListener('drop', function (e) { var b = e.target.closest('.butir'); if (!bawa || !b || b.dataset.t !== bawa.dataset.t) return; e.preventDefault(); var t = bawa.dataset.t, id = bawa.dataset.id, ke = b.dataset.id; bawa = null; bersih(); if (id !== ke) urutkan(t, id, function (ids) { var sasaran = ids.indexOf(ke); ids.splice(ids.indexOf(id), 1); ids.splice(sasaran, 0, id); }); });
    el.addEventListener('dragend', function () { bawa = null; bersih(); });
  };
  return h;
};
/* Klik panah beruntun digabung menjadi satu kiriman. */
var _urutNanti = {};
function urutkan(t, id, ubah) {
  var p = Guru.peta, x = p[t][id], induk = t === 'kelas' ? '' : x[INDUK[t]], ids = saudara(t, induk).map(function (y) { return y.id; }); ubah(ids);
  p.d[t].forEach(function (y) { var i = ids.indexOf(y.id); if (i >= 0) y.urutan = i + 1; }); Guru.pakai(p.d); Router.segarkan();
  var k = t + induk; if (_urutNanti[k]) clearTimeout(_urutNanti[k].w); else { Guru.antre++; _urutNanti[k] = {}; }
  _urutNanti[k].w = setTimeout(function () { delete _urutNanti[k]; Guru.antre--; Guru.langsung('struktur.urut', { tabel: t.charAt(0).toUpperCase() + t.slice(1), ids: ids }, function (d) { d[t].forEach(function (y) { var i = ids.indexOf(y.id); if (i >= 0) y.urutan = i + 1; }); }); }, 600);
}
Aksi.geser = function (b) {
  var ke = +b.dataset.ke, id = b.dataset.id, t = b.dataset.t, d = b.closest('dialog');
  urutkan(t, id, function (ids) { var i = ids.indexOf(id), j = i + ke; if (j < 0 || j >= ids.length) return; ids[i] = ids[j]; ids[j] = id; }); if (d && d.gambar) d.gambar(b.dataset.k);
};
Aksi.pilihButir = function (b) { P[b.dataset.t] = b.dataset.id; if (b.dataset.t === 'kelas') P.mapel = ''; P.kolom = b.dataset.t === 'kelas' ? 'mapel' : 'bab'; Router.tampil(true); };
Aksi.kolomKe = function (b) { P.kolom = b.dataset.t; Router.tampil(true); };
Aksi.hapusButir = function (b) {
  var t = b.dataset.t, x = Guru.peta[t][b.dataset.id], anak = { kelas: 'mapel', mapel: 'bab', bab: 'materi' }[t], n = saudara(anak, x.id).length, nm = x[ISIAN[t]];
  if (!n && t === 'mapel') { n = Guru.peta.tugasDari(x.id).length; anak = 'tugas'; if (!n) { n = Guru.peta.semuaJadwal.filter(function (j) { return j.mapel === x.id; }).length; anak = 'jadwal'; } }
  if (n) return konfirmasi({ judul: 'Belum bisa dihapus', isi: '“' + nm + '” masih berisi ' + n + ' ' + anak + '. Pindahkan atau hapus ' + anak + 'nya dulu.', ya: 'Mengerti', batal: null });
  konfirmasi({ judul: 'Hapus ' + t + ' ini?', isi: '“' + nm + '” akan dihapus.', ya: 'Hapus', bahaya: true }).then(function (ya) { if (ya) Guru.langsung('struktur.hapus', { tabel: NAMA[t], id: x.id }, function (d) { d[t] = d[t].filter(function (y) { return y.id !== x.id; }); }); });
};
var WARNA = [['biru', 'Biru'], ['merah', 'Merah'], ['oranye', 'Oranye']], IKON_MAPEL = [['hitung', 'Hitung'], ['monitor', 'Komputer'], ['kode', 'Kode'], ['labu', 'Labu'], ['atom', 'Atom'], ['globe', 'Bumi'], ['sigma', 'Sigma'], ['buku', 'Buku']];
function formButir(t, x) {
  var baruX = !x; x = x || { aktif: true, warna: 'biru', ikon: 'buku', jenjang: (Guru.peta.kelas[P.kelas] || {}).jenjang || 'SMP' };
  function radio(nama, d, pilih, isi) { return d.map(function (o) { return '<label><input type="radio" name="' + nama + '" value="' + o[0] + '"' + (o[0] === pilih ? ' checked' : '') + '>' + isi(o) + '</label>'; }).join(''); }
  dialog('<h2>' + (baruX ? 'Tambah ' : 'Edit ') + t + '</h2><form novalidate><label class="isian"><span>' + (t === 'bab' ? 'Judul bab' : 'Nama ' + t) + '</span><input name="nama" maxlength="' + { kelas: 40, mapel: 60, bab: 100 }[t] + '" autocomplete="off" value="' + esc(x[ISIAN[t]] || '') + '" placeholder="' + { kelas: 'Misalnya Kelas 7', mapel: 'Misalnya Matematika', bab: 'Misalnya Eksponen' }[t] + '"><span class="galat-isian" role="alert"></span></label>' +
    (t === 'kelas' ? '<fieldset class="pilihan"><legend>Jenjang</legend>' + radio('jenjang', [['SMP', 'SMP'], ['SMA/SMK', 'SMA/SMK']], x.jenjang, function (o) { return o[1]; }) + '</fieldset>' : '') +
    (t === 'mapel' ? '<fieldset class="pilihan"><legend>Warna</legend>' + radio('warna', WARNA, x.warna, function (o) { return '<span class="bulat w-' + o[0] + '"></span>' + o[1]; }) + '</fieldset><fieldset class="pilihan"><legend>Ikon</legend>' + radio('ikon', IKON_MAPEL, x.ikon, function (o) { return ikon(o[0]) + '<span class="sr">' + o[1] + '</span>'; }) + '</fieldset>' : '') +
    '<div class="dialog-aksi"><button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama">Simpan</button></div></form>', function (d) {
    var f = $('form', d); f.nama.focus(); f.addEventListener('submit', function (e) {
      e.preventDefault(); var nm = f.nama.value.trim(); if (!nm) return galatIsian(f, 'nama', 'Nama wajib diisi');
      var o = t === 'kelas' ? { nama: nm, jenjang: f.jenjang.value, aktif: x.aktif } : t === 'mapel' ? { nama: nm, warna: f.warna.value, ikon: f.ikon.value } : { judul: nm }, id = x.id || uuid(), induk = t === 'kelas' ? '' : baruX ? P[INDUK[t]] : x[INDUK[t]], q = Object.assign({ id: id }, o);
      if (baruX) q.baru = true; if (induk) q['id_' + INDUK[t]] = induk;
      d.tutup(); if (baruX && t !== 'bab') { P[t] = id; if (t === 'kelas') P.mapel = ''; }
      Guru.langsung(t + '.simpan', q, function (dt) { if (baruX) { var y = Object.assign({ id: id, urutan: saudara(t, induk).length + 1 }, o); if (induk) y[INDUK[t]] = induk; dt[t].push(y); } else dt[t].forEach(function (y) { if (y.id === id) Object.assign(y, o); }); });
    });
  });
}
Aksi.tambahButir = function (b) { formButir(b.dataset.t); };
Aksi.editButir = function (b) { formButir(b.dataset.t, Guru.peta[b.dataset.t][b.dataset.id]); };
Aksi.urutMateri = function (b) {
  var id = b.dataset.id;
  dialog('<h2></h2><div class="wadah"></div><div class="dialog-aksi"><a class="tbl" data-tutup href="#/guru/tulis?bab">' + ikon('tambah') + 'Tulis materi</a><button type="button" class="tbl utama" data-tutup>Selesai</button></div>', function (d) {
    $('a', d).addEventListener('click', function () { P.babBaru = id; });
    d.gambar = function (fokus) {
      var x = Guru.peta.bab[id], ms = Guru.peta.materiDari(id); $('h2', d).textContent = x.judul;
      $('.wadah', d).innerHTML = ms.length ? '<ol class="urut-materi">' + ms.map(function (m, i) { return '<li class="butir">' + naikTurun('materi', m, i, ms.length) + '<a class="butir-nama" data-tutup href="#/guru/tulis/' + m.id + '" style="text-decoration:none"><span><b>' + (i + 1) + '. ' + esc(m.judul) + '</b><small>' + (m.status === 'publish' ? 'Terbit' : 'Draft') + '</small></span></a></li>'; }).join('') + '</ol>' : '<p style="margin-top:12px;color:var(--redup)">Belum ada materi di bab ini.</p>';
      var f = fokus && $('[data-k="' + fokus + '"]', d); if (f) f.focus();
    }; d.gambar();
  });
};

/* ───────────── Editor materi dan tugas ───────────── */
var ALAT = [['tebal', 'Tebal', 'tebal'], ['judul', 'Judul', 'judul'], ['daftar', 'Daftar', 'daftar'], 0, ['tabel', 'Tabel', 'tabel'], ['rumus', 'Rumus', 'sigma'], ['kode', 'Kode', 'kode'], ['kotak', 'Contoh soal', 'kotak'], 0, ['gambar', 'Gambar', 'gambar']];
var E = null;
Halaman.guruTulis = function (id) { return editor('materi', id); };
Halaman.guruTulisTugas = function (id) { return editor('tugas', id); };
function editor(jenis, idAsal) {
  var J = JENIS[jenis], tugas = jenis === 'tugas'; if (!wajibMasuk()) return null; var h = { mode: 'guru', nav: J.nav, judul: J.baru }; if (tungguGuru(h)) return h;
  var p = Guru.peta, m = idAsal ? p[jenis][idAsal] : null, kini, id;
  if (idAsal && !m) { h.html = kosong({ ikon: 'cari', judul: 'Tidak ditemukan', isi: J.nama + ' ini sudah dihapus.', tombol: '<a class="tbl utama" href="' + J.daftar + '">Ke daftar ' + jenis + '</a>' }); return h; }
  if (m) {
    var s = Isi.terbaru(m), g = E && E.simpanan && E.simpanan[m.id]; if (g && g.rev >= m.rev) s = g;
    if (!s) {
      h.html = _gagalIsi[m.id] ? layarGagal(_gagalIsi[m.id]) : kerangka('materi'); h.segarkan = function () { };
      if (!_gagalIsi[m.id]) API.baca('guru.' + jenis, { id: m.id }).then(function (d) { E = E || {}; (E.simpanan = E.simpanan || {})[d.id] = d; if (Router.kini === h) Router.tampil(); }, function (e) { if (e.code === 'PERLU_LOGIN') return Guru.habis(); _gagalIsi[m.id] = e; if (Router.kini === h) Router.tampil(); });
      return h;
    }
    kini = { judul: m.judul, ringkasan: m.ringkasan, bab: m.bab, mapel: m.mapel, tenggat: m.tenggat, isi: s.isi, rev: s.rev >= m.rev ? s.rev : m.rev };
  } else { var bw = P.babBaru; P.babBaru = ''; kini = { judul: '', ringkasan: '', bab: p.bab[bw] ? bw : '', mapel: '', tenggat: '', isi: '', rev: '' }; if (tugas) { var sr = SARING.tugas; kini.kelas = sr.kelas; if (sr.kelas && sr.mapel) kini.mapel = (p.mapelDari(sr.kelas).filter(function (x) { return x.nama === sr.mapel; })[0] || {}).id; } }
  id = m ? m.id : uuid(); var kunciCad = m ? 'st_cad_' + m.id : J.cad, cad = LS.get(kunciCad), status = m ? m.status : 'draft', simpananE = (E && E.simpanan) || {};
  if (cad && cad.isi === kini.isi && cad.judul === kini.judul && (cad.tenggat || '') === (kini.tenggat || '')) { LS.del(kunciCad); cad = null; }
  h.mode = 'editor'; h.judul = m ? 'Edit ' + m.judul : J.baru; h.segarkan = function () { };       // data latar tidak boleh mengganggu yang sedang mengetik
  h.html = '<form class="ed" novalidate><div class="ed-atas"><a class="ikon-tbl" href="' + J.daftar + '" aria-label="Kembali ke daftar ' + jenis + '">' + ikon('mundur') + '</a><span id="eStatus"></span><span class="ed-cadangan" id="eCad" aria-live="polite"></span><button type="button" class="tbl" data-aksi="eSimpan" data-s="draft" id="eDraft"></button><button type="button" class="tbl utama" data-aksi="eSimpan" data-s="publish" id="eTerbit"></button></div>' +
    (cad ? '<div class="pulih" id="ePulih"><span>Ada tulisan yang belum tersimpan dari ' + tgl(new Date(cad.t).toISOString()) + ' pukul ' + jam(cad.t) + '.</span><button type="button" class="tbl" data-aksi="eBuang">Buang</button><button type="button" class="tbl utama" data-aksi="ePulih">Pulihkan</button></div>' : '') +
    '<div class="kartu ed-isian"><div class="ed-judul"><textarea name="judul" class="tumbuh" rows="1" maxlength="120" placeholder="Judul ' + jenis + '" aria-label="Judul ' + jenis + '" enterkeyhint="next"></textarea><output></output><span class="galat-isian" role="alert"></span></div><div class="ed-pilih' + (tugas ? ' ed-tugas' : '') + '"><select name="kelas" aria-label="Kelas"></select>' + (tugas ? '<label class="isian"><select name="mapel" aria-label="Mapel"></select><span class="galat-isian" role="alert"></span></label><div class="ed-tenggat"><span>' + ikon('jadwal') + 'Tenggat</span><input type="date" name="tgl" aria-label="Tanggal tenggat, kosongkan bila tidak ada"><input type="time" name="jam" aria-label="Jam tenggat"></div>'
      : '<select name="mapel" aria-label="Mapel"></select><label class="isian"><select name="id_bab" aria-label="Bab"></select><span class="galat-isian" role="alert"></span></label><textarea name="ringkasan" class="tumbuh" rows="1" maxlength="200" placeholder="Ringkasan satu kalimat" aria-label="Ringkasan" enterkeyhint="next"></textarea>') + '</div></div>' +
    '<div class="ed-tab" role="tablist"><button type="button" role="tab" data-aksi="eTab" data-t="tulis" aria-selected="true">Tulis</button><button type="button" role="tab" data-aksi="eTab" data-t="lihat" aria-selected="false">Pratinjau</button></div>' +
    '<div class="ed-dua" data-tab="tulis"><section class="kartu ed-panel ed-tulis"><div class="ed-alat" role="toolbar" aria-label="Format">' + ALAT.map(function (a) { return a ? '<button type="button" data-aksi="eAlat" data-a="' + a[0] + '" title="' + a[1] + '" aria-label="' + a[1] + '">' + ikon(a[2]) + '<span>' + a[1] + '</span></button>' : '<i></i>'; }).join('') + '</div><textarea name="isi" aria-label="Isi ' + jenis + '" spellcheck="false" placeholder="' + (tugas ? 'Tulis soal atau petunjuk tugas di sini. Tautan Google Form atau Drive untuk mengumpulkan bisa ditempel langsung.' : 'Tulis materi di sini. Gunakan tombol di atas untuk rumus, tabel, kode, dan gambar.') + '"></textarea><span class="galat-isian" role="alert" style="padding:0 16px"></span></section>' +
    '<section class="kartu ed-panel ed-lihat"><div class="ed-lihat-atas"><span>' + ikon('mata') + 'Pratinjau siswa</span><span class="lencana" id="eJalur" hidden></span></div><div class="ed-lihat-isi"><h1></h1>' + (tugas ? '<div id="eTenggat"></div>' : '') + '<div id="ePratinjau"></div></div></section></div></form>';
  h.pasang = function (el) {
    var f = $('.ed', el);
    E = { f: f, jenis: jenis, id: id, rev: kini.rev, status: status, kunciCad: kunciCad, kotor: false, simpanan: simpananE, cad: cad };
    f.addEventListener('submit', function (e) { e.preventDefault(); });
    E.pilihan = function (bab, kelas, mapel) {                                        // Kelas → Mapel → Bab saling mengisi
      var b = p.bab[bab], mp = b ? p.mapel[b.mapel] : p.mapel[mapel], k = mp ? p.kelas[mp.kelas] : p.kelas[kelas]; if (!mp && k && p.mapelDari(k.id).length === 1) mp = p.mapelDari(k.id)[0];
      f.kelas.innerHTML = opsi(p.semuaKelas.map(function (x) { return [x.id, x.nama]; }), k && k.id, 'Kelas'); f.mapel.innerHTML = opsi(k ? p.mapelDari(k.id).map(function (x) { return [x.id, x.nama]; }) : [], mp && mp.id, 'Mapel');
      if (!tugas) f.id_bab.innerHTML = opsi(mp ? p.babDari(mp.id).map(function (x, i) { return [x.id, 'Bab ' + (i + 1) + ' ' + x.judul]; }) : [], b && b.id, mp && !p.babDari(mp.id).length ? 'Belum ada bab' : 'Pilih bab') + (mp ? '<option value="+">+ Bab baru…</option>' : '');
      f.mapel.disabled = !k; if (!tugas) f.id_bab.disabled = !mp; var j = $('#eJalur'); j.hidden = !mp; if (mp) { j.textContent = mp.nama + ' · ' + k.nama; j.className = 'lencana w-' + mp.warna; }
    };
    E.isi = function (d) { f.judul.value = d.judul; if (tugas) { f.tgl.value = (d.tenggat || '').slice(0, 10); f.jam.value = (d.tenggat || '').slice(11) || '23:59'; } else f.ringkasan.value = d.ringkasan || ''; f.isi.value = d.isi; E.pilihan(d.bab, d.kelas, d.mapel); E.tombol(); lihat(); };
    E.tenggat = function () { return f.tgl.value ? f.tgl.value + 'T' + (f.jam.value || '23:59') : ''; };
    E.salinan = function () { var o = { id: E.id, judul: f.judul.value, isi: f.isi.value, t: Date.now() }; if (tugas) { o.kelas = f.kelas.value; o.mapel = f.mapel.value; o.tenggat = E.tenggat(); } else { o.ringkasan = f.ringkasan.value; o.bab = f.id_bab.value === '+' ? '' : f.id_bab.value; } return o; };
    E.tombol = function () { var t = E.status === 'publish'; $('#eStatus').innerHTML = lencanaStatus(E.status); $('#eDraft').innerHTML = t ? '<span>Tarik<span class="teks-panjang"> ke draft</span></span>' : '<span>Simpan<span class="teks-panjang"> draft</span></span>'; $('#eTerbit').textContent = t ? 'Perbarui' : 'Terbitkan'; };
    /* Judul dan ringkasan bertambah tinggi mengikuti isinya, jadi kalimat panjang tetap terbaca utuh di HP. */
    function tumbuh() { if (f.isConnected) $$('.tumbuh', f).forEach(function (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }); }
    E.lebar = tumbuh; addEventListener('resize', tumbuh); if (document.fonts) document.fonts.ready.then(tumbuh);
    function hitung() { tumbuh(); $('.ed-judul output').textContent = f.judul.value.length > 90 ? f.judul.value.length + '/120' : ''; $('.ed-lihat-isi h1').textContent = f.judul.value || 'Judul ' + jenis; if (tugas) $('#eTenggat').innerHTML = kotakTenggat(E.tenggat()); }
    function lihat() {
      hitung(); var t = f.isi.value, w = $('#ePratinjau'); if (!w) return;
      if (!Md.siap(t)) return void Md.muat(t).then(function () { if (f.isConnected) lihat(); }).catch(function (e) { w.textContent = e.message; });
      if (t.trim()) w.replaceChildren(Md.buat(t)); else w.innerHTML = '<p style="color:var(--redup)">Pratinjau muncul di sini saat Anda menulis.</p>';
    }
    E.lihat = lihat; var lihatNanti = tunda(lihat, 140);
    E.cadang = tunda(function () { if (!E.kotor) return; var ok = LS.set(E.kunciCad, E.salinan()); $('#eCad').textContent = ok ? 'Cadangan tersimpan di perangkat ini ' + jam(Date.now()) : 'Cadangan tidak aktif. Simpan draft secara berkala.'; }, 700);
    E.ubah = function () { E.kotor = true; var pl = $('#ePulih'); if (pl) pl.remove(); lihatNanti(); E.cadang(); };
    f.addEventListener('input', function (e) { if (/^(judul|ringkasan|isi)$/.test(e.target.name)) { if (e.target.name !== 'isi') { if (/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*\n\s*/g, ' '); hitung(); } E.ubah(); } });
    f.addEventListener('change', function (e) {
      var n = e.target.name; if (n === 'kelas') E.pilihan('', f.kelas.value); else if (n === 'mapel') { E.pilihan('', f.kelas.value, f.mapel.value); if (tugas) galatIsian(f); } else if (n === 'tgl' || n === 'jam') hitung(); else if (n === 'id_bab') { if (f.id_bab.value === '+') return babBaru(); galatIsian(f); } else return; E.ubah();
    });
    function babBaru() {
      var mp = f.mapel.value; dialog('<h2>Bab baru</h2><form novalidate><label class="isian"><span>Judul bab</span><input name="nama" maxlength="100" autocomplete="off" placeholder="Misalnya Eksponen"><span class="galat-isian" role="alert"></span></label><div class="dialog-aksi"><button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama">Tambah</button></div></form>', function (d) {
        var g = $('form', d); g.nama.focus(); g.addEventListener('submit', function (e) { e.preventDefault(); var nm = g.nama.value.trim(); if (!nm) return galatIsian(g, 'nama', 'Judul wajib diisi'); d.tutup(nm); });
      }).then(function (nm) { if (!nm) return E.pilihan('', f.kelas.value, mp); var idB = uuid(); Guru.langsung('bab.simpan', { id: idB, baru: true, id_mapel: mp, judul: nm }, function (d) { d.bab.push({ id: idB, mapel: mp, judul: nm, urutan: saudara('bab', mp).length + 1 }); }); p = Guru.peta; E.pilihan(idB); E.ubah(); });
    }
    $$('.tumbuh', f).forEach(function (t) { t.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); (t.name === 'judul' ? f.kelas : f.isi).focus(); } }); });
    f.isi.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); Alat.tebal(); }
    });
    f.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); simpanMateri(E.status); } });
    f.isi.addEventListener('paste', function (e) { var g = Array.prototype.filter.call((e.clipboardData || {}).files || [], function (x) { return /^image\//.test(x.type); })[0]; if (g) { e.preventDefault(); Alat.gambar(g); } });
    E.isi(kini); if (!m) f.judul.focus();
  };
  h.tutup = function () { if (E && E.lebar) removeEventListener('resize', E.lebar); if (E && E.cadang) { E.cadang.batal(); if (E.kotor && E.f) LS.set(E.kunciCad, E.salinan()); } };
  return h;
}
Aksi.ePulih = function () { var c = E.cad; if (E.kunciCad === JENIS[E.jenis].cad && c.id) E.id = c.id; $('#ePulih').remove(); E.isi(c); E.kotor = true; pesan('Tulisan dipulihkan. Simpan agar tidak hilang.', 'info'); };
Aksi.eBuang = function () { LS.del(E.kunciCad); $('#ePulih').remove(); };
Aksi.eTab = function (b) { $('.ed-dua').dataset.tab = b.dataset.t; $$('.ed-tab button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); }); };
Aksi.eSimpan = function (b) { simpanMateri(b.dataset.s, false, b); };
function simpanMateri(status, paksa, tombol) {
  if (E.sibuk) return; var e = E, f = e.f, tugas = e.jenis === 'tugas', J = JENIS[e.jenis], lamaS = e.status, q = { id: e.id, rev: e.rev, judul: f.judul.value.trim(), isi: f.isi.value, status: status }; galatIsian(f);
  if (tugas) { q.id_mapel = f.mapel.value; q.tenggat = e.tenggat(); } else { q.ringkasan = f.ringkasan.value.trim(); q.id_bab = f.id_bab.value; }
  if (!q.judul) return galatIsian(f, 'judul', 'Judul wajib diisi'); if (tugas ? !q.id_mapel : !q.id_bab || q.id_bab === '+') return galatIsian(f, tugas ? (f.kelas.value ? 'mapel' : 'kelas') : 'id_bab', tugas ? 'Pilih kelas dan mapel' : 'Pilih bab terlebih dahulu');
  if (!tugas && status === 'publish' && !q.isi.trim()) { if (!f.isi.offsetParent) Aksi.eTab($('.ed-tab [data-t=tulis]')); return galatIsian(f, 'isi', 'Isi materi masih kosong, belum bisa diterbitkan'); }
  if (paksa) q.paksa = true; e.sibuk = true; e.kotor = false; e.cadang.batal(); LS.set(e.kunciCad, e.salinan());
  var beres = sibuk(tombol || $(status === 'publish' ? '#eTerbit' : '#eDraft'), 'Menyimpan…');
  Guru.rantai.then(function () { return Guru.tulis(e.jenis + '.simpan', q, [['guru.peta', {}]]); }).then(function (r) {
    beres(); e.sibuk = false; e.rev = r.data.rev; e.status = r.data.status; Siswa.t = 0; if (r.sesudah[0] && r.sesudah[0].ok) Guru.terima(r.sesudah[0].data); else Guru.t = 0;
    e.simpanan[e.id] = { id: e.id, rev: r.data.rev, isi: q.isi.replace(/\r\n?/g, '\n') };
    if (!e.kotor) LS.del(e.kunciCad);
    if (e.kunciCad === J.cad) { LS.del(J.cad); e.kunciCad = 'st_cad_' + e.id; if (E === e && f.isConnected) { history.replaceState(null, '', J.tulis + '/' + e.id); Router.lama = location.hash; } }
    if (f.isConnected) { e.tombol(); $('#eCad').textContent = 'Tersimpan ' + jam(Date.now()); }
    pesan(status === 'publish' ? J.nama + (lamaS === 'publish' ? ' diperbarui' : ' diterbitkan') : lamaS === 'publish' ? J.nama + ' ditarik ke draft' : 'Draft disimpan', 'ok', status === 'publish' ? { teks: 'Lihat', fn: function () { Siswa.ambil().then(function () { Router.ke(J.lihat + e.id); }, function () { Router.ke(J.lihat + e.id); }); } } : null);
  }).catch(function (er) {
    beres(); e.sibuk = false; e.kotor = true;
    if (er.code === 'KONFLIK') return konfirmasi({ judul: J.nama + ' ini diubah di perangkat lain', isi: 'Timpa dengan tulisan di layar ini? Pilih Batal untuk menyalin dulu bagian yang Anda perlukan.', ya: 'Timpa', batal: 'Batal' }).then(function (ya) { if (ya) simpanMateri(status, true, tombol); });
    if (er.isi && er.isi.fields) { var k = Object.keys(er.isi.fields)[0]; return galatIsian(f, { id_mapel: 'mapel', tenggat: 'tgl' }[k] || k, er.isi.fields[k]); }
    pesan((er.message || 'Gagal menyimpan.') + ' Tulisan Anda aman di perangkat ini.', 'galat');
  });
}

/* ───── Tombol format. execCommand dipakai agar Ctrl+Z tetap bekerja. ───── */
function sisip(awal, akhir, contoh, blok, ganti) {        // ganti: 1 = timpa teks terpilih, 2 = sisipkan setelahnya
  var t = E.f.isi; if (!t.offsetParent) Aksi.eTab($('.ed-tab [data-t=tulis]')); t.focus();
  if (ganti === 2) t.setSelectionRange(t.selectionEnd, t.selectionEnd);
  var a = t.selectionStart, b = t.selectionEnd, v = t.value, pilih = (!ganti && v.slice(a, b)) || contoh || '';
  if (blok) { if (a && v.slice(0, a).slice(-2) !== '\n\n') awal = (v[a - 1] === '\n' ? '\n' : '\n\n') + awal; if (v.slice(b, b + 1) !== '\n') akhir += '\n'; }
  var s = awal + pilih + akhir, ok = false; try { ok = document.execCommand('insertText', false, s); } catch (e) { } if (!ok) t.setRangeText(s, a, b, 'end');
  t.setSelectionRange(a + awal.length, a + awal.length + pilih.length); E.ubah();
}
var Alat = {
  tebal: function () { sisip('**', '**', 'teks tebal'); }, judul: function () { sisip('## ', '\n', 'Judul bagian', 1); },
  daftar: function () { var t = E.f.isi, s = t.value.slice(t.selectionStart, t.selectionEnd); if (s.indexOf('\n') > 0) { t.focus(); var h = s.split('\n').map(function (x) { return x.trim() ? '- ' + x : x; }).join('\n'); if (!document.execCommand('insertText', false, h)) t.setRangeText(h); E.ubah(); } else sisip('- ', '\n', 'butir pertama', 1); },
  tabel: function () { sisip('', '\n', '| Kolom 1 | Kolom 2 | Kolom 3 |\n| --- | --- | --- |\n| isi | isi | isi |\n| isi | isi | isi |', 1, 2); },
  kode: function () { sisip('```python\n', '\n```\n', 'print("Halo")', 1); }, kotak: function () { sisip('> **Contoh soal**\n>\n> ', '\n>\n> 1. Langkah pertama\n> 2. Langkah kedua\n', 'Tulis soal di sini.', 1); },
  rumus: function () {
    var CEPAT = [['Pecahan', '\\frac{a}{b}'], ['Akar', '\\sqrt{x}'], ['Pangkat', 'x^{2}'], ['Indeks', 'x_{1}'], ['Sigma', '\\sum_{i=1}^{n} i'], ['Kali', ' \\times '], ['≤', ' \\le '], ['±', ' \\pm '], ['π', '\\pi '], ['°', '^{\\circ}']], t = E.f.isi, awal = t.value.slice(t.selectionStart, t.selectionEnd).replace(/^\$+|\$+$/g, '');
    dialog('<h2>Rumus</h2><form novalidate><label class="isian"><span>Tulis rumus (LaTeX)</span><textarea name="tex" rows="2" spellcheck="false" style="font-family:var(--mono);font-size:15px" placeholder="a^m \\times a^n = a^{m+n}"></textarea></label><div class="cepat">' + CEPAT.map(function (c, i) { return '<button type="button" data-i="' + i + '">' + c[0] + '</button>'; }).join('') + '</div><div class="rumus-coba" aria-live="polite"></div><fieldset class="pilihan"><legend>Letak</legend><label><input type="radio" name="letak" value="blok" checked>Baris sendiri</label><label><input type="radio" name="letak" value="baris">Di dalam kalimat</label></fieldset><div class="dialog-aksi"><button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama">Sisipkan</button></div></form>', function (d) {
      var f = $('form', d), x = f.tex, w = $('.rumus-coba', d); x.value = awal; x.focus();
      function gambar() { if (!window.katex) return void Md.muat('$').then(gambar, function () { }); if (!x.value.trim()) w.innerHTML = '<span style="color:var(--redup);font-size:14px">Hasil rumus muncul di sini</span>'; else katex.render(x.value, w, { displayMode: true, throwOnError: false, errorColor: 'var(--merah-teks)' }); }
      x.addEventListener('input', gambar); gambar();
      $('.cepat', d).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; x.setRangeText(CEPAT[b.dataset.i][1], x.selectionStart, x.selectionEnd, 'end'); x.focus(); gambar(); });
      f.addEventListener('submit', function (e) { e.preventDefault(); var v = x.value.trim().replace(/\n+/g, ' '); d.tutup(v ? { v: v, blok: f.letak.value === 'blok' } : null); });
    }).then(function (r) { if (r) sisip(r.blok ? '$$' : '$', r.blok ? '$$\n' : '$', r.v, r.blok, 1); });
  },
  gambar: function (berkas) {
    dialog('<h2>Gambar</h2><form novalidate><label class="jatuh"><input type="file" accept="image/*"><span class="pratinjau">' + ikon('unggah') + '</span><span class="nama">Seret gambar ke sini atau pilih berkas</span><small>Gambar dikecilkan otomatis sebelum diunggah</small></label><label class="isian"><span>Keterangan gambar</span><input name="ket" maxlength="150" autocomplete="off" placeholder="Misalnya grafik fungsi"></label><div class="bar-maju" hidden><i></i></div><div class="dialog-aksi"><button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama" disabled>Unggah</button></div></form>', function (d) {
      var f = $('form', d), j = $('.jatuh', d), kecil = null, kirimB = $('[type=submit]', f);
      function pilih(g) { if (!g) return; kirimB.disabled = true; $('.nama', d).textContent = 'Mengecilkan…'; kecilkan(g).then(function (k) { kecil = k; $('.pratinjau', d).innerHTML = '<img alt="" src="' + k.url + '">'; $('.nama', d).textContent = k.l + ' × ' + k.t + ' piksel, ' + Math.max(1, Math.round(k.blob.size / 1024)) + ' KB'; kirimB.disabled = false; f.ket.focus(); }, function () { $('.nama', d).textContent = 'Berkas ini bukan gambar yang bisa dibaca.'; }); }
      $('input[type=file]', d).addEventListener('change', function () { pilih(this.files[0]); }); if (berkas && berkas.type) pilih(berkas);
      ['dragover', 'dragleave', 'drop'].forEach(function (n) { j.addEventListener(n, function (e) { e.preventDefault(); j.classList.toggle('atas', n === 'dragover'); if (n === 'drop') pilih(e.dataTransfer.files[0]); }); });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); if (!kecil) return; var beres = sibuk(kirimB, 'Mengunggah…'); $('.bar-maju', d).hidden = false;
        Guru.tulis('gambar.unggah', { data: kecil.data }).then(function (r) { d.tutup('![' + f.ket.value.trim().replace(/[\[\]]/g, '') + '](' + r.data.ref + '#' + kecil.l + 'x' + kecil.t + ')'); }, function (er) { beres(); $('.bar-maju', d).hidden = true; pesan(er.message, 'galat'); });
      });
    }).then(function (v) { if (v) sisip('', '\n', v, 1, 2); });
  }
};
Aksi.eAlat = function (b) { Alat[b.dataset.a](); };
/* Lebar maksimal 1.200 px dan target di bawah 200 KB (PRD). Latar putih agar gambar transparan tetap terbaca di mode gelap. */
function kecilkan(berkas) {
  return new Promise(function (ok, gagal) {
    var g = new Image(), u = URL.createObjectURL(berkas); g.onerror = function () { URL.revokeObjectURL(u); gagal(); };
    g.onload = function () {
      URL.revokeObjectURL(u); var sk = Math.min(1, 1200 / g.naturalWidth, 2400 / g.naturalHeight), mutu = .86;
      (function coba() {
        var c = document.createElement('canvas'), l = c.width = Math.max(1, Math.round(g.naturalWidth * sk)), t = c.height = Math.max(1, Math.round(g.naturalHeight * sk)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, l, t); x.drawImage(g, 0, 0, l, t);
        c.toBlob(function (b) { if (b && b.type === 'image/webp') periksa(b); else c.toBlob(periksa, 'image/jpeg', mutu); }, 'image/webp', mutu);      // Safari lama tidak bisa WebP
        function periksa(b) {
          if (!b) return gagal(); if (b.size > 200 * 1024 && (mutu > .5 || sk * g.naturalWidth > 700)) { if (mutu > .5) mutu -= .12; else sk *= .82; return coba(); }
          var r = new FileReader(); r.onload = function () { ok({ blob: b, l: l, t: t, url: r.result, data: r.result.split(',')[1] }); }; r.readAsDataURL(b);
        }
      })();
    }; g.src = u;
  });
}

/* ───────────── Akun ───────────── */
Aksi.lihatSandi = function (b) { var i = $('input', b.parentNode), t = i.type === 'password'; i.type = t ? 'text' : 'password'; b.innerHTML = ikon(t ? 'matatutup' : 'mata'); b.setAttribute('aria-label', t ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); };
Aksi.keluar = function () { if (Guru.antre) return pesan('Masih menyimpan perubahan. Tunggu sebentar.', 'awas'); Guru.keluar(); Router.ke('#/', true); };
Aksi.gantiSandi = function () {
  tutupLaci(); dialog('<h2>Ganti kata sandi</h2><p>Perangkat lain yang sedang masuk akan keluar otomatis.</p><form novalidate>' + isianSandi('lama', 'Kata sandi lama', 'current-password') + isianSandi('baru', 'Kata sandi baru (minimal 8, huruf dan angka)', 'new-password') + '<div class="dialog-aksi"><button type="button" class="tbl" data-tutup>Batal</button><button type="submit" class="tbl utama">Ganti</button></div></form>', function (d) {
    var f = $('form', d); f.lama.focus(); f.addEventListener('submit', function (e) {
      e.preventDefault(); galatIsian(f); if (!f.lama.value) return galatIsian(f, 'lama', 'Wajib diisi'); if (f.baru.value.length < 8 || !/\d/.test(f.baru.value) || !/[A-Za-z]/.test(f.baru.value)) return galatIsian(f, 'baru', 'Minimal 8 karakter, berisi huruf dan angka');
      var beres = sibuk($('[type=submit]', f), 'Menyimpan…'); Guru.tulis('auth.gantiSandi', { lama: f.lama.value, baru: f.baru.value }).then(function (r) { Guru.simpanSesi(r.data); d.tutup(); pesan('Kata sandi diganti'); }, function (er) { beres(); var k = er.isi && er.isi.fields && Object.keys(er.isi.fields)[0]; if (k) galatIsian(f, k, er.isi.fields[k]); else pesan(er.message, 'galat'); });
    });
  });
};
