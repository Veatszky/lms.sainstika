/* inti.js — alat bantu, klien API, dan lapisan data.
   Prinsip kecepatan: tampilkan yang sudah ada di perangkat SEKARANG, periksa versi baru di latar. */
'use strict';
var VERSI = '1.2.1', VERSI_BACKEND = '1.2.0';       // backend paling lama yang mendukung tampilan ini

/* ───────────── Alat bantu ───────────── */
function $(s, akar) { return (akar || document).querySelector(s); }
function $$(s, akar) { return Array.prototype.slice.call((akar || document).querySelectorAll(s)); }
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function tunda(fn, ms) { var t; function f() { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { t = null; fn.apply(s, a); }, ms); } f.batal = function () { clearTimeout(t); t = null; }; return f; }
function salinObjek(o) { return JSON.parse(JSON.stringify(o)); }
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  return Array.prototype.map.call(b, function (x, i) { return ([4, 6, 8, 10].indexOf(i) >= 0 ? '-' : '') + ('0' + x.toString(16)).slice(-2); }).join('');
}
/* Penyimpanan perangkat; browser yang melarangnya tetap bisa memakai aplikasi. */
var LS = {
  get: function (k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? def : v; } catch (e) { return def; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
};
var SS = {
  get: function (k, def) { try { var v = JSON.parse(sessionStorage.getItem(k)); return v === null ? def : v; } catch (e) { return def; } },
  set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  del: function (k) { try { sessionStorage.removeItem(k); } catch (e) { } }
};
var _skrip = {};
function muatSkrip(src) {
  return _skrip[src] = _skrip[src] || new Promise(function (ok, gagal) {
    var s = document.createElement('script'); s.src = src + '?v=' + VERSI; s.async = false;
    s.onload = ok; s.onerror = function () { delete _skrip[src]; s.remove(); gagal(new GalatApi('JARINGAN', 'Sebagian aplikasi gagal dimuat. Periksa koneksi.')); };
    document.head.appendChild(s);
  });
}
function muatGaya(href) {
  return _skrip[href] = _skrip[href] || new Promise(function (ok) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href + '?v=' + VERSI; l.onload = l.onerror = ok; document.head.appendChild(l);
  });
}
function saatSenggang(fn) { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 2000 }); else setTimeout(fn, 400); }

/* ───────────── Waktu ───────────── */
var HARI = 864e5;
function tgl(iso, opsi) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('id-ID', opsi || { day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); }
function jam(t) { return new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); }
function baru(iso) { var s = Date.now() - Date.parse(iso); return s < 7 * HARI && s > -HARI; }
function lalu(iso) {
  var a = new Date(), b = new Date(iso); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
  var n = Math.round((a - b) / HARI); return n <= 0 ? 'Hari ini' : n === 1 ? 'Kemarin' : n < 30 ? n + ' hari lalu' : tgl(iso);
}

