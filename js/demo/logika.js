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
  var ANAK = { Kelas: ['Mapel', 'id_kelas', 'mapel'], Mapel: ['Bab', 'id_mapel', 'bab'], Bab: ['Materi', 'id_bab', 'materi'] };
  var INDUK = { Mapel: 'id_kelas', Bab: 'id_mapel', Materi: 'id_bab' };
  var MAKS_ISI = 400000;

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
    return { kelas: kelas, mapel: mapel, bab: bab, materi: materi };
  }
  /* v = sidik isi peta. Bila perangkat sudah punya versi yang sama, server cukup menjawab {sama:true}. */
  function peta(guru, p) {
    var h = LMS.env.ingat(guru ? 'peta_guru' : 'peta_siswa', function () { var d = susunPeta(guru); return { v: LMS.env.sidik(JSON.stringify(d)), peta: d }; });
    return p && p.v === h.v ? { v: h.v, sama: true } : { v: h.v, peta: h.peta };
  }
  A['publik.peta'] = { fn: function (p) { return peta(false, p); } };
  A['guru.peta'] = { guru: true, fn: function (p) { return peta(true, p); } };

  /* ───── Isi materi ───── */
  A['publik.materi'] = {
    fn: function (p) {
      var hilang = 'Materi ini tidak ditemukan atau sedang ditarik oleh guru.';
      var m = db().get('Materi', String(p.id || ''));
      if (!m || m.status !== 'publish') throw galat('TIDAK_ADA', hilang);
      var b = db().get('Bab', m.id_bab), mp = b && db().get('Mapel', b.id_mapel), k = mp && db().get('Kelas', mp.id_kelas);
      if (!k || !ya(k.aktif)) throw galat('TIDAK_ADA', hilang);
      return { id: m.id_materi, rev: String(m.diperbarui), isi: LMS.env.konten.baca(m.id_materi, m.diperbarui) };
    }
  };
  A['guru.materi'] = {
    guru: true,
    fn: function (p) { var m = wajibAda('Materi', p.id); return { id: m.id_materi, rev: String(m.diperbarui), isi: LMS.env.konten.baca(m.id_materi, m.diperbarui) }; }
  };

  A['materi.simpan'] = {
    guru: true, tulis: true,
    fn: function (p) {
      var judul = teks(p.judul, 'judul', 'Judul', 120, true), ringkasan = teks(p.ringkasan, 'ringkasan', 'Ringkasan', 200, false);
      var isi = String(p.isi === undefined || p.isi === null ? '' : p.isi).replace(/\r\n?/g, '\n');
      var status = p.status === 'publish' ? 'publish' : 'draft';
      if (!p.id_bab || !db().get('Bab', String(p.id_bab))) throw salah('id_bab', 'Pilih bab terlebih dahulu');
      if (status === 'publish' && !isi.trim()) throw salah('isi', 'Isi materi masih kosong, belum bisa diterbitkan');
      if (isi.length > MAKS_ISI) throw salah('isi', 'Isi materi terlalu panjang. Bagi menjadi beberapa materi.');
      var id = idBaru(p.id), lama = db().get('Materi', id), kini = new Date(LMS.env.now()).toISOString();
      if (!lama && p.rev) throw galat('TIDAK_ADA', 'Materi ini sudah dihapus di perangkat lain.');
      if (lama && !p.paksa && String(p.rev || '') !== String(lama.diperbarui)) {
        /* Simpan pertama mungkin sudah berhasil tetapi balasannya hilang di jalan: isi sama = bukan konflik. */
        var sama = lama.judul === judul && lama.id_bab === p.id_bab && lama.status === status && LMS.env.konten.baca(id, lama.diperbarui) === isi;
        if (sama) return { id: id, rev: String(lama.diperbarui), status: lama.status };
        throw galat('KONFLIK', 'Materi ini sudah diubah di perangkat lain.');
      }
      LMS.env.konten.tulis(id, kini, isi);
      var baris = { id_bab: p.id_bab, judul: judul, ringkasan: ringkasan, status: status, diperbarui: kini };
      if (!lama || lama.id_bab !== p.id_bab) baris.urutan = urutBerikut('Materi', 'id_bab', p.id_bab);
      if (lama) db().update('Materi', id, baris); else { baris.id_materi = id; db().insert('Materi', baris); }
      return { id: id, rev: kini, status: status };
    }
  };
  A['materi.status'] = {
    guru: true, tulis: true,
    fn: function (p) {
      var m = wajibAda('Materi', p.id), status = p.status === 'publish' ? 'publish' : 'draft', ubah = { status: status };
      if (status === 'publish' && m.status !== 'publish') {
        var isi = LMS.env.konten.baca(m.id_materi, m.diperbarui);
        if (!isi.trim()) throw galat('VALIDASI', 'Isi materi masih kosong, belum bisa diterbitkan');
        ubah.diperbarui = new Date(LMS.env.now()).toISOString();
        LMS.env.konten.pindahRev(m.id_materi, ubah.diperbarui, isi);
      }
      db().update('Materi', m.id_materi, ubah);
      return { id: m.id_materi, status: status, rev: String(m.diperbarui) };
    }
  };
  A['materi.hapus'] = {
    guru: true, tulis: true,
    fn: function (p) { var id = String(p.id || ''); if (db().get('Materi', id)) { db().remove('Materi', id); LMS.env.konten.hapus(id); } return { id: id }; }
  };

  /* ───── Struktur: kelas, mapel, bab ───── */
  function simpan(t, p, baris, induk) {
    var kunci = LMS.env.kunciTabel[t], id = p.id ? String(p.id) : '';
    if (id && db().get(t, id)) { db().update(t, id, baris); return { id: id }; }
    if (id && !p.baru) throw galat('TIDAK_ADA', 'Data sudah tidak ada. Muat ulang halaman.');
    baris[kunci] = idBaru(id);
    baris.urutan = urutBerikut(t, induk, induk && baris[induk]);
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
      if (!LMS.env.kunciTabel[p.tabel] || !Array.isArray(p.ids)) throw galat('VALIDASI', 'Urutan tidak valid.');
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
      var a = ANAK[p.tabel]; if (!a) throw galat('VALIDASI', 'Data tidak dikenal.');
      var id = String(p.id || ''), n = db().all(a[0]).filter(function (r) { return r[a[1]] === id; }).length;
      if (n) throw galat('MASIH_BERISI', p.tabel + ' ini masih berisi ' + n + ' ' + a[2] + '. Pindahkan atau hapus dulu.');
      db().remove(p.tabel, id); return { id: id };
    }
  };
})();
