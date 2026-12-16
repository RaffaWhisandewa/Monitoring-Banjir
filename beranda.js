/* beranda.js
   Papan duga, status besar, grafik, peta skematik, dan tabel sensor. */
(function () {
  'use strict';
  const B = window.Banjir;
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- Papan duga ---------- */
  function buatDuga(svg, cfg) {
    const top = 24, bot = 424, x0 = 46, lebar = 38;
    const Y = function (v) { return bot - (v - cfg.min) / (cfg.max - cfg.min) * (bot - top); };
    let h = '';
    for (let v = cfg.min, i = 0; v < cfg.max; v += cfg.langkah, i++) {
      const a = Y(Math.min(cfg.max, v + cfg.langkah)), b = Y(v);
      h += '<rect x="' + x0 + '" y="' + a.toFixed(1) + '" width="' + lebar + '" height="' + (b - a).toFixed(1) + '" fill="' + (i % 2 ? '#d9e4ec' : '#ffffff') + '"/>';
    }
    cfg.zona.forEach(function (z) {
      h += '<rect x="' + (x0 + lebar + 4) + '" y="' + Y(z[1]).toFixed(1) + '" width="8" height="' + (Y(z[0]) - Y(z[1])).toFixed(1) + '" fill="var(--' + z[2] + ')"/>';
      const lv = B.LEVEL.find(function (l) { return l.id === z[2]; });
      h += '<text x="' + (x0 + lebar + 18) + '" y="' + (Y(z[0]) - 5).toFixed(1) + '" class="d-teks d-zona">' + lv.nama + (z[2] === 'aman' ? '' : ' ' + z[0]) + '</text>';
    });
    h += '<rect x="' + x0 + '" y="' + top + '" width="' + lebar + '" height="' + (bot - top) + '" fill="none" stroke="var(--tinta)" stroke-width="2"/>';
    for (let v = cfg.min; v <= cfg.max; v += cfg.label) {
      h += '<line x1="' + (x0 - 7) + '" x2="' + x0 + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="var(--tinta)" stroke-width="1.5"/>';
      h += '<text x="' + (x0 - 10) + '" y="' + (Y(v) + 3.5).toFixed(1) + '" text-anchor="end" class="d-teks">' + v + '</text>';
    }
    if (cfg.puncak) {
      h += '<line x1="' + (x0 - 8) + '" x2="' + (x0 + lebar + 14) + '" y1="' + Y(cfg.puncak).toFixed(1) + '" y2="' + Y(cfg.puncak).toFixed(1) + '" class="d-puncak"/>';
      h += '<text x="' + (x0 + lebar + 18) + '" y="' + (Y(cfg.puncak) + 4).toFixed(1) + '" class="d-puncak-teks">Puncak 300</text>';
    }
    h += '<rect class="air" x="' + (x0 - 5) + '" y="' + bot + '" width="' + (lebar + 10) + '" height="0" fill="var(--air)" opacity="0.58"/>';
    h += '<line class="permukaan" x1="' + (x0 - 8) + '" x2="' + (x0 + lebar + 6) + '" y1="' + bot + '" y2="' + bot + '" stroke="var(--air)" stroke-width="3"/>';
    h += '<path class="penanda" d="M' + (x0 - 9) + ' ' + bot + ' l-10 -6 v12 z" fill="var(--tinta)"/>';
    svg.innerHTML = h;

    const air = svg.querySelector('.air'), perm = svg.querySelector('.permukaan'), tanda = svg.querySelector('.penanda');
    let tampil = cfg.min, target = cfg.min, rafId = null;
    const reduksi = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function gambar() {
      const v = Math.min(cfg.max, Math.max(cfg.min, tampil));
      const y = Y(v);
      air.setAttribute('y', y.toFixed(1));
      air.setAttribute('height', Math.max(0, bot - y).toFixed(1));
      perm.setAttribute('y1', y.toFixed(1)); perm.setAttribute('y2', y.toFixed(1));
      tanda.setAttribute('transform', 'translate(0 ' + (y - bot).toFixed(1) + ')');
    }
    function langkah() {
      const selisih = target - tampil;
      if (Math.abs(selisih) < 0.05) { tampil = target; gambar(); rafId = null; return; }
      tampil += selisih * 0.14;
      gambar();
      rafId = requestAnimationFrame(langkah);
    }
    gambar();
    return function (nilai) {
      target = nilai;
      if (reduksi) { tampil = nilai; gambar(); return; }
      if (rafId === null) rafId = requestAnimationFrame(langkah);
    };
  }

  const setGang = buatDuga(document.querySelector('#duga-gang svg'), {
    min: 0, max: 100, langkah: 5, label: 10,
    zona: [[0, 20, 'aman'], [20, 50, 'waspada'], [50, 80, 'siaga'], [80, 100, 'awas']]
  });
  const setSungai = buatDuga(document.querySelector('#duga-sungai svg'), {
    min: 100, max: 320, langkah: 10, label: 20, puncak: 300,
    zona: [[100, 200, 'aman'], [200, 240, 'waspada'], [240, 270, 'siaga'], [270, 320, 'awas']]
  });

  /* ---------- Peta skematik ---------- */
  const peta = document.getElementById('peta');
  (function bangunPeta() {
    let h = '';
    h += '<rect x="0" y="18" width="650" height="52" fill="#b4bfc7"/>';
    h += '<line x1="12" x2="640" y1="44" y2="44" stroke="#eef2f4" stroke-width="2.5" stroke-dasharray="16 12"/>';
    h += '<text x="24" y="38" class="p-label">Jalan besar</text>';
    // bantaran dan sungai
    h += '<rect x="676" y="70" width="224" height="350" fill="#cdd9d2"/>';
    h += '<rect id="p-sungai" x="761" y="70" width="139" height="350" fill="var(--air)" opacity="0.88"/>';
    [[800, 120], [840, 190], [812, 270], [858, 330], [790, 380]].forEach(function (p) {
      h += '<path d="M' + p[0] + ' ' + p[1] + ' q8 -6 16 0 t16 0" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>';
    });
    h += '<text x="826" y="408" class="p-label" style="fill:#fff">Sungai</text>';
    // gang
    h += '<rect x="330" y="70" width="90" height="350" fill="#dfe6ea"/>';
    h += '<rect id="p-genang" x="330" y="70" width="90" height="350" fill="var(--air)" opacity="0"/>';
    // rumah
    const kiri = [[64, 118], [192, 124]], kanan = [[434, 92], [536, 106]];
    for (let r = 0; r < 4; r++) {
      const y = 92 + r * 82;
      kiri.concat(kanan).forEach(function (c, i) {
        h += '<rect x="' + c[0] + '" y="' + y + '" width="' + c[1] + '" height="62" fill="#d4dce2" stroke="#9fb0bd"/>';
        h += '<rect x="' + c[0] + '" y="' + y + '" width="' + c[1] + '" height="14" fill="#b9c5ce"/>';
        h += '<rect x="' + (c[0] + 10 + (i % 2) * 6) + '" y="' + (y + 30) + '" width="14" height="32" fill="#9fb0bd"/>';
      });
    }
    // saluran samping dan sampah
    h += '<rect x="404" y="70" width="16" height="350" fill="#8d9ba6"/>';
    [[408, 100], [414, 128], [409, 160], [413, 196], [408, 222], [415, 300], [409, 330], [413, 362], [408, 396], [414, 262], [410, 118]].forEach(function (p, i) {
      h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (2.6 + (i % 3) * 0.6) + '" fill="' + (i % 2 ? '#d9d2c3' : '#6f7a83') + '"/>';
    });
    // tanggul
    h += '<rect x="650" y="70" width="26" height="350" fill="#aab5bd" stroke="#7d8b95"/>';
    h += '<text transform="translate(668 392) rotate(-90)" class="p-label">Tanggul</text>';
    // panah ke jalan besar
    h += '<path d="M366 118 v-34 m-8 10 l8 -12 l8 12" fill="none" stroke="var(--tinta-2)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
    h += '<text x="364" y="136" text-anchor="middle" class="p-kecil">ke jalan besar</text>';
    h += '<text id="p-genang-teks" x="364" y="408" text-anchor="middle" class="p-genang"></text>';
    // sensor
    h += '<g id="p-s1"><rect x="334" y="232" width="66" height="36" fill="#fff" stroke="#9fb0bd"/><text x="341" y="247" class="p-kecil">gang-01</text><text id="p-n1" x="341" y="263" class="p-nilai">0 cm</text></g>';
    h += '<circle id="p-t1" cx="412" cy="250" r="9" fill="var(--aman)" stroke="#fff" stroke-width="3"/>';
    h += '<g id="p-s2"><rect x="696" y="232" width="100" height="36" fill="#fff" stroke="#9fb0bd"/><text x="703" y="247" class="p-kecil">sungai-01</text><text id="p-n2" x="703" y="263" class="p-nilai">0 cm</text></g>';
    h += '<circle id="p-t2" cx="663" cy="250" r="9" fill="var(--aman)" stroke="#fff" stroke-width="3"/>';
    peta.innerHTML = h;
  })();

  function perbaruiPeta(r) {
    const el = function (id) { return document.getElementById(id); };
    el('p-genang').setAttribute('opacity', Math.min(0.78, r.gang / 90 * 0.78).toFixed(2));
    el('p-genang-teks').textContent = r.gang >= 5 ? 'genangan ' + r.gang + ' cm' : '';
    const tepi = 790 - Math.max(0, (r.sungai - 100)) / (B.PUNCAK - 100) * (790 - 676);
    el('p-sungai').setAttribute('x', tepi.toFixed(1));
    el('p-sungai').setAttribute('width', (900 - tepi).toFixed(1));
    el('p-n1').textContent = r.gang + ' cm';
    el('p-n2').textContent = r.sungai + ' cm';
    el('p-t1').setAttribute('fill', 'var(--' + B.LEVEL[r.ig].id + ')');
    el('p-t2').setAttribute('fill', 'var(--' + B.LEVEL[r.is].id + ')');
  }

  /* ---------- Grafik ---------- */
  let seri = 'gang', menitGrafik = -1, seriGambar = '', skenarioGambar = '';
  document.querySelectorAll('.tab button').forEach(function (b) {
    b.addEventListener('click', function () {
      seri = b.dataset.seri;
      document.querySelectorAll('.tab button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      menitGrafik = -1;
      B.tik();
    });
  });

  /* ---------- Blok verifikasi ---------- */
  let sigVerif = '';
  function perbaruiVerifikasi() {
    const daf = B.daftarDraf();
    const menunggu = daf.filter(function (d) { return d.status === 'menunggu'; });
    const terkirim = daf.filter(function (d) { return d.status === 'terkirim'; }).sort(function (a, b) { return b.dikirim - a.dikirim; });
    const sig = menunggu.length + '|' + (terkirim[0] ? terkirim[0].id : '');
    if (sig === sigVerif) return;
    sigVerif = sig;
    const k = document.getElementById('verifikasi');
    if (menunggu.length) {
      k.className = 'verifikasi menunggu';
      k.innerHTML = '<strong>' + menunggu.length + ' draf peringatan menunggu admin.</strong> Belum ada yang dikirim ke warga. <a href="peringatan.html">Buka halaman Peringatan</a>';
    } else if (terkirim.length) {
      const d = terkirim[0];
      k.className = 'verifikasi terkirim';
      k.innerHTML = '<strong>Pesan resmi terakhir:</strong> ' + B.esc(B.labelDraf(d)) + ', dikirim pukul ' + B.esc(d.jamKirim) + ' oleh ' + B.esc(d.oleh) + '. <a href="peringatan.html">Lihat pesan</a>';
    } else {
      k.className = 'verifikasi';
      k.innerHTML = '<strong>Belum ada pesan resmi.</strong> Warga hanya perlu memercayai pesan yang diverifikasi admin dan memuat jam serta angka ukur.';
    }
  }

  /* ---------- Tabel sensor ---------- */
  let sigTabel = '';
  function perbaruiTabel(r) {
    const sig = r.gang + '|' + r.sungai + '|' + r.jam;
    if (sig === sigTabel) return;
    sigTabel = sig;
    const baris = function (nama, lokasi, nilai, lv) {
      return '<tr><td><strong>' + nama + '</strong></td><td>' + lokasi + '</td><td class="angka">' + nilai + '</td>' +
        '<td><span class="pil" data-level="' + lv.id + '"><i></i>' + lv.nama + '</span></td><td class="angka">' + r.jam + '</td></tr>';
    };
    document.getElementById('tb-sensor').innerHTML =
      baris('gang-01', 'Saluran samping gang (lebar 40 cm)', r.gang + ' cm tinggi air', B.LEVEL[r.ig]) +
      baris('sungai-01', 'Tanggul, mengarah ke permukaan sungai', r.sungai + ' cm (' + r.fb + ' cm di bawah puncak)', B.LEVEL[r.is]);
  }

  /* ---------- Siklus tampilan ---------- */
  B.onTik(function (r) {
    setGang(r.gang);
    setSungai(r.sungai);
    document.getElementById('v-gang').textContent = r.gang;
    document.getElementById('v-sungai').textContent = r.sungai;
    document.getElementById('k-sungai').textContent = r.fb + ' cm di bawah puncak tanggul';

    const ringkas = B.ringkasan(r);
    const status = document.getElementById('status-utama');
    if (status.dataset.level !== r.level.id) status.dataset.level = r.level.id;
    document.getElementById('s-kata').textContent = ringkas.judul;
    if (document.getElementById('s-isi').textContent !== ringkas.isi) document.getElementById('s-isi').textContent = ringkas.isi;
    document.getElementById('s-jam').textContent = r.jam;

    perbaruiPeta(r);
    perbaruiVerifikasi();
    perbaruiTabel(r);

    const menit = Math.floor(r.t), sk = B.state().skenario;
    if (menit !== menitGrafik || seri !== seriGambar || sk !== skenarioGambar) {
      menitGrafik = menit; seriGambar = seri; skenarioGambar = sk;
      B.gambarGrafik(document.getElementById('grafik'), { seri: seri, t: r.t, skenario: sk });
    }
  });
})();