var NAMA_HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
function hariIni() { return (new Date().getDay() + 6) % 7 + 1; }                      // 1 = Senin
function titik(j) { return String(j).replace(':', '.'); }                            // 07:00 → 07.00
function rentang(j) { return titik(j.mulai) + (j.selesai ? ' - ' + titik(j.selesai) : ''); }
/* Tenggat 'YYYY-MM-DDTHH:MM'. Pukul 23:59 berarti "sampai akhir hari", jamnya tidak perlu ditulis. */
function lewat(t) { return !!t && Date.parse(t) + 6e4 <= Date.now(); }
function tenggatPendek(t) {
  if (!t) return 'Tanpa tenggat';
  if (lewat(t)) return 'Lewat ' + tgl(t, { day: 'numeric', month: 'short' });
  var a = new Date(), b = new Date(t), j = /23:59$/.test(t) ? '' : ' ' + titik(t.slice(11));
  a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); var n = Math.round((b - a) / HARI);
  return n === 0 ? 'Hari ini' + j : n === 1 ? 'Besok' + j : n < 7 ? n + ' hari lagi' : tgl(t, { day: 'numeric', month: 'short' });
}
function tenggatPanjang(t) { return tgl(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (/23:59$/.test(t) ? '' : ' pukul ' + titik(t.slice(11))); }
function lencanaTenggat(t) { var d = t && !lewat(t) && Date.parse(t) - Date.now() < 2 * HARI; return '<span class="lencana ' + (d ? 'l-dekat' : !t || lewat(t) ? 'l-draft' : 'l-biasa') + '">' + ikon('jam') + tenggatPendek(t) + '</span>'; }
/* Yang paling dekat tenggatnya di atas, lalu yang tanpa tenggat, terakhir yang sudah lewat. */
function urutTugas(a, b) {
  function k(x) { return !x.tenggat ? 1 : lewat(x.tenggat) ? 2 : 0; }
  var i = k(a), j = k(b);
  if (i !== j) return i - j;
  if (i === 1) return a.rev < b.rev ? 1 : -1;
  return (a.tenggat < b.tenggat ? -1 : a.tenggat > b.tenggat ? 1 : 0) * (i === 2 ? -1 : 1);
}

/* ───────────── Pemberitahuan & dialog ───────────── */
function pesan(teks, jenis, aksi) {                   // jenis: ok | galat | info | awas
  var w = $('#pesan'), d = document.createElement('div'); jenis = jenis || 'ok';
  d.className = 'pesan p-' + jenis; d.setAttribute('role', jenis === 'galat' ? 'alert' : 'status');
  d.innerHTML = ikon({ ok: 'cekbulat', galat: 'galat', info: 'info', awas: 'awas' }[jenis]) + '<span>' + esc(teks) + '</span>';
  if (aksi) { var b = document.createElement('button'); b.type = 'button'; b.textContent = aksi.teks; b.onclick = function () { d.remove(); aksi.fn(); }; d.appendChild(b); }
  while (w.children.length > 2) w.firstChild.remove();
  w.appendChild(d); setTimeout(function () { d.classList.add('pergi'); setTimeout(function () { d.remove(); }, 200); }, aksi || jenis === 'galat' ? 6500 : 3200);
}
/* Membuka <dialog>. Nilai kembali lewat d.tutup(nilai). */
function dialog(html, pasang) {
  return new Promise(function (ok) {
    var d = document.createElement('dialog'), hasil = null; d.className = 'dialog'; d.innerHTML = html;
    d.tutup = function (v) { hasil = v === undefined ? null : v; d.close(); };
    d.addEventListener('close', function () { d.remove(); ok(hasil); });
    /* Hanya klik di luar kotak yang menutup. Firefox melaporkan scrollbar sebagai dialog itu sendiri, jadi letak kursornya diperiksa. */
    d.addEventListener('mousedown', function (e) { var r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.tutup(); });
    d.addEventListener('click', function (e) { var b = e.target.closest('[data-tutup]'); if (b) d.tutup(b.dataset.tutup || null); });
    document.body.appendChild(d); d.showModal(); if (pasang) pasang(d);
  });
}
function konfirmasi(o) {
  return dialog('<h2>' + esc(o.judul) + '</h2><p>' + esc(o.isi) + '</p><div class="dialog-aksi">' +
    (o.batal === null ? '' : '<button type="button" class="tbl" data-tutup>' + esc(o.batal || 'Batal') + '</button>') +
    '<button type="button" class="tbl ' + (o.bahaya ? 'bahaya' : 'utama') + '" data-tutup="ya" autofocus>' + (o.bahaya ? ikon('sampah') : '') + esc(o.ya) + '</button></div>').then(function (v) { return v === 'ya'; });
}
function salinTeks(t) {
  function lama() { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; (document.querySelector('dialog[open]') || document.body).appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } a.remove(); return ok; }
  return navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(t).then(function () { return true; }, lama) : Promise.resolve(lama());
}

/* ───────────── Klien API ───────────── */
function GalatApi(code, message, isi) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.isi = isi || {}; }
GalatApi.prototype = Object.create(Error.prototype);

