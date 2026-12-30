/* render.js — Markdown + rumus LaTeX + kode menjadi halaman yang rapi dan aman.
   Pustaka dimuat dari situs sendiri (tanpa CDN) dan hanya saat dibutuhkan. KaTeX hanya bila ada rumus. */
'use strict';
var Md = {
  adaRumus: function (t) { return /\$|\\\(|\\\[/.test(t); },
  muat: function (t) {
    var j = [muatSkrip('vendor/marked.js'), muatSkrip('vendor/purify.js')];
    if (this.adaRumus(t || '')) j.push(muatSkrip('vendor/katex/katex.min.js'), muatGaya('vendor/katex/katex.min.css'));
    return Promise.all(j).then(function () { Md.pasangMarked(); });
  },
  siap: function (t) { return !!(window.marked && window.DOMPurify && this._ok && (!this.adaRumus(t) || window.katex)); },
  pasangMarked: function () {
    if (this._ok) return; this._ok = true;
    function tex(kelas) { return function (t) { return '<span class="' + kelas + '" data-tex="' + esc(t.tex) + '"></span>'; }; }
    marked.use({
      gfm: true, breaks: true,
      extensions: [{
        name: 'rumusBlok', level: 'block',
        start: function (s) { var m = s.match(/\$\$|\\\[/); return m ? m.index : undefined; },
        tokenizer: function (s) { var m = /^\$\$([\s\S]+?)\$\$[ \t]*(?:\n|$)/.exec(s) || /^\\\[([\s\S]+?)\\\][ \t]*(?:\n|$)/.exec(s); if (m) return { type: 'rumusBlok', raw: m[0], tex: m[1].trim() }; },
        renderer: tex('rumus blok')
      }, {
        name: 'rumus', level: 'inline',
        start: function (s) { var m = s.match(/\$|\\\(/); return m ? m.index : undefined; },
        tokenizer: function (s) {
          var m = /^\\\(([\s\S]+?)\\\)/.exec(s) || /^\$\$([^$\n]+)\$\$/.exec(s);
          if (!m) { m = /^\$((?:\\.|[^$\\\n])+)\$(?!\d)/.exec(s); if (m && (/^\s/.test(m[1]) || /\s$/.test(m[1]))) m = null; }   // "$5 dan $10" bukan rumus
          if (m) return { type: 'rumus', raw: m[0], tex: m[1].trim() };
        },
        renderer: tex('rumus')
      }],
      renderer: {
        image: function (t) {
          var h = String(t.href || ''), u = h.match(/#(\d{1,5})x(\d{1,5})$/), src = h.replace(/#\d+x\d+$/, ''), cad = '';
          var d = src.match(/^drive:([\w-]+)$/); if (d) { src = 'https://lh3.googleusercontent.com/d/' + d[1] + '=w1200'; cad = 'https://drive.google.com/thumbnail?id=' + d[1] + '&sz=w1200'; }
          if (!/^(https:\/\/|data:image\/(png|jpeg|webp);)/.test(src)) return '';
          return '<span class="gambar"><img src="' + esc(src) + '" alt="' + esc(t.text) + '" loading="lazy" decoding="async"' + (u ? ' width="' + u[1] + '" height="' + u[2] + '"' : '') + (cad ? ' data-cadangan="' + esc(cad) + '"' : '') + '>' + (t.text ? '<span class="ket">' + esc(t.text) + '</span>' : '') + '</span>';
        }
      }
    });
  },
  /* Mengembalikan elemen <div class="isi"> yang sudah jadi. */
  buat: function (teks) {
    var el = document.createElement('div'); el.className = 'isi';
    el.innerHTML = DOMPurify.sanitize(marked.parse(String(teks || '')), {
      FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'object', 'embed', 'svg', 'math', 'audio', 'video', 'dialog'], FORBID_ATTR: ['style', 'id', 'name', 'srcset'], ALLOWED_URI_REGEXP: /^(?:https?:\/\/|mailto:|tel:|#)/i
    });
    $$('.rumus[data-tex]', el).forEach(function (r) {
      try { katex.render(r.dataset.tex, r, { displayMode: r.classList.contains('blok'), throwOnError: false, errorColor: 'var(--merah)', maxExpand: 200, maxSize: 20 }); } catch (e) { r.textContent = r.dataset.tex; }
      r.removeAttribute('data-tex'); if (r.classList.contains('blok')) { r.tabIndex = 0; if (r.parentNode.tagName === 'P' && r.parentNode.childNodes.length === 1) r.parentNode.replaceWith(r); }
    });
    $$('img:not([src])', el).forEach(function (g) { g.remove(); });
    $$('table', el).forEach(function (t) { var w = document.createElement('div'); w.className = 'gulir'; w.tabIndex = 0; t.replaceWith(w); w.appendChild(t); });
    $$('pre > code', el).forEach(function (c) {
      var b = (c.className.match(/language-([\w+#-]+)/) || [])[1] || '', teksKode = c.textContent.replace(/\n$/, ''), w = document.createElement('div');
      w.className = 'kode'; w.innerHTML = '<div class="kode-atas"><span>' + esc(NAMA_BAHASA[b.toLowerCase()] || b || 'Kode') + '</span><button type="button" data-aksi="salinKode">' + ikon('salin') + '<span>Salin</span></button></div><pre tabindex="0"><code>' + warnaiKode(teksKode, b) + '</code></pre>';
      c.parentNode.replaceWith(w);
    });
    $$('a[href]', el).forEach(function (a) { if (a.getAttribute('href').charAt(0) === '#') return; a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    $$('h1', el).forEach(function (h) { var b = document.createElement('h2'); b.append.apply(b, Array.prototype.slice.call(h.childNodes)); h.replaceWith(b); });   // H1 milik judul halaman
    $$('h2', el).forEach(function (h, i) { h.id = 'bagian-' + (i + 1); });
    return el;
  }
};
/* Gambar Drive gagal dimuat → coba alamat cadangan sekali, lalu tampilkan keterangan. */
document.addEventListener('error', function (e) {
  var g = e.target; if (!g || g.tagName !== 'IMG') return;
  if (g.dataset.cadangan) { g.src = g.dataset.cadangan; g.removeAttribute('data-cadangan'); return; }
  var w = g.closest('.gambar'); if (w) w.classList.add('rusak');
}, true);

/* ───── Pewarna kode kecil (2 KB) untuk bahasa yang umum di pelajaran Informatika ───── */
var NAMA_BAHASA = { python: 'Python', py: 'Python', js: 'JavaScript', javascript: 'JavaScript', html: 'HTML', css: 'CSS', java: 'Java', cpp: 'C++', 'c++': 'C++', c: 'C', php: 'PHP', sql: 'SQL', text: 'Teks', txt: 'Teks', pseudocode: 'Pseudocode' };
function warnaiKode(s, bahasa) {
  var b = String(bahasa).toLowerCase(), py = /^(py|python)$/.test(b), sql = b === 'sql';
  if (/^(html|xml)$/.test(b)) return esc(s).replace(/(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?)([\w-]+)|(&quot;.*?&quot;)/g, function (m, k, a, t, q) { return k ? '<i class="k-kom">' + k + '</i>' : q ? '<i class="k-str">' + q + '</i>' : a + '<i class="k-kun">' + t + '</i>'; });
  if (!b || /^(text|txt|pseudocode)$/.test(b)) return esc(s);
  var kunci = py ? 'and as assert break class continue def del elif else except False finally for from global if import in is lambda None not or pass raise return True try while with yield'
    : sql ? 'select from where insert into values update set delete create table primary key foreign references join inner left right on and or not null order by group having limit as distinct count sum avg min max'
      : 'abstract auto bool boolean break case catch char class const continue default delete do double echo else enum extends false final float for foreach function if implements import in include int interface let long namespace new null private protected public return short static string String struct switch this throw true try typeof using var void while';
  var set = {}; kunci.split(' ').forEach(function (k) { set[k] = 1; });
  var kom = py ? '#[^\\n]*' : sql ? '--[^\\n]*' : '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/' + (/^(cpp|c\+\+|c)$/.test(b) ? '|^[ \\t]*#[^\\n]*' : '');
  var re = new RegExp('(' + kom + ')|("""[\\s\\S]*?"""|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)|\\b(\\d[\\w.]*)|([A-Za-z_$][\\w$]*)', 'gm'), h = '', i = 0, m;
  while ((m = re.exec(s))) {
    h += esc(s.slice(i, m.index)); i = re.lastIndex;
    var k = m[1] ? 'kom' : m[2] ? 'str' : m[3] ? 'ang' : set[sql ? m[4].toLowerCase() : m[4]] ? 'kun' : s.charAt(i) === '(' ? 'fun' : '';
    h += k ? '<i class="k-' + k + '">' + esc(m[0]) + '</i>' : esc(m[0]);
  }
  return h + esc(s.slice(i));
}
