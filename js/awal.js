/* awal.js — berjalan sebelum halaman digambar: memasang tema (tanpa kedip) dan
   meminta data lebih dulu, sehingga jaringan sudah bekerja selagi skrip lain dimuat. */
(function () {
  function baca(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var t = baca('st_tema');
  if (t !== 'terang' && t !== 'gelap') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'gelap' : 'terang';
  document.documentElement.dataset.tema = t;

  var url = (window.APP_CONFIG || {}).GAS_URL, m = location.hash.match(/^#\/(materi|tugas)\/([\w-]+)/);
  if (!url || /^#\/guru/.test(location.hash) || !window.fetch) return;
  var v = ''; try { v = JSON.parse(baca('st_peta')).v; } catch (e) { }
  var minta = [{ action: 'publik.peta', payload: { v: v } }];
  if (m && !baca('st_isi_' + m[2])) minta.push({ action: 'publik.' + m[1], payload: { id: m[2] } });   // tautan dari WhatsApp: struktur + isi dalam 1 panggilan
  window.__awal = {
    id: minta[1] && m[2],
    janji: fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'batch', payload: { calls: minta } }) })
      .then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw 0; return r.data; })
  };
  window.__awal.janji.catch(function () { });
})();