var API = {
  url: (window.APP_CONFIG || {}).GAS_URL || '', token: '', antre: null, ms: 0,
  contoh: function () { return !!window.APP_CONFIG && !this.url; },           // config.js gagal dimuat ≠ mode contoh
  /* Satu perjalanan ke server. Hanya BACA dan SERVER_BUSY yang diulang otomatis (maks. 3 kali, jeda acak
     agar satu kelas tidak mengulang bersamaan). TULIS yang putus di jalan tidak diulang diam-diam. */
  kirim: function (action, payload, o) {
    var self = this, coba = 0; o = o || {};
    function sekali() {
      if (self.contoh()) return muatContoh().then(function () { return Contoh.panggil(action, payload, self.token); });
      var ctrl = window.AbortController ? new AbortController() : null, w = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batas || 30000);
      return fetch(self.url, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // text/plain = tanpa preflight CORS
        body: JSON.stringify({ action: action, token: self.token, payload: payload || {} }), signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) { return r.text(); }).then(function (t) {
        clearTimeout(w); try { return JSON.parse(t); } catch (e) { throw new GalatApi('RAMAI', 'Server sedang ramai.'); }   // GAS membalas HTML saat kuota bersamaan penuh
      }, function (e) { clearTimeout(w); throw e; });
    }
    function ulang(er) {
      if (coba >= 3) throw er;
      coba++; if (o.saatUlang) o.saatUlang(coba); document.dispatchEvent(new CustomEvent('server-ramai'));
      return jeda(400 * Math.pow(2, coba - 1) + Math.random() * 700 * coba).then(jalan);
    }
    function jalan() {
      return sekali().then(function (r) {
        self.ms = r.ms;
        if (!r.ok && r.error && r.error.code === 'SERVER_BUSY') return ulang(new GalatApi('RAMAI', 'Server sedang ramai. Coba lagi sebentar.'));
        return r;
      }, function (e) {
        var er = e instanceof GalatApi ? e : new GalatApi('JARINGAN', navigator.onLine === false ? 'Tidak ada koneksi internet.' : 'Tidak dapat terhubung ke server.');
        if (o.tulis || navigator.onLine === false) throw er;
        return ulang(er);
      });
    }
    return jalan();
  },
  hasil: function (r) { if (r && r.ok) return r.data; var e = (r && r.error) || {}; throw new GalatApi(e.code, e.message, e); },
  /* BACA: semua permintaan pada saat yang sama digabung menjadi satu 'batch'. */
  baca: function (action, payload) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self.kuras(); }, 0); }
      self.antre.push({ c: { action: action, payload: payload || {} }, ok: ok, gagal: gagal });
    });
  },
  kuras: function () {
    var self = this, q = this.antre; this.antre = null;
    while (q.length) (function (paket) {
      self.kirim('batch', { calls: paket.map(function (x) { return x.c; }) }).then(function (r) {
        var d = self.hasil(r); paket.forEach(function (x, i) { try { x.ok(self.hasil(d[i])); } catch (e) { x.gagal(e); } });
      }).catch(function (e) { paket.forEach(function (x) { x.gagal(e); }); });
    })(q.splice(0, 10));
  },
  /* TULIS: 'sesudah' = data yang ingin langsung diterima di perjalanan yang sama. */
  tulis: function (action, payload, sesudah, o) {
    var self = this, p = Object.assign({}, payload); if (sesudah) p._sesudah = sesudah;
    return this.kirim(action, p, Object.assign({ tulis: true, batas: 60000 }, o)).then(function (r) { return { data: self.hasil(r), sesudah: r.sesudah || [] }; });
  }
};
function muatContoh() { return muatSkrip('js/demo/logika.js').then(function () { return muatSkrip('js/demo/demo.js'); }); }

/* ───────────── Struktur (peta) siap pakai ───────────── */
function Peta(d) {
  var p = this; this.d = d;
  ['kelas', 'mapel', 'bab', 'materi', 'tugas', 'jadwal'].forEach(function (t) { p[t] = {}; d[t] = d[t] || []; d[t].forEach(function (x) { p[t][x.id] = x; }); });
  function grup(t, k) { var g = {}; d[t].forEach(function (x) { (g[x[k]] = g[x[k]] || []).push(x); }); Object.keys(g).forEach(function (i) { g[i].sort(function (a, b) { return a.urutan - b.urutan; }); }); return function (id) { return g[id] || []; }; }
  this.mapelDari = grup('mapel', 'kelas'); this.babDari = grup('bab', 'mapel'); this.materiDari = grup('materi', 'bab');
  var gt = {}; d.tugas.forEach(function (x) { (gt[x.mapel] = gt[x.mapel] || []).push(x); });
  this.tugasDari = function (id) { return (gt[id] || []).slice().sort(urutTugas); };
  d.senin = d.senin || 'upacara'; d.jadwal.forEach(function (j) { j.jenis = j.jenis || ''; j.nama = j.nama || ''; j.tipe = j.tipe || ''; });
  this.semuaJadwal = d.jadwal.filter(function (j) { return j.jenis || p.mapel[j.mapel]; }).sort(function (a, b) { return a.hari - b.hari || (a.mulai < b.mulai ? -1 : a.mulai > b.mulai ? 1 : 0); });
  this.semuaKelas = d.kelas.slice().sort(function (a, b) { return a.urutan - b.urutan; });
}
Peta.prototype.jalur = function (m) { var b = this.bab[m.bab], mp = this.mapel[b ? b.mapel : m.mapel], k = mp && this.kelas[mp.kelas]; return { bab: b, mapel: mp, kelas: k }; };
Peta.prototype.materiMapel = function (id) { var p = this; return this.babDari(id).reduce(function (a, b) { return a.concat(p.materiDari(b.id)); }, []); };
Peta.prototype.materiKelas = function (id) { var p = this; return this.mapelDari(id).reduce(function (a, m) { return a.concat(p.materiMapel(m.id)); }, []); };

