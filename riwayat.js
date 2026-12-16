/* riwayat.js
   Catatan kejadian, ringkasan angka, ekspor CSV, dan indikator keberhasilan. */
(function () {
  'use strict';
  const B = window.Banjir;
  const $ = function (id) { return document.getElementById(id); };

  const JENIS = {
    status: 'Status berubah',
    draf: 'Draf dibuat',
    terkirim: 'Terkirim',
    ditolak: 'Ditolak'
  };
  const SARING = [['semua', 'Semua'], ['status', 'Status'], ['draf', 'Draf'], ['terkirim', 'Terkirim'], ['ditolak', 'Ditolak']];
  let saring = 'semua';

  $('saring').innerHTML = SARING.map(function (s) {
    return '<button type="button" data-s="' + s[0] + '" aria-pressed="' + (s[0] === saring) + '">' + s[1] + '</button>';
  }).join('');
  $('saring').addEventListener('click', function (e) {
    const b = e.target.closest('button[data-s]');
    if (!b) return;
    saring = b.dataset.s;
    $('saring').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    sig = '';
    gambar();
  });

  /* ---------- Gambar ---------- */
  let sig = '';
  function gambar() {
    const log = B.daftarLog();
    const daf = B.daftarDraf();
    const kunci = log.length + '|' + (log[0] ? log[0].id : '') + '|' + daf.map(function (d) { return d.id + d.status; }).join(',') + '|' + saring;
    if (kunci === sig) return;
    sig = kunci;

    // ringkasan
    const terkirim = daf.filter(function (d) { return d.status === 'terkirim'; });
    const menunggu = daf.filter(function (d) { return d.status === 'menunggu'; });
    const ditolak = daf.filter(function (d) { return d.status === 'ditolak'; });
    const rata = terkirim.length ? Math.round(terkirim.reduce(function (a, d) { return a + (d.dikirim - d.dibuat) / 1000; }, 0) / terkirim.length) : null;
    $('angka-ringkas').innerHTML =
      '<div><dt>Pesan terkirim ke warga</dt><dd>' + terkirim.length + '</dd></div>' +
      '<div><dt>Draf menunggu admin</dt><dd>' + menunggu.length + '</dd></div>' +
      '<div><dt>Draf ditolak</dt><dd>' + ditolak.length + '</dd></div>' +
      '<div><dt>Rata-rata dari draf sampai terkirim</dt><dd>' + (rata === null ? '-' : rata + '<small>detik</small>') + '</dd></div>';

    // tabel
    const tampil = log.filter(function (e) { return saring === 'semua' || e.jenis === saring; });
    $('tb-log').innerHTML = tampil.map(function (e) {
      const lv = B.LEVEL[e.idx] || B.LEVEL[0];
      return '<tr><td class="angka">' + B.esc(e.jam) + '</td>' +
        '<td class="jenis"><span class="jenis-chip">' + B.esc(JENIS[e.jenis] || e.jenis) + '</span></td>' +
        '<td><span class="pil" data-level="' + lv.id + '"><i></i>' + lv.nama + '</span></td>' +
        '<td>' + B.esc(e.detail) + '</td>' +
        '<td class="angka">' + e.gang + ' cm</td><td class="angka">' + e.sungai + ' cm</td>' +
        '<td>' + B.esc(e.oleh || 'Sistem') + '</td></tr>';
    }).join('');
    $('tabel-log').hidden = tampil.length === 0;
    $('kosong-log').innerHTML = tampil.length ? '' :
      (log.length ? 'Tidak ada kejadian pada saringan ini.' :
        'Belum ada kejadian. Jalankan simulasi di halaman <a href="simulasi.html">Simulasi</a>; riwayat terisi otomatis saat status berubah.');

    // indikator
    const adaTerkirim = terkirim.length > 0;
    const tanpaAdmin = terkirim.filter(function (d) { return !d.oleh; }).length;
    const berAngka = terkirim.filter(function (d) { return /\d{2}:\d{2}/.test(d.teksId) && / cm/.test(d.teksId); }).length;
    const dwibahasa = terkirim.filter(function (d) { return d.teksId.trim() && d.teksEn.trim(); }).length;
    const baris = function (nama, target, hasil, lulus) {
      return '<tr><td>' + nama + '</td><td>' + target + '</td><td class="angka">' + hasil + '</td>' +
        '<td>' + (!adaTerkirim ? '<span class="ket-belum">Belum ada data</span>' : lulus ? '<span class="ket-ya">Terpenuhi</span>' : '<span class="ket-belum">Belum terpenuhi</span>') + '</td></tr>';
    };
    $('tb-indikator').innerHTML =
      baris('Pesan sampai ke warga tanpa verifikasi admin', '0 pesan', tanpaAdmin + ' pesan', tanpaAdmin === 0) +
      baris('Waktu dari draf sampai terkirim (waktu nyata)', '60 detik atau kurang', rata === null ? '-' : rata + ' detik', rata !== null && rata <= 60) +
      baris('Pesan terkirim yang memuat jam dan angka ukur', 'Semua pesan', berAngka + ' dari ' + terkirim.length, adaTerkirim && berAngka === terkirim.length) +
      baris('Pesan terkirim dalam dua bahasa', 'Semua pesan', dwibahasa + ' dari ' + terkirim.length, adaTerkirim && dwibahasa === terkirim.length);
  }

  /* ---------- Unduh CSV ---------- */
  function sel(x) { return '"' + String(x === undefined || x === null ? '' : x).replace(/"/g, '""') + '"'; }
  $('unduh').addEventListener('click', function () {
    const log = B.daftarLog();
    if (!log.length) { B.toast('Belum ada catatan untuk diunduh'); return; }
    const baris = ['Jam simulasi,Kejadian,Status,Rincian,Gang (cm),Sungai (cm),Admin'];
    log.slice().reverse().forEach(function (e) {
      baris.push([sel(e.jam), sel(JENIS[e.jenis] || e.jenis), sel((B.LEVEL[e.idx] || B.LEVEL[0]).nama), sel(e.detail), e.gang, e.sungai, sel(e.oleh || 'Sistem')].join(','));
    });
    const blob = new Blob(['﻿' + baris.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'riwayat-banjir-sukamaju.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    B.toast('CSV diunduh');
  });

  /* ---------- Hapus (dua langkah, tanpa dialog browser) ---------- */
  let waktuHapus = null;
  $('hapus').addEventListener('click', function () {
    const tombol = $('hapus');
    if (waktuHapus) {
      clearTimeout(waktuHapus); waktuHapus = null;
      tombol.textContent = 'Hapus riwayat';
      B.hapusRiwayat();
      sig = ''; gambar();
      B.toast('Riwayat dihapus dan simulasi diulang dari awal');
      return;
    }
    tombol.textContent = 'Klik lagi untuk menghapus semua';
    waktuHapus = setTimeout(function () { waktuHapus = null; tombol.textContent = 'Hapus riwayat'; }, 4000);
  });

  B.onTik(gambar);
  gambar();
})();
