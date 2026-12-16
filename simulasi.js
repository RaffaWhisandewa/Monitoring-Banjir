/* simulasi.js
   Pilihan skenario, kontrol waktu, garis waktu, alur peringatan, dan pesan MQTT. */
(function () {
  'use strict';
  const B = window.Banjir;
  const $ = function (id) { return document.getElementById(id); };

  /* ---------- Skenario ---------- */
  const wadah = $('daftar-skenario');
  wadah.innerHTML = Object.keys(B.SKENARIO).map(function (id) {
    const s = B.SKENARIO[id];
    return '<label class="skenario"><input type="radio" name="skenario" value="' + id + '">' +
      '<span><strong>' + B.esc(s.nama) + '</strong><small>' + B.esc(s.ringkas) + '</small></span></label>';
  }).join('');
  wadah.addEventListener('change', function (e) {
    if (e.target.name === 'skenario') B.pilihSkenario(e.target.value);
  });

  /* ---------- Kontrol ---------- */
  $('t-main').addEventListener('click', function () {
    if (B.state().jalan) B.jeda(); else B.mulai();
  });
  $('t-ulang').addEventListener('click', function () { B.ulang(); });
  document.querySelectorAll('.kecepatan button').forEach(function (b) {
    b.addEventListener('click', function () { B.setKecepatan(Number(b.dataset.k)); });
  });

  const garis = $('garis');
  let geser = false;
  garis.addEventListener('pointerdown', function () { geser = true; });
  window.addEventListener('pointerup', function () { geser = false; });
  garis.addEventListener('input', function () { B.atur(Number(garis.value)); });

  /* ---------- Tanda ambang pada garis waktu ---------- */
  let skTanda = '';
  function gambarTanda(sk) {
    if (sk === skTanda) return;
    skTanda = sk;
    const a = B.ambangWaktu(sk);
    let h = '';
    for (let k = 1; k <= 3; k++) {
      if (a[k] === null) continue;
      h += '<span class="tanda" data-level="' + B.LEVEL[k].id + '" style="left:' + (a[k] / B.DURASI * 100).toFixed(2) + '%"><i></i>' +
        B.LEVEL[k].nama + '<small>' + B.jamDari(a[k]) + '</small></span>';
    }
    $('penanda').innerHTML = h || '<span class="catatan">Status tidak pernah naik di skenario ini.</span>';
  }

  /* ---------- Alur ---------- */
  function gambarAlur(r, S) {
    const daf = B.daftarDraf();
    const menunggu = daf.filter(function (d) { return d.status === 'menunggu'; }).length;
    const terkirim = daf.filter(function (d) { return d.status === 'terkirim'; }).length;
    const bacaan = r.t > 0 ? (Math.floor(r.t) + 1) * 2 : 0;
    const langkah = [
      ['Sensor membaca tinggi air', bacaan + ' bacaan', bacaan > 0],
      ['Broker MQTT meneruskan', 'sukamaju/#', bacaan > 0],
      ['Server menilai ambang', 'Status ' + r.level.nama, true],
      ['Admin memverifikasi draf', menunggu + ' menunggu', menunggu > 0],
      ['Grup warga menerima pesan', terkirim + ' terkirim', terkirim > 0]
    ];
    const html = langkah.map(function (l) {
      return '<li class="' + (l[2] ? 'aktif' : '') + '"><b>' + l[0] + '</b><span>' + B.esc(l[1]) + '</span></li>';
    }).join('');
    if ($('alur').dataset.sig !== html) { $('alur').innerHTML = html; $('alur').dataset.sig = html; }
  }

  /* ---------- MQTT ---------- */
  function gambarMqtt(r, S) {
    const sk = S.skenario;
    const n = Math.floor(r.t);
    if (r.t <= 0) {
      $('mqtt').innerHTML = '<li class="kosong">Belum ada pesan. Jalankan simulasi untuk melihat bacaan masuk.</li>';
      return;
    }
    let h = '';
    for (let m = n; m >= Math.max(0, n - 3); m--) {
      const x = B.baca(m, sk);
      h += '<li><span class="topik">sukamaju/sungai-01/level</span> {"level_cm":' + x.sungai + ',"ts":"' + x.jam + '"}</li>';
      h += '<li><span class="topik">sukamaju/gang-01/level</span> {"level_cm":' + x.gang + ',"ts":"' + x.jam + '"}</li>';
    }
    if ($('mqtt').dataset.sig !== h) { $('mqtt').innerHTML = h; $('mqtt').dataset.sig = h; }
  }

  /* ---------- Siklus tampilan ---------- */
  B.onTik(function (r, S) {
    const radio = wadah.querySelector('input[value="' + S.skenario + '"]');
    if (radio && !radio.checked) radio.checked = true;

    const selesai = !S.jalan && S.t >= B.DURASI;
    $('t-main').textContent = S.jalan ? 'Jeda' : selesai ? 'Ulangi' : S.t > 0 ? 'Lanjut' : 'Jalankan';
    document.querySelectorAll('.kecepatan button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.k) === S.kecepatan));
    });
    $('t-jam').textContent = r.jam;
    $('t-menit').textContent = '(menit ke-' + Math.floor(r.t) + ' dari ' + B.DURASI + ')';
    if (!geser) garis.value = Math.floor(r.t);

    gambarTanda(S.skenario);
    gambarAlur(r, S);
    gambarMqtt(r, S);
  });
})();