Peta.prototype.tugasKelas = function (id) { var p = this; return this.mapelDari(id).reduce(function (a, m) { return a.concat(p.tugasDari(m.id)); }, []).sort(urutTugas); };

/* ───────────── Data siswa: struktur + isi materi, disimpan di perangkat ───────────── */
var Siswa = {
  peta: null, v: '', t: 0, janji: null,
  pulih: function () { var s = API.contoh() ? null : LS.get('st_peta'); if (s && s.peta) { this.peta = new Peta(s.peta); this.v = s.v; } },
  terima: function (r) {                               // r = {v, sama} atau {v, peta}
    this.t = Date.now(); if (r.sama && this.peta) return false;
    var berubah = this.v !== r.v; this.v = r.v; this.peta = new Peta(r.peta);
    if (!API.contoh()) LS.set('st_peta', { v: r.v, peta: r.peta });
    Isi.bersihkan(); return berubah;
  },
  ambil: function () {
    var s = this; if (this.janji) return this.janji;
    var awal = window.__awal; window.__awal = null;
    var j = awal ? awal.janji.then(function (d) {
      var r = API.hasil(d[0]); if (d[1] && d[1].ok) Isi.simpan(d[1].data); return r;
    }).catch(function () { document.dispatchEvent(new CustomEvent('server-ramai')); return API.baca('publik.peta', { v: s.v }); }) : API.baca('publik.peta', { v: this.v });
    return this.janji = j.then(function (r) { s.janji = null; return s.terima(r); }, function (e) { s.janji = null; throw e; });
  },
  /* Dipanggil di setiap perpindahan halaman; server hanya ditanya bila data berumur > 30 detik. */
  segarkan: function (umur) {
    if (Date.now() - this.t < (umur === undefined ? 30000 : umur)) return;
    this.ambil().then(function (berubah) { if (berubah) Router.segarkan(); }).catch(function () { });
  }
};
var Isi = {
  c: {}, janji: {},
  ada: function (id) { if (this.c[id]) return this.c[id]; var s = API.contoh() ? null : LS.get('st_isi_' + id); return s ? (this.c[id] = s) : null; },
  /* Isi yang nomor versinya sama dengan struktur = pasti terbaru, tidak perlu bertanya ke server. */
  terbaru: function (m) { var s = this.ada(m.id); return s && s.rev >= m.rev ? s : null; },
  simpan: function (d) {
    this.c[d.id] = { rev: d.rev, isi: d.isi }; if (API.contoh()) return;
    var k = 'st_isi_' + d.id, daftar = LS.get('st_isi', []).filter(function (x) { return x !== d.id; }); daftar.push(d.id);
    while (daftar.length > 80) LS.del('st_isi_' + daftar.shift());
    while (!LS.set(k, this.c[d.id]) && daftar.length > 1) LS.del('st_isi_' + daftar.shift());      // penyimpanan penuh: buang yang paling lama
    LS.set('st_isi', daftar);
  },
  ambil: function (id) {
    var s = this; return this.janji[id] = this.janji[id] || API.baca(Siswa.peta && Siswa.peta.tugas[id] ? 'publik.tugas' : 'publik.materi', { id: id }).then(function (d) { delete s.janji[id]; s.simpan(d); return d; }, function (e) { delete s.janji[id]; throw e; });
  },
  /* Ambil lebih dulu yang hampir pasti dibuka. Mode hemat data hanya mengambil saat jari menyentuh. */
  duluan: function (daftar, segera) {
    var s = this, net = navigator.connection || {}; if (!segera && (net.saveData || /2g/.test(net.effectiveType || ''))) return;
    daftar = daftar.filter(function (m) { return m && !s.terbaru(m) && !s.janji[m.id]; }).slice(0, 8); if (!daftar.length) return;
    function f() { daftar.forEach(function (m) { if (!s.terbaru(m)) s.ambil(m.id).catch(function () { }); }); }
    if (segera) f(); else setTimeout(f, 150 + Math.random() * 600);                                // jeda acak: satu kelas tidak meminta serentak
  },
  bersihkan: function () {                             // materi yang ditarik/dihapus guru ikut hilang dari perangkat
    var p = Siswa.peta, c = this.c; Object.keys(c).forEach(function (id) { if (!p.materi[id] && !p.tugas[id]) delete c[id]; });
    var d = LS.get('st_isi', []); if (!d.length || API.contoh()) return;
    LS.set('st_isi', d.filter(function (id) { if (p.materi[id] || p.tugas[id]) return true; LS.del('st_isi_' + id); return false; }));
  }
};
