/* app.js — router, kerangka aplikasi, dan aksi tombol. */
'use strict';
var RUTE = [
  [/^\/?$/, 'beranda'], [/^\/kelas\/([\w-]+)$/, 'kelas'], [/^\/mapel$/, 'mapel'], [/^\/mapel\/([\w-]+)(?:\/(tugas))?$/, 'bab'], [/^\/tugas$/, 'tugas'], [/^\/tugas\/([\w-]+)$/, 'bacaTugas'], [/^\/jadwal$/, 'jadwal'], [/^\/cari$/, 'cari'], [/^\/materi\/([\w-]+)$/, 'materi'],
  [/^\/guru$/, 'login', 1], [/^\/guru\/materi$/, 'guruMateri', 1], [/^\/guru\/tugas$/, 'guruTugas', 1], [/^\/guru\/jadwal$/, 'guruJadwal', 1], [/^\/guru\/tulis-tugas(?:\/([\w-]+))?$/, 'guruTulisTugas', 1], [/^\/guru\/struktur$/, 'guruStruktur', 1], [/^\/guru\/tulis(?:\/([\w-]+))?$/, 'guruTulis', 1]
];
var Router = {
  kini: {}, seq: 0, gulir: {}, lama: '',
  urai: function (hash) {
    var j = (hash || '').replace(/^#/, '').split('?')[0];
    for (var i = 0; i < RUTE.length; i++) { var m = j.match(RUTE[i][0]); if (m) return { nama: RUTE[i][1], arg: m[1], arg2: m[2], guru: RUTE[i][2] }; }
    return { nama: 'beranda' };
  },
  tampil: function (diam) {
    var s = this, r = this.urai(location.hash), seq = ++this.seq;
    if (r.guru && !window.Guru) {                       // kode halaman guru hanya diunduh oleh guru
      if (!diam) this.pasang({ mode: 'polos', html: '<div class="tengah"><span class="putar"></span></div>', judul: 'Guru' });
      return muatSkrip('js/guru.js').then(function () { if (seq === s.seq) s.tampil(); }, function (e) { if (seq === s.seq) s.pasang({ mode: 'polos', html: layarGagal(e) }); });
    }
    var h = Halaman[r.nama](r.arg, r.arg2); if (!h) return;      // halaman mengalihkan ke rute lain
    this.pasang(h, diam);
    if (!r.guru) Siswa.segarkan(); else if (window.Guru && Guru.token()) Guru.segarkan();
  },
  pasang: function (h, diam) {
    var el = $('#isi'), y = window.scrollY, f = document.activeElement, kunciF = f && el.contains(f) ? f.dataset.k || f.id : '', sel = f && f.selectionStart;
    if (this.kini.tutup) this.kini.tutup();
    this.kini = h; Shell.gambar(h);
    var baruEl = document.createElement('div'); baruEl.className = 'hal' + (diam ? '' : ' masuk'); baruEl.innerHTML = h.html;
    el.replaceChildren(baruEl); document.title = (h.judul ? h.judul + ' · ' : '') + 'SainsTika LMS';
    if (h.pasang) h.pasang(baruEl, diam);
    if (diam) {
      window.scrollTo(0, y);
      if (kunciF) { var g = $('[data-k="' + kunciF + '"],#' + CSS.escape(kunciF), el); if (g) { g.focus({ preventScroll: true }); try { if (sel !== null && sel !== undefined) g.setSelectionRange(sel, sel); } catch (e) { } } }
    } else { window.scrollTo(0, this.kembali ? this.gulir[location.hash] || 0 : 0); if (this.lama) el.focus({ preventScroll: true }); }
  },
  /* Data berubah di latar → gambar ulang tanpa animasi, posisi gulir dan fokus tetap. */
  segarkan: function (paksa) {
    var h = this.kini; if (!paksa && h.sama && h.sama()) return;
    if (h.segarkan) return h.segarkan();
    this.tampil(true);
  },
  ke: function (hash, ganti) { this.kembali = false; if (location.hash === hash) return this.tampil(); if (ganti) { history.replaceState(null, '', hash); this.lama = hash; this.tampil(); } else { this._maju = true; location.hash = hash; } }
};
window.addEventListener('hashchange', function () {
  Router.kembali = !Router._maju; Router._maju = false; _gagalIsi = {}; _gagal = null; _ramai = false;
  tutupLaci(); Router.tampil(); Router.lama = location.hash;
});
window.addEventListener('scroll', tunda(function () { Router.gulir[location.hash] = window.scrollY; }, 80), { passive: true });
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* ───────────── Kerangka: sidebar (laptop), header + navigasi bawah (HP) ───────────── */
var MENU = {                                           // [halaman, tulisan di laptop, alamat, ikon, tulisan pendek di HP]
  siswa: [['beranda', 'Beranda', '#/', 'beranda'], ['mapel', 'Mapel', '#/mapel', 'mapel'], ['tugas', 'Tugas', '#/tugas', 'tugas'], ['jadwal', 'Jadwal Guru', '#/jadwal', 'jadwal', 'Jadwal'], ['cari', 'Cari', '#/cari', 'cari']],
  guru: [['guruMateri', 'Materi', '#/guru/materi', 'materi'], ['guruTugas', 'Tugas', '#/guru/tugas', 'tugas'], ['guruJadwal', 'Jadwal Saya', '#/guru/jadwal', 'jadwal', 'Jadwal'], ['guruStruktur', 'Struktur Kelas', '#/guru/struktur', 'struktur', 'Struktur']]
};
var Shell = {
  mode: '',
  tema: function () { var g = document.documentElement.dataset.tema === 'gelap'; return '<button type="button" class="ikon-tbl tema" data-aksi="tema" aria-label="' + (g ? 'Pakai mode terang' : 'Pakai mode gelap') + '">' + ikon(g ? 'matahari' : 'bulan') + '</button>'; },
  gambar: function (h) {
    var guru = h.mode === 'guru', b = document.body, k = Siswa.peta && Siswa.peta.kelas[Kelas.id()];
    b.dataset.mode = h.mode || 'siswa';
    if (this.mode !== h.mode) {
      this.mode = h.mode; var merek = '<a class="merek" href="' + (guru ? '#/guru/materi' : '#/') + '"><span>' + ikon('toga') + '</span><b>SainsTika<small>' + (guru ? 'Mode Guru' : 'Platform Belajar') + '</small></b></a>';
      var menu = function (hp) { return MENU[guru ? 'guru' : 'siswa'].map(function (m) { return '<a href="' + m[2] + '" data-nav="' + m[0] + '">' + ikon(m[3]) + '<span>' + (hp && m[4] || m[1]) + '</span></a>'; }).join(''); };
      $('#sisi').innerHTML = merek + '<nav aria-label="Menu utama">' + menu() + '</nav><div class="sisi-bawah">' + (guru ? '<button type="button" class="tema-sisi" data-aksi="tema"></button><a href="#/">' + ikon('mata') + '<span>Lihat sebagai siswa</span></a><button type="button" data-aksi="gantiSandi">' + ikon('kunci') + '<span>Ganti kata sandi</span></button><button type="button" class="keluar" data-aksi="keluar">' + ikon('keluar') + '<span>Keluar</span></button>' : '<a href="#/guru">' + ikon('masuk') + '<span>Masuk guru</span></a>') + '</div>';
      $('#bawah').innerHTML = menu(1);
    }
    $$('[data-nav]').forEach(function (a) { if (a.dataset.nav === h.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    /* Angka di menu Tugas: tugas kelas ini yang tenggatnya belum lewat. */
    var n = !guru && k ? Siswa.peta.tugasKelas(k.id).filter(function (t) { return !lewat(t.tenggat); }).length : 0;
    $$('[data-nav="tugas"]').forEach(function (a) { var i = $('.hitung', a); if (i) i.remove(); if (n) a.insertAdjacentHTML('beforeend', '<i class="hitung"><span class="sr">, belum lewat tenggat: </span>' + n + '</i>'); });
    $('#atas').innerHTML = (guru ? '<button type="button" class="ikon-tbl" data-aksi="laci" aria-label="Buka menu">' + ikon('menu') + '</button><b class="merek-hp">SainsTika · Mode Guru</b>'
      : h.kepala ? '<a class="ikon-tbl" href="' + h.kepala.href + '" aria-label="Kembali">' + ikon('mundur') + '</a><b class="judul-hp">' + esc(h.kepala.teks) + '</b>'
        : '<a class="merek-hp" href="#/">SainsTika</a><i class="isi-sisa"></i>' + (k ? '<a class="lencana l-kelas" href="#/" aria-label="Kelas terpilih ' + esc(k.nama) + ', ganti kelas">' + esc(k.nama) + '</a>' : '')) + this.tema();
    if (!$('#temaLaptop').innerHTML || this._t !== document.documentElement.dataset.tema) { this._t = document.documentElement.dataset.tema; $('#temaLaptop').innerHTML = this.tema(); }
    var ts = $('.tema-sisi'), g = this._t === 'gelap'; if (ts) ts.innerHTML = ikon(g ? 'matahari' : 'bulan') + '<span>' + (g ? 'Mode terang' : 'Mode gelap') + '</span>';
  }
};
function tutupLaci() { document.body.classList.remove('laci'); }

/* ───────────── Aksi tombol: satu pendengar untuk seluruh aplikasi ───────────── */
var Aksi = {
  tema: function () {
    var t = document.documentElement.dataset.tema === 'gelap' ? 'terang' : 'gelap'; document.documentElement.dataset.tema = t; try { localStorage.setItem('st_tema', t); } catch (e) { }
    warnaBilah(); Shell.gambar(Router.kini);
  },
  laci: function () { document.body.classList.toggle('laci'); },
  tutupLaci: tutupLaci,
  lewati: function () { $('#isi').focus(); },
  cobaLagi: function () { _gagal = null; _gagalIsi = {}; _ramai = false; Router.tampil(); },
  bersihCari: function () { _cari.q = ''; var i = $('#kotakCari'); i.value = ''; i.focus(); Router.kini.hasil(); },
  saringCari: function (b) { _cari.mapel = b.dataset.id; $$('.saring button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); Router.kini.hasil(); },
  pilihKelas: function (b) { Kelas.pilih(b.dataset.id); Router.tampil(); },
  saringTugas: function (b) { _tugas.mapel = b.dataset.id; Router.tampil(true); },
  pilihHari: function (b) { _jadwal.hari = +b.dataset.id; Router.tampil(true); },
  tipeSenin: function (b) { _jadwal.tipe = b.dataset.id; _jadwal.hari = 1; Router.tampil(true); },
  lompat: function (b) { var t = document.getElementById(b.dataset.ke); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); },
  bagikan: function () { window.open('https://wa.me/?text=' + encodeURIComponent(Router.kini.judul + '\n' + location.href), '_blank', 'noopener'); },
  salinKode: function (b) { salinTeks($('code', b.closest('.kode')).textContent).then(function (ok) { var s = $('span', b); s.textContent = ok ? 'Tersalin' : 'Gagal'; setTimeout(function () { s.textContent = 'Salin'; }, 1500); }); }
};
document.addEventListener('click', function (e) {
  var a = e.target.closest('a[href^="#/"]');
  if (a) { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; if (a.dataset.ganti) { e.preventDefault(); return Router.ke(a.getAttribute('href'), true); } if (a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); tutupLaci(); Router.kembali = false; Router.tampil(); } else Router._maju = true; return; }
  var b = e.target.closest('[data-aksi]'); if (b && Aksi[b.dataset.aksi]) Aksi[b.dataset.aksi](b, e);
});
/* Niat: jari menyentuh atau kursor mendekat → isi materi diambil sebelum klik selesai. */
['pointerover', 'touchstart', 'focusin'].forEach(function (ev) {
  document.addEventListener(ev, function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/materi/"],a[href^="#/tugas/"],a[href="#/guru"]'); if (!a) return;
    if (a.getAttribute('href') === '#/guru') return void muatSkrip('js/guru.js').catch(function () { });
    var u = a.getAttribute('href').split('/'), m = Siswa.peta && Siswa.peta[u[1]][u[2]]; if (m) { Isi.duluan([m], true); Md.muat((Isi.ada(m.id) || {}).isi).catch(function () { }); }
  }, { passive: true });
});
document.addEventListener('server-ramai', function () { if (_ramai) return; _ramai = true; if ($('#isi .kerangka')) Router.segarkan(true); });

/* Versi baru dari guru: ditanyakan ±tiap menit, hanya saat layar dilihat. Diam > 5 menit = tiap 3 menit. */
var _aktif = Date.now(), _acak = Math.random() * 8000;
['pointerdown', 'keydown', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { _aktif = Date.now(); }, { passive: true, capture: true }); });
/* Penanda "Sekarang" di jadwal pindah sendiri saat jam pelajaran berganti. */
var _tanda = '';
setInterval(function () {
  if (document.hidden) return; var n = Router.kini.nav, p = n === 'guruJadwal' ? window.Guru && Guru.peta : n === 'jadwal' || n === 'beranda' ? Siswa.peta : null; if (!p) { _tanda = ''; return; }
  var t = n + tandaWaktu(p), ganti = _tanda && _tanda.indexOf(n) === 0 && _tanda !== t; _tanda = t; if (ganti) Router.segarkan(true);
}, 5000);
setInterval(function () { if (document.hidden || document.body.dataset.mode !== 'siswa') return; Siswa.segarkan((Date.now() - _aktif < 3e5 ? 42000 : 180000) + _acak); }, 5000);
document.addEventListener('visibilitychange', function () { if (!document.hidden && document.body.dataset.mode === 'siswa') Siswa.segarkan(); });
window.addEventListener('online', function () { if (_gagal || Object.keys(_gagalIsi).length) Aksi.cobaLagi(); });

function warnaBilah() { $('meta[name="theme-color"]').content = document.documentElement.dataset.tema === 'gelap' ? '#0F172A' : '#FFFFFF'; }
warnaBilah();
if (API.contoh()) { document.body.classList.add('contoh'); $('#pitaContoh').hidden = false; }
Siswa.pulih();
Router.lama = location.hash; Router.kembali = false; Router.tampil(); Router.lama = Router.lama || '#/';
saatSenggang(function () { Md.muat('').catch(function () { }); });
if ('serviceWorker' in navigator && /^https:/.test(location.protocol) && !API.contoh()) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
