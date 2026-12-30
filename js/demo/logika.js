/**
 * Logika.gs — aturan aplikasi, tanpa menyentuh layanan Google secara langsung.
 * Semua akses data lewat LMS.env, sehingga berkas yang sama dipakai di server dan di mode contoh browser.
 *
 * Tiap aksi: { guru: butuh login?, tulis: mengubah data?, fn: function (p) {...} }
 */
var LMS = { A: {}, env: null };

(function () {
  var A = LMS.A, WARNA = ['biru', 'merah', 'oranye'];
  var IKON = ['hitung', 'monitor', 'kode', 'labu', 'buku', 'atom', 'globe', 'sigma'];
  var JENJANG = ['SMP', 'SMA/SMK'];
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var ANAK = { Kelas: [['Mapel', 'id_kelas', 'mapel']], Mapel: [['Bab', 'id_mapel', 'bab'], ['Tugas', 'id_mapel', 'tugas'], ['Jadwal', 'id_mapel', 'jadwal']], Bab: [['Materi', 'id_bab', 'materi']] };
  var INDUK = { Mapel: 'id_kelas', Bab: 'id_mapel', Materi: 'id_bab' };
  var MAKS_ISI = 400000;
  /* Materi menempel pada bab, tugas menempel pada mapel. Cara simpan, terbit, dan hapusnya sama. */
  var TULISAN = {
    Materi: { kunci: 'id_materi', induk: 'Bab', kolom: 'id_bab', pilih: 'Pilih bab terlebih dahulu', sebut: 'Materi', aksi: 'materi' },
    Tugas: { kunci: 'id_tugas', induk: 'Mapel', kolom: 'id_mapel', pilih: 'Pilih mapel terlebih dahulu', sebut: 'Tugas', aksi: 'tugas' }
  };
  var KEGIATAN = { istirahat: 'Istirahat', ekskul: 'Ekskul', upacara: 'Upacara', rapat: 'Rapat', lain: 'Kegiatan' };
  var JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

  function galat(code, pesan, tambahan) { var e = new Error(pesan); e.code = code; e.tambahan = tambahan || null; return e; }
  function salah(kolom, pesan) { var f = {}; f[kolom] = pesan; return galat('VALIDASI', pesan, { fields: f }); }
  function teks(v, kolom, nama, maks, wajib) {
    v = String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
    if (wajib && !v) throw salah(kolom, nama + ' wajib diisi');
    if (v.length > maks) throw salah(kolom, nama + ' maksimal ' + maks + ' karakter');
    return v;
  }
  function pilih(v, daftar, bawaan) { return daftar.indexOf(v) >= 0 ? v : bawaan; }
  function ya(v) { return v === true || String(v).toLowerCase() === 'true'; }
  function db() { return LMS.env.db; }
  function wajibAda(t, id, pesan) { var r = db().get(t, String(id || '')); if (!r) throw galat('TIDAK_ADA', pesan || 'Data sudah tidak ada. Muat ulang halaman.'); return r; }
  function urutBerikut(t, induk, id) {
    return db().all(t).reduce(function (m, r) { return !induk || r[induk] === id ? Math.max(m, Number(r.urutan) || 0) : m; }, 0) + 1;
  }
  /* ID boleh dibuat di perangkat guru agar tombol yang tertekan dua kali tidak menggandakan data. */
  function idBaru(id) { return UUID.test(id || '') ? String(id).toLowerCase() : LMS.env.uuid(); }

  /* ───── Peta: seluruh struktur dalam satu respons kecil, tanpa isi materi ───── */
  function susunPeta(guru) {
    var urut = function (a, b) { return a.urutan - b.urutan; };
    var kelas = db().all('Kelas').filter(function (k) { return guru || ya(k.aktif); }).map(function (k) {
      var o = { id: k.id_kelas, nama: String(k.nama), jenjang: String(k.jenjang), urutan: Number(k.urutan) || 0 };
      if (guru) o.aktif = ya(k.aktif);
      return o;
    }).sort(urut);
    var adaK = {}, adaM = {}, adaB = {}, isiB = {};
    kelas.forEach(function (k) { adaK[k.id] = 1; });
    var mapel = db().all('Mapel').filter(function (m) { return adaK[m.id_kelas]; }).map(function (m) {
      adaM[m.id_mapel] = 1;
      return { id: m.id_mapel, kelas: m.id_kelas, nama: String(m.nama), warna: pilih(m.warna, WARNA, 'biru'), ikon: pilih(m.ikon, IKON, 'buku'), urutan: Number(m.urutan) || 0 };
    }).sort(urut);
    var bab = db().all('Bab').filter(function (b) { return adaM[b.id_mapel]; }).map(function (b) {
      adaB[b.id_bab] = 1;
      return { id: b.id_bab, mapel: b.id_mapel, judul: String(b.judul), urutan: Number(b.urutan) || 0 };
    }).sort(urut);
    var materi = db().all('Materi').filter(function (m) { return adaB[m.id_bab] && (guru || m.status === 'publish'); }).map(function (m) {
      isiB[m.id_bab] = 1;
      var o = { id: m.id_materi, bab: m.id_bab, judul: String(m.judul), ringkasan: String(m.ringkasan || ''), urutan: Number(m.urutan) || 0, rev: String(m.diperbarui) };
      if (guru) o.status = m.status === 'publish' ? 'publish' : 'draft';
      return o;
    }).sort(urut);
    if (!guru) bab = bab.filter(function (b) { return isiB[b.id]; });   // siswa tidak melihat bab kosong
    var tugas = db().all('Tugas').filter(function (t) { return adaM[t.id_mapel] && (guru || t.status === 'publish'); }).map(function (t) {
      var o = { id: t.id_tugas, mapel: t.id_mapel, judul: String(t.judul), tenggat: String(t.tenggat || ''), rev: String(t.diperbarui) };
      if (guru) o.status = t.status === 'publish' ? 'publish' : 'draft';
      return o;
    });
    var jadwal = db().all('Jadwal').filter(function (j) { return j.jenis || adaM[j.id_mapel]; }).map(function (j) {
      var o = { id: j.id_jadwal, hari: Number(j.hari) || 1, mulai: String(j.mulai), selesai: String(j.selesai || ''), mapel: j.jenis ? '' : j.id_mapel, tempat: String(j.tempat || '') };
      if (j.jenis) { o.jenis = pilih(String(j.jenis), Object.keys(KEGIATAN), 'lain'); o.nama = String(j.nama || KEGIATAN[o.jenis]); }
      if (o.hari === 1 && j.tipe) o.tipe = String(j.tipe);
      return o;
    }).sort(function (a, b) { return a.hari - b.hari || (a.mulai < b.mulai ? -1 : a.mulai > b.mulai ? 1 : 0); });
    return { kelas: kelas, mapel: mapel, bab: bab, materi: materi, tugas: tugas, jadwal: jadwal, senin: tipeSenin() };
  }
  function tipeSenin() { var r = db().get('Setelan', 'senin'); return r && r.nilai === 'biasa' ? 'biasa' : 'upacara'; }
  /* v = sidik isi peta. Bila perangkat sudah punya versi yang sama, server cukup menjawab {sama:true}. */
  function peta(guru, p) {
    var h = LMS.env.ingat(guru ? 'peta_guru' : 'peta_siswa', function () { var d = susunPeta(guru); return { v: LMS.env.sidik(JSON.stringify(d)), peta: d }; });
    return p && p.v === h.v ? { v: h.v, sama: true } : { v: h.v, peta: h.peta };
  }
  A['publik.peta'] = { fn: function (p) { return peta(false, p); } };
  A['guru.peta'] = { guru: true, fn: function (p) { return peta(true, p); } };

  /* ───── Materi dan tugas ───── */
  function tenggat(v) {                              // 'YYYY-MM-DDTHH:MM' menurut jam sekolah, atau kosong
    v = String(v || ''); if (!v) return '';
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    if (!m || !JAM.test(m[4]) || d.getUTCMonth() !== m[2] - 1) throw salah('tenggat', 'Tanggal tenggat tidak valid');
    return v;
  }
  Object.keys(TULISAN).forEach(function (t) {
    var c = TULISAN[t];
    function balas(r) { return { id: r[c.kunci], rev: String(r.diperbarui), isi: LMS.env.konten.baca(r[c.kunci], r.diperbarui) }; }

    A['publik.' + c.aksi] = {
      fn: function (p) {
        var hilang = c.sebut + ' ini tidak ditemukan atau sedang ditarik oleh guru.', r = db().get(t, String(p.id || ''));
        if (!r || r.status !== 'publish') throw galat('TIDAK_ADA', hilang);
        var i = db().get(c.induk, r[c.kolom]), mp = i && (t === 'Materi' ? db().get('Mapel', i.id_mapel) : i), k = mp && db().get('Kelas', mp.id_kelas);
        if (!k || !ya(k.aktif)) throw galat('TIDAK_ADA', hilang);
        return balas(r);
      }
    };
    A['guru.' + c.aksi] = { guru: true, fn: function (p) { return balas(wajibAda(t, p.id)); } };

    A[c.aksi + '.simpan'] = {
      guru: true, tulis: true,
      fn: function (p) {
        var baris = { judul: teks(p.judul, 'judul', 'Judul', 120, true), status: p.status === 'publish' ? 'publish' : 'draft' }, induk = String(p[c.kolom] || '');
        if (t === 'Materi') baris.ringkasan = teks(p.ringkasan, 'ringkasan', 'Ringkasan', 200, false); else baris.tenggat = tenggat(p.tenggat);
        var isi = String(p.isi === undefined || p.isi === null ? '' : p.isi).replace(/\r\n?/g, '\n');
        if (!induk || !db().get(c.induk, induk)) throw salah(c.kolom, c.pilih);
        baris[c.kolom] = induk;
        if (t === 'Materi' && baris.status === 'publish' && !isi.trim()) throw salah('isi', 'Isi materi masih kosong, belum bisa diterbitkan');
        if (isi.length > MAKS_ISI) throw salah('isi', 'Tulisan terlalu panjang. Bagi menjadi beberapa bagian.');
        var id = idBaru(p.id), lama = db().get(t, id), kini = new Date(LMS.env.now()).toISOString();
        if (!lama && p.rev) throw galat('TIDAK_ADA', c.sebut + ' ini sudah dihapus di perangkat lain.');
        if (lama && !p.paksa && String(p.rev || '') !== String(lama.diperbarui)) {
          /* Simpan pertama mungkin sudah berhasil tetapi balasannya hilang di jalan: isi sama = bukan konflik. */
          var sama = Object.keys(baris).every(function (k) { return String(lama[k] || '') === String(baris[k]); }) && LMS.env.konten.baca(id, lama.diperbarui) === isi;
          if (sama) return { id: id, rev: String(lama.diperbarui), status: lama.status };
          throw galat('KONFLIK', c.sebut + ' ini sudah diubah di perangkat lain.');
        }
        LMS.env.konten.tulis(id, kini, isi);
        baris.diperbarui = kini;
        if (t === 'Materi' && (!lama || lama.id_bab !== induk)) baris.urutan = urutBerikut('Materi', 'id_bab', induk);
        if (lama) db().update(t, id, baris); else { baris[c.kunci] = id; db().insert(t, baris); }
        return { id: id, rev: kini, status: baris.status };
      }
    };
    A[c.aksi + '.status'] = {
      guru: true, tulis: true,
      fn: function (p) {
        var r = wajibAda(t, p.id), id = r[c.kunci], status = p.status === 'publish' ? 'publish' : 'draft', ubah = { status: status };
        if (status === 'publish' && r.status !== 'publish') {
          var isi = LMS.env.konten.baca(id, r.diperbarui);
          if (t === 'Materi' && !isi.trim()) throw galat('VALIDASI', 'Isi materi masih kosong, belum bisa diterbitkan');
          ubah.diperbarui = new Date(LMS.env.now()).toISOString();
          LMS.env.konten.pindahRev(id, ubah.diperbarui, isi);
        }
        db().update(t, id, ubah);
        return { id: id, status: status, rev: String(ubah.diperbarui || r.diperbarui) };
      }
    };
    A[c.aksi + '.hapus'] = {
      guru: true, tulis: true,
      fn: function (p) { var id = String(p.id || ''); if (db().get(t, id)) { db().remove(t, id); LMS.env.konten.hapus(id); } return { id: id }; }
    };
  });

  /* ───── Jadwal guru: mengajar dan kegiatan lain, berulang tiap minggu ───── */
  function simpanJadwal(p) {
    var hari = Number(p.hari), mulai = String(p.mulai || ''), selesai = String(p.selesai || ''), jenis = String(p.jenis || '');
    if (!(hari >= 1 && hari <= 7) || hari % 1) throw salah('hari', 'Pilih hari');
    if (!JAM.test(mulai)) throw salah('mulai', 'Jam mulai wajib diisi');
    if (selesai && !JAM.test(selesai)) throw salah('selesai', 'Jam selesai tidak valid');
    if (selesai && selesai <= mulai) throw salah('selesai', 'Jam selesai harus setelah jam mulai');
    if (jenis && !KEGIATAN.hasOwnProperty(jenis)) throw salah('jenis', 'Pilih jenis kegiatan');
    if (!jenis && (!p.id_mapel || !db().get('Mapel', String(p.id_mapel)))) throw salah('id_mapel', 'Pilih kelas dan mapel');
    return simpan('Jadwal', p, {
      hari: hari, mulai: mulai, selesai: selesai, id_mapel: jenis ? '' : String(p.id_mapel), tempat: teks(p.tempat, 'tempat', 'Tempat', 80, false),
      jenis: jenis, nama: jenis ? teks(p.nama, 'nama', 'Nama kegiatan', 60, false) || KEGIATAN[jenis] : '', tipe: hari === 1 ? pilih(p.tipe, ['upacara', 'biasa'], '') : ''
    }, null, true);
  }
  A['jadwal.simpan'] = { guru: true, tulis: true, fn: simpanJadwal };
  A['jadwal.hapus'] = { guru: true, tulis: true, fn: function (p) { var id = String(p.id || ''); db().remove('Jadwal', id); return { id: id }; } };
  /* Beberapa jadwal sekaligus: satu kiriman, satu kali tulis, gagal satu = tidak ada yang berubah. */
  A['jadwal.kelola'] = {
    guru: true, tulis: true,
    fn: function (p) {
      var d = Array.isArray(p.daftar) ? p.daftar : [], h = Array.isArray(p.hapus) ? p.hapus : [];
      if (d.length + h.length > 100) throw galat('VALIDASI', 'Terlalu banyak jadwal dalam satu kiriman.');
      h.forEach(function (id) { db().remove('Jadwal', String(id)); });
      return { ids: d.map(function (x) { return simpanJadwal(x || {}).id; }) };
    }
  };
  A['jadwal.senin'] = {
    guru: true, tulis: true,
    fn: function (p) {
      var t = p.tipe === 'biasa' ? 'biasa' : 'upacara';
      if (db().get('Setelan', 'senin')) db().update('Setelan', 'senin', { nilai: t }); else db().insert('Setelan', { kunci: 'senin', nilai: t });
      return { tipe: t };
    }
  };

  /* ───── Struktur: kelas, mapel, bab ───── */
  function simpan(t, p, baris, induk, tanpaUrutan) {
    var kunci = LMS.env.kunciTabel[t], id = p.id ? String(p.id) : '';
    if (id && db().get(t, id)) { db().update(t, id, baris); return { id: id }; }
    if (id && !p.baru) throw galat('TIDAK_ADA', 'Data sudah tidak ada. Muat ulang halaman.');
    baris[kunci] = idBaru(id);
    if (!tanpaUrutan) baris.urutan = urutBerikut(t, induk, induk && baris[induk]);
    db().insert(t, baris);
    return { id: baris[kunci] };
  }
  A['kelas.simpan'] = {
    guru: true, tulis: true,
    fn: function (p) { return simpan('Kelas', p, { nama: teks(p.nama, 'nama', 'Nama kelas', 40, true), jenjang: pilih(p.jenjang, JENJANG, 'SMP'), aktif: p.aktif !== false }); }
  };
  A['mapel.simpan'] = {
    guru: true, tulis: true,
    fn: function (p) {
      wajibAda('Kelas', p.id_kelas, 'Kelas sudah tidak ada.');
      return simpan('Mapel', p, { id_kelas: p.id_kelas, nama: teks(p.nama, 'nama', 'Nama mapel', 60, true), warna: pilih(p.warna, WARNA, 'biru'), ikon: pilih(p.ikon, IKON, 'buku') }, 'id_kelas');
    }
  };
  A['bab.simpan'] = {
    guru: true, tulis: true,
    fn: function (p) { wajibAda('Mapel', p.id_mapel, 'Mapel sudah tidak ada.'); return simpan('Bab', p, { id_mapel: p.id_mapel, judul: teks(p.judul, 'judul', 'Judul bab', 100, true) }, 'id_mapel'); }
  };
  A['struktur.urut'] = {
    guru: true, tulis: true,
    fn: function (p) {
      if (['Kelas', 'Mapel', 'Bab', 'Materi'].indexOf(p.tabel) < 0 || !Array.isArray(p.ids)) throw galat('VALIDASI', 'Urutan tidak valid.');
      var kunci = LMS.env.kunciTabel[p.tabel], induk = INDUK[p.tabel], ayah = null, n = 0;
      p.ids.forEach(function (id) {
        var r = db().get(p.tabel, String(id)); if (!r) return;           // sudah dihapus di perangkat lain
        if (induk) { if (ayah === null) ayah = r[induk]; if (r[induk] !== ayah) return; }
        n++; if (Number(r.urutan) !== n) db().update(p.tabel, r[kunci], { urutan: n });
      });
      return { jumlah: n };
    }
  };
  A['struktur.hapus'] = {
    guru: true, tulis: true,
    fn: function (p) {
      if (!ANAK.hasOwnProperty(p.tabel)) throw galat('VALIDASI', 'Data tidak dikenal.');
      var id = String(p.id || '');
      var isi = ANAK[p.tabel].map(function (a) { var n = db().all(a[0]).filter(function (r) { return r[a[1]] === id; }).length; return n ? n + ' ' + a[2] : ''; }).filter(Boolean).join(', ');
      if (isi) throw galat('MASIH_BERISI', p.tabel + ' ini masih berisi ' + isi + '. Pindahkan atau hapus dulu.');
      db().remove(p.tabel, id); return { id: id };
    }
  };
})();
