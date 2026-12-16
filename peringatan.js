/* peringatan.js
   Masuk admin (demo), antrean verifikasi draf, dan tampilan grup warga. */
(function () {
  'use strict';
  const B = window.Banjir;
  const area = document.getElementById('area-admin');
  const grup = document.getElementById('grup-isi');
  const CENTANG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor"/><path d="M4.5 8.3l2.3 2.3 4.7-4.9" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Tampilan masuk atau konsol ---------- */
  function tampilkan() {
    if (B.admin.nama()) tampilkanKonsol(); else tampilkanMasuk();
  }

  function tampilkanMasuk() {
    area.innerHTML =
      '<div class="masuk lembar">' +
        '<h2>Masuk sebagai admin</h2>' +
        '<p>Hanya admin terverifikasi yang bisa mengirim peringatan ke grup warga.</p>' +
        '<p class="menunggu-info" id="info-menunggu"></p>' +
        '<form id="form-masuk" novalidate>' +
          '<label class="bidang" for="pin">PIN admin' +
            '<input type="password" id="pin" inputmode="numeric" autocomplete="off" aria-describedby="petunjuk-pin galat-pin">' +
          '</label>' +
          '<p class="catatan" id="petunjuk-pin">PIN demo: 1234. Di sistem nyata, admin masuk dengan akun dan perangkat yang terdaftar.</p>' +
          '<p class="galat" id="galat-pin" role="alert"></p>' +
          '<button type="submit" class="tombol tombol-utama">Masuk</button>' +
        '</form>' +
      '</div>';
    perbaruiInfoMenunggu();
    document.getElementById('form-masuk').addEventListener('submit', function (e) {
      e.preventDefault();
      if (B.admin.masuk(document.getElementById('pin').value)) {
        B.toast('Masuk sebagai ' + B.NAMA_ADMIN);
        tampilkanKonsol();
      } else {
        document.getElementById('galat-pin').textContent = 'PIN tidak cocok. Periksa lagi, lalu coba masuk kembali.';
        document.getElementById('pin').focus();
      }
    });
  }

  function perbaruiInfoMenunggu() {
    const el = document.getElementById('info-menunggu');
    if (!el) return;
    const n = B.daftarDraf().filter(function (d) { return d.status === 'menunggu'; }).length;
    el.textContent = n ? n + ' draf menunggu admin.' : 'Belum ada draf yang menunggu.';
  }

  function tampilkanKonsol() {
    area.innerHTML =
      '<div class="konsol">' +
        '<div class="konsol-kepala"><p>Masuk sebagai <b>' + B.esc(B.admin.nama()) + '</b></p>' +
        '<button type="button" class="tombol tombol-kecil" id="keluar">Keluar</button></div>' +
        '<section aria-labelledby="h-antrean"><h2 id="h-antrean">Antrean verifikasi <span class="jumlah" id="jumlah"></span></h2>' +
          '<div id="antrean"></div>' +
          '<p class="kosong-antrean" id="kosong-antrean"></p>' +
        '</section>' +
        '<section class="manual" aria-labelledby="h-manual"><h3 id="h-manual">Buat draf manual</h3>' +
          '<label class="bidang" for="jenis">Jenis pesan' +
            '<select id="jenis"><option value="naik">Pesan status sekarang</option><option value="klarifikasi">Klarifikasi kabar tanggul jebol</option></select>' +
          '</label>' +
          '<p class="catatan">Draf dibuat dari data sensor pada jam simulasi sekarang, lalu tetap harus diverifikasi sebelum terkirim.</p>' +
          '<div><button type="button" class="tombol" id="buat">Buat draf dari data sekarang</button></div>' +
        '</section>' +
      '</div>';
    document.getElementById('keluar').addEventListener('click', function () { B.admin.keluar(); tampilkan(); });
    document.getElementById('buat').addEventListener('click', function () {
      const jenis = document.getElementById('jenis').value;
      const r = B.sekarang();
      const d = B.buatDraf(jenis, r, null, true);
      if (d) B.toast('Draf dibuat, menunggu verifikasi');
      sinkronAntrean();
    });
    document.getElementById('antrean').addEventListener('click', klikAntrean);
    document.getElementById('antrean').addEventListener('change', function (e) {
      if (e.target.matches('.cek input')) {
        e.target.closest('.draf').querySelector('[data-aksi="kirim"]').disabled = !e.target.checked;
      }
    });
    sinkronAntrean();
  }

  /* ---------- Antrean (diperbarui tanpa menimpa suntingan) ---------- */
  function judulDraf(d) {
    if (d.kind === 'klarifikasi') return 'Klarifikasi';
    if (d.kind === 'turun') return 'Pembaruan';
    return B.LEVEL[d.idx].nama;
  }

  function buatArtikel(d) {
    const el = document.createElement('article');
    el.className = 'draf'; el.dataset.id = d.id; el.dataset.level = d.level;
    el.innerHTML =
      '<header><span class="pil" data-level="' + d.level + '"><i></i>' + B.esc(judulDraf(d)) + '</span>' +
      '<h3>' + B.esc(B.labelDraf(d)) + '</h3>' +
      '<p class="draf-data">Draf dibuat pukul ' + B.esc(d.jam) + (d.manual ? ' oleh admin' : ' oleh sistem') + ' dari data: gang ' + d.gang + ' cm, sungai ' + d.sungai + ' cm (' + d.fb + ' cm di bawah puncak tanggul).</p></header>' +
      '<div class="dua-bahasa">' +
        '<label class="bidang">Bahasa Indonesia<textarea class="t-id" rows="7"></textarea></label>' +
        '<label class="bidang">English<textarea class="t-en" rows="7" lang="en"></textarea></label>' +
      '</div>' +
      '<p class="catatan">Teks boleh disunting. Templat dwibahasa ini contoh dan perlu disempurnakan oleh PBI.</p>' +
      '<label class="cek"><input type="checkbox"> Saya sudah mencocokkan angka dengan data sensor terbaru di Beranda.</label>' +
      '<div class="aksi">' +
        '<button type="button" class="tombol tombol-utama" data-aksi="kirim" disabled>Verifikasi dan kirim</button>' +
        '<button type="button" class="tombol" data-aksi="tolak">Tolak draf</button>' +
      '</div>';
    el.querySelector('.t-id').value = d.teksId;
    el.querySelector('.t-en').value = d.teksEn;
    return el;
  }

  function autoUkur(ta) {
    const par = ta.closest('.dua-bahasa');
    const semua = par ? par.querySelectorAll('textarea') : [ta];
    let maks = 0;
    semua.forEach(function (t) { t.style.height = 'auto'; maks = Math.max(maks, t.scrollHeight); });
    semua.forEach(function (t) { t.style.height = (maks + 2) + 'px'; });
  }

  function sinkronAntrean() {
    const wadah = document.getElementById('antrean');
    if (!wadah) return;
    const menunggu = B.daftarDraf().filter(function (d) { return d.status === 'menunggu'; });
    const ada = {};
    menunggu.forEach(function (d) { ada[d.id] = d; });
    Array.prototype.slice.call(wadah.children).forEach(function (el) {
      if (!ada[el.dataset.id]) el.remove();
    });
    const sudah = {};
    Array.prototype.forEach.call(wadah.children, function (el) { sudah[el.dataset.id] = true; });
    menunggu.slice().reverse().forEach(function (d) {
      if (!sudah[d.id]) {
        const a = buatArtikel(d);
        wadah.insertBefore(a, wadah.firstChild);
        a.querySelectorAll('textarea').forEach(autoUkur);
        a.querySelectorAll('textarea').forEach(function (ta) { ta.addEventListener('input', function () { autoUkur(ta); }); });
      }
    });
    document.getElementById('jumlah').textContent = menunggu.length ? '(' + menunggu.length + ')' : '';
    document.getElementById('kosong-antrean').textContent = menunggu.length ? '' :
      'Tidak ada draf yang menunggu. Sistem membuat draf otomatis saat status naik ke Waspada atau lebih. Jalankan simulasi, atau buat draf manual di bawah.';
  }

  function klikAntrean(e) {
    const tombol = e.target.closest('button[data-aksi]');
    if (!tombol) return;
    const kartu = tombol.closest('.draf');
    const id = kartu.dataset.id;
    const nama = B.admin.nama();
    if (tombol.dataset.aksi === 'kirim') {
      const tid = kartu.querySelector('.t-id').value.trim();
      const ten = kartu.querySelector('.t-en').value.trim();
      if (!tid || !ten) { B.toast('Isi kedua bahasa sebelum mengirim'); return; }
      if (B.kirimDraf(id, tid, ten, nama)) B.toast('Terkirim ke grup warga (simulasi)');
    } else {
      if (B.tolakDraf(id, nama)) B.toast('Draf ditolak dan tidak dikirim');
    }
    sinkronAntrean();
    gambarGrup(true);
  }

  /* ---------- Grup warga ---------- */
  let sigGrup = '';
  function gambarGrup(paksa) {
    const terkirim = B.daftarDraf().filter(function (d) { return d.status === 'terkirim'; })
      .sort(function (a, b) { return a.dikirim - b.dikirim; });
    const sig = terkirim.map(function (d) { return d.id; }).join(',');
    if (!paksa && sig === sigGrup) return;
    const baru = sig !== sigGrup;
    sigGrup = sig;
    let h =
      '<div class="gelembung hoaks"><p class="pengirim">Nomor tidak dikenal</p>' +
      '<p>Tanggul jebol! Ndang lungo kabeh, banyune wis mlebu kampung! Sebar ke kabeh grup!</p>' +
      '<p class="ciri">Tanpa jam, tanpa angka ukur, tanpa nama pengirim, minta disebarkan.</p>' +
      '<p class="meta"><span>Contoh hoaks rekaan untuk demo</span></p></div>';
    if (!terkirim.length) {
      h += '<p class="grup-kosong">Belum ada pesan resmi. Pesan yang diverifikasi admin akan muncul di sini, dalam dua bahasa.</p>';
    }
    terkirim.forEach(function (d) {
      h += '<div class="gelembung resmi" data-level="' + d.level + '" data-id="' + d.id + '">' +
        '<p class="pengirim">' + CENTANG + 'Admin terverifikasi</p>' +
        '<p class="teks-id">' + B.esc(d.teksId) + '</p>' +
        '<p class="teks-en" lang="en">' + B.esc(d.teksEn) + '</p>' +
        '<p class="meta"><span>Pukul ' + B.esc(d.jamKirim) + '</span><button type="button" class="salin" data-salin="' + d.id + '">Salin pesan</button></p></div>';
    });
    grup.innerHTML = h;
    if (baru) grup.scrollTop = grup.scrollHeight;
  }

  grup.addEventListener('click', function (e) {
    const b = e.target.closest('[data-salin]');
    if (!b) return;
    const d = B.daftarDraf().find(function (x) { return x.id === b.dataset.salin; });
    if (d) B.salin(d.teksId + '\n\n' + d.teksEn);
  });

  document.getElementById('wa-admin').href = B.linkWa();

  tampilkan();
  gambarGrup(true);

  /* ---------- Siklus ---------- */
  B.onTik(function () {
    if (B.admin.nama()) sinkronAntrean(); else perbaruiInfoMenunggu();
    gambarGrup(false);
  });
})();