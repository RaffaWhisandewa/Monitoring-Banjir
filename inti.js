/* inti.js
   Mesin bersama untuk kelima halaman: waktu simulasi, ambang status,
   draft pesan, riwayat, grafik, kepala dan kaki halaman.
   Tidak memakai pustaka luar. Semua angka adalah data contoh. */
(function (global) {
  'use strict';

  /* ---------- Konfigurasi ---------- */
  const KUNCI = {
    sim: 'sukamaju.sim.v1',
    draf: 'sukamaju.draf.v1',
    log: 'sukamaju.log.v1',
    admin: 'sukamaju.admin'
  };
  const DURASI = 120;               // menit simulasi
  const MULAI_MENIT = 19 * 60 + 30; // jam simulasi dimulai pukul 19.30
  const PUNCAK = 300;               // cm, tinggi puncak tanggul (asumsi)
  const PIN_DEMO = '1234';
  const WA_NOMOR = '6285335242667';   // format internasional untuk wa.me
  const WA_TAMPIL = '0853 3524 2667';
  const NAMA_ADMIN = 'Admin desa (demo)';

  const LEVEL = [
    { id: 'aman', nama: 'Aman', en: 'Safe' },
    { id: 'waspada', nama: 'Waspada', en: 'Watch' },
    { id: 'siaga', nama: 'Siaga', en: 'Alert' },
    { id: 'awas', nama: 'Awas', en: 'Danger' }
  ];

  /* Kunci kurva: [menit, cm]. Gang = tinggi air di saluran/genangan.
     Sungai = tinggi muka air dari dasar sensor; puncak tanggul 300 cm. */
  const SKENARIO = {
    ringan: {
      nama: 'Hujan ringan',
      ringkas: 'Air naik sebentar lalu surut. Cukup untuk menguji status Waspada.',
      gang: [[0, 6], [25, 10], [50, 32], [70, 26], [120, 10]],
      sungai: [[0, 150], [50, 188], [120, 160]]
    },
    deras: {
      nama: 'Hujan deras, saluran tersumbat',
      ringkas: 'Mengikuti kasus: genangan mencapai 50–80 cm karena saluran 40 cm tertutup sampah. Sungai naik tetapi tanggul tetap utuh.',
      gang: [[0, 8], [15, 14], [35, 40], [55, 68], [75, 78], [90, 76], [120, 58]],
      sungai: [[0, 150], [40, 190], [75, 232], [120, 215]]
    },
    kritis: {
      nama: 'Sungai nyaris meluap (latihan)',
      ringkas: 'Skenario latihan di luar kasus: muka sungai mendekati puncak tanggul, dipakai untuk menunjukkan status Awas dan batas kemampuan sensor.',
      gang: [[0, 10], [30, 30], [60, 55], [90, 85], [120, 92]],
      sungai: [[0, 170], [40, 225], [80, 268], [100, 282], [120, 288]]
    }
  };

  /* ---------- Penyimpanan (localStorage, dengan cadangan memori) ---------- */
  const mem = {};
  function simpan(k, v) {
    mem[k] = v;
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* memori saja */ }
  }
  function ambil(k, awal) {
    try {
      const x = localStorage.getItem(k);
      if (x !== null) return JSON.parse(x);
    } catch (e) { /* lanjut ke memori */ }
    return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : awal;
  }

  function awalSim() {
    return { skenario: 'deras', jalan: false, kecepatan: 1, t: 0, wall: Date.now(), runId: 1, statusTerakhir: 'aman' };
  }
  let S = Object.assign(awalSim(), ambil(KUNCI.sim, {}));
  function setS(patch) {
    S = Object.assign({}, S, patch);
    simpan(KUNCI.sim, S);
  }

  /* ---------- Model air ---------- */
  function interp(k, t) {
    if (t <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) {
      if (t <= k[i][0]) {
        const a = k[i - 1][0], va = k[i - 1][1], b = k[i][0], vb = k[i][1];
        const u = (t - a) / (b - a);
        return va + (vb - va) * (u * u * (3 - 2 * u));
      }
    }
    return k[k.length - 1][1];
  }
  function derau(t, amp) {
    return amp * (Math.sin(t * 2.1) * 0.6 + Math.sin(t * 0.7 + 1.3) * 0.4);
  }
  function idxGang(v) { return v >= 80 ? 3 : v >= 50 ? 2 : v >= 20 ? 1 : 0; }
  function idxSungai(fb) { return fb <= 30 ? 3 : fb <= 60 ? 2 : fb <= 100 ? 1 : 0; }

  function jamDari(t) {
    const m = MULAI_MENIT + Math.floor(t);
    const h = Math.floor(m / 60) % 24, mm = m % 60;
    return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  /* Bacaan pada menit simulasi t. Derau kecil ditambahkan agar terlihat seperti
     sensor, tetapi status selalu dihitung dari kurva dasar supaya tidak berkedip. */
  function baca(t, skId) {
    const sk = SKENARIO[skId || S.skenario];
    const gDasar = Math.max(0, Math.round(interp(sk.gang, t)));
    const sDasar = Math.round(interp(sk.sungai, t));
    let gang = Math.max(0, Math.round(interp(sk.gang, t) + derau(t, 0.8)));
    let sungai = Math.round(interp(sk.sungai, t) + derau(t + 7, 1.2));
    if (idxGang(gang) !== idxGang(gDasar)) gang = gDasar;
    if (idxSungai(PUNCAK - sungai) !== idxSungai(PUNCAK - sDasar)) sungai = sDasar;
    const fb = PUNCAK - sungai;
    const ig = idxGang(gang), is = idxSungai(fb);
    const idx = Math.max(ig, is);
    return { t: t, jam: jamDari(t), gang: gang, sungai: sungai, fb: fb, ig: ig, is: is, idx: idx, level: LEVEL[idx] };
  }

  function waktuMentah() {
    return S.t + (S.jalan ? (Date.now() - S.wall) / 1000 * S.kecepatan : 0);
  }
  function waktu() { return Math.min(DURASI, Math.max(0, waktuMentah())); }

  /* Menit pertama tiap level tercapai pada skenario tertentu */
  function ambangWaktu(skId) {
    const hasil = [null, null, null, null];
    for (let m = 0; m <= DURASI; m++) {
      const r = baca(m, skId);
      for (let k = 1; k <= r.idx; k++) if (hasil[k] === null) hasil[k] = m;
    }
    return hasil;
  }

  /* ---------- Kendali simulasi ---------- */
  function mulai() {
    const t = waktu();
    setS({ jalan: true, t: t >= DURASI ? 0 : t, wall: Date.now() });
    if (t >= DURASI) setS({ runId: S.runId + 1, statusTerakhir: 'aman' });
    tik();
  }
  function jeda() { setS({ t: waktu(), jalan: false, wall: Date.now() }); tik(); }
  function atur(t) { setS({ t: Math.min(DURASI, Math.max(0, t)), wall: Date.now() }); tik(); }
  function ulang() {
    setS({ t: 0, jalan: false, wall: Date.now(), runId: S.runId + 1, statusTerakhir: 'aman' });
    tik();
  }
  function pilihSkenario(id) {
    if (!SKENARIO[id]) return;
    setS({ skenario: id, t: 0, jalan: false, wall: Date.now(), runId: S.runId + 1, statusTerakhir: 'aman' });
    tik();
  }
  function setKecepatan(k) { setS({ t: waktu(), wall: Date.now(), kecepatan: k }); tik(); }

  /* ---------- Riwayat dan draft ---------- */
  function daftarLog() { return ambil(KUNCI.log, []); }
  function tambahLog(e) {
    const log = daftarLog();
    if (e.kunci && log.some(function (x) { return x.kunci === e.kunci; })) return null;
    e.id = 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    e.wall = Date.now();
    log.unshift(e);
    simpan(KUNCI.log, log.slice(0, 300));
    return e;
  }
  function daftarDraf() { return ambil(KUNCI.draf, []); }

  function labelDraf(d) {
    if (d.kind === 'turun') return 'Pembaruan status (' + LEVEL[d.idx].nama + ')';
    if (d.kind === 'klarifikasi') return 'Klarifikasi tanggul';
    return 'Peringatan ' + LEVEL[d.idx].nama;
  }

  function pesan(kind, r) {
    const j = r.jam, g = r.gang, s = r.sungai, fb = r.fb, lv = r.level;
    if (kind === 'klarifikasi') {
      if (fb > 30) {
        return {
          id: 'Klarifikasi, ' + j + '. Kabar bahwa tanggul jebol tidak didukung data. Muka air sungai ' + s + ' cm, ' + fb + ' cm di bawah puncak tanggul. Sensor air tidak bisa memeriksa kondisi fisik tanggul; bila ada yang melihat retakan atau rembesan, laporkan ke ketua RT. Jangan teruskan kabar tersebut.',
          en: 'Clarification, ' + j + '. The report that the embankment has broken is not supported by the data. The river is at ' + s + ' cm, ' + fb + ' cm below the top of the embankment. Water sensors cannot inspect the embankment itself; if you see cracks or seepage, tell the neighborhood head. Please do not forward that report.'
        };
      }
      return {
        id: 'Klarifikasi, ' + j + '. Muka air sungai ' + s + ' cm, tinggal ' + fb + ' cm dari puncak tanggul. Kami belum bisa membantah kabar tanggul jebol dan petugas memeriksa langsung. Ikuti instruksi admin terverifikasi.',
        en: 'Clarification, ' + j + '. The river is at ' + s + ' cm, only ' + fb + ' cm from the top of the embankment. We cannot yet rule out the report of a breach and officers are checking in person. Follow instructions from the verified admin.'
      };
    }
    if (kind === 'turun') {
      return {
        id: 'Pembaruan, ' + j + '. Air mulai turun: genangan di gang ' + g + ' cm, sungai ' + s + ' cm (' + fb + ' cm di bawah puncak tanggul). Status sekarang ' + lv.nama + '. Tetap berhati-hati dan tunggu pesan berikutnya sebelum kembali ke rumah.',
        en: 'Update, ' + j + '. Water is going down: ' + g + ' cm in the lane, river at ' + s + ' cm (' + fb + ' cm below the top of the embankment). Status is now ' + lv.en + '. Stay careful and wait for the next message before returning home.'
      };
    }
    // kind === 'naik' atau 'manual' menurut level sekarang
    if (r.idx === 0) {
      return {
        id: 'Aman, ' + j + '. Tinggi air normal: saluran gang ' + g + ' cm, sungai ' + s + ' cm (' + fb + ' cm di bawah puncak tanggul). Tidak ada tindakan yang diperlukan. Data diperbarui otomatis oleh sensor.',
        en: 'Safe, ' + j + '. Water levels are normal: ' + g + ' cm in the lane drain, river at ' + s + ' cm (' + fb + ' cm below the top of the embankment). No action needed. Data is updated automatically by the sensors.'
      };
    }
    if (r.idx === 1) {
      return {
        id: 'Waspada, ' + j + '. Air di saluran gang ' + g + ' cm dan mulai naik. Muka air sungai ' + s + ' cm, masih ' + fb + ' cm di bawah puncak tanggul. Belum ada perintah mengungsi. Pantau pesan berikutnya dari admin terverifikasi, dan jangan teruskan kabar yang tidak mencantumkan jam, angka, dan nama pengirim.',
        en: 'Watch level, ' + j + '. Water in the lane drain is ' + g + ' cm and rising. The river is at ' + s + ' cm, still ' + fb + ' cm below the top of the embankment. There is no evacuation order. Wait for the next message from the verified admin, and do not forward reports that lack a time, a measurement and a sender’s name.'
      };
    }
    if (r.idx === 2) {
      return {
        id: 'Siaga, ' + j + '. Genangan di gang ' + g + ' cm. Muka air sungai ' + s + ' cm, ' + fb + ' cm di bawah puncak tanggul; sensor belum mencatat air mencapai puncak. Siapkan tas darurat dan dokumen, bantu lansia dan anak-anak, dan tunggu instruksi berikutnya dari admin terverifikasi.',
        en: 'Alert level, ' + j + '. Flooding in the lane is ' + g + ' cm deep. The river is at ' + s + ' cm, ' + fb + ' cm below the top of the embankment; the sensors have not recorded water reaching the top. Pack an emergency bag and documents, help elders and children, and wait for the next instruction from the verified admin.'
      };
    }
    return {
      id: 'Awas, ' + j + '. Genangan di gang ' + g + ' cm. Muka air sungai ' + s + ' cm, tinggal ' + fb + ' cm dari puncak tanggul. Warga di gang yang rendah, terutama lansia, anak-anak, dan keluarga pendatang, menuju jalan besar dan titik kumpul yang ditetapkan RT. Bantu tetangga yang belum mengerti pesan ini.',
      en: 'Danger level, ' + j + '. Flooding in the lane is ' + g + ' cm deep. The river is at ' + s + ' cm, only ' + fb + ' cm from the top of the embankment. Residents of the low-lying lane, especially elders, children and newcomer families, should move to the main road and the gathering point set by the neighborhood head. Please help neighbors who may not understand this message.'
    };
  }

  function buatDraf(kind, r, kunci, manual) {
    const daf = daftarDraf();
    if (kunci && daf.some(function (d) { return d.kunci === kunci; })) return null;
    const p = pesan(kind, r);
    const d = {
      id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      kunci: kunci || null, kind: kind, idx: r.idx, level: r.level.id,
      t: r.t, jam: r.jam, gang: r.gang, sungai: r.sungai, fb: r.fb,
      teksId: p.id, teksEn: p.en, status: 'menunggu', dibuat: Date.now(), manual: !!manual
    };
    daf.unshift(d);
    simpan(KUNCI.draf, daf.slice(0, 100));
    tambahLog({
      jenis: 'draf', idx: r.idx, t: r.t, jam: r.jam, gang: r.gang, sungai: r.sungai,
      oleh: manual ? NAMA_ADMIN : undefined,
      detail: labelDraf(d) + (manual ? ' dibuat manual oleh admin' : ' dibuat otomatis dari data sensor') + ', menunggu verifikasi'
    });
    return d;
  }

  function ubahDraf(id, fn) {
    const daf = daftarDraf();
    const d = daf.find(function (x) { return x.id === id; });
    if (!d) return null;
    fn(d);
    simpan(KUNCI.draf, daf);
    return d;
  }

  function kirimDraf(id, teksId, teksEn, oleh) {
    const sekarangR = baca(waktu());
    let hasil = null;
    ubahDraf(id, function (d) {
      if (d.status !== 'menunggu') return;
      d.status = 'terkirim';
      d.teksId = teksId; d.teksEn = teksEn;
      d.oleh = oleh; d.dikirim = Date.now(); d.jamKirim = sekarangR.jam;
      hasil = d;
    });
    if (hasil) {
      tambahLog({
        jenis: 'terkirim', idx: hasil.idx, t: sekarangR.t, jam: sekarangR.jam,
        gang: hasil.gang, sungai: hasil.sungai, oleh: oleh,
        detail: labelDraf(hasil) + ' diverifikasi dan dikirim ke grup warga', lamaDetik: Math.round((hasil.dikirim - hasil.dibuat) / 1000)
      });
    }
    return hasil;
  }

  function tolakDraf(id, oleh) {
    const sekarangR = baca(waktu());
    let hasil = null;
    ubahDraf(id, function (d) {
      if (d.status !== 'menunggu') return;
      d.status = 'ditolak'; d.oleh = oleh; d.ditolak = Date.now();
      hasil = d;
    });
    if (hasil) {
      tambahLog({
        jenis: 'ditolak', idx: hasil.idx, t: sekarangR.t, jam: sekarangR.jam,
        gang: hasil.gang, sungai: hasil.sungai, oleh: oleh,
        detail: labelDraf(hasil) + ' ditolak admin, tidak dikirim'
      });
    }
    return hasil;
  }

  function hapusRiwayat() {
    simpan(KUNCI.log, []);
    simpan(KUNCI.draf, []);
    ulang();
  }

  const admin = {
    masuk: function (pin) {
      if (String(pin).trim() !== PIN_DEMO) return false;
      try { sessionStorage.setItem(KUNCI.admin, NAMA_ADMIN); } catch (e) { mem.admin = NAMA_ADMIN; }
      return true;
    },
    keluar: function () {
      try { sessionStorage.removeItem(KUNCI.admin); } catch (e) { /* abaikan */ }
      delete mem.admin;
    },
    nama: function () {
      try { return sessionStorage.getItem(KUNCI.admin) || mem.admin || null; } catch (e) { return mem.admin || null; }
    }
  };

  /* ---------- Ringkasan teks status ---------- */
  function ringkasan(r) {
    const fb = r.fb;
    if (r.idx === 0) return { judul: 'Aman', isi: 'Tinggi air normal. Saluran gang ' + r.gang + ' cm, muka air sungai masih ' + fb + ' cm di bawah puncak tanggul.' };
    if (r.idx === 1) return { judul: 'Waspada', isi: 'Air mulai naik: saluran gang ' + r.gang + ' cm, sungai ' + fb + ' cm di bawah puncak tanggul. Belum perlu mengungsi. Pantau pesan dari admin terverifikasi.' };
    if (r.idx === 2) return { judul: 'Siaga', isi: 'Genangan di gang ' + r.gang + ' cm, sungai ' + fb + ' cm di bawah puncak tanggul. Siapkan tas darurat dan tunggu instruksi terverifikasi sebelum bertindak.' };
    return { judul: 'Awas', isi: 'Genangan di gang ' + r.gang + ' cm, sungai tinggal ' + fb + ' cm dari puncak tanggul. Ikuti instruksi evakuasi dari admin terverifikasi dan bantu tetangga.' };
  }

  /* ---------- Utilitas ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(teks) {
    let area = document.getElementById('toast');
    if (!area) {
      area = document.createElement('div');
      area.id = 'toast'; area.className = 'toast-area';
      area.setAttribute('aria-live', 'polite');
      document.body.appendChild(area);
    }
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = teks;
    area.appendChild(t);
    setTimeout(function () { t.classList.add('toast-hilang'); }, 2600);
    setTimeout(function () { t.remove(); }, 3100);
  }

  function salin(teks) {
    const selesai = function () { toast('Tersalin ke papan klip'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(teks).then(selesai, function () { salinCadangan(teks); selesai(); });
    } else { salinCadangan(teks); selesai(); }
  }
  function salinCadangan(teks) {
    const ta = document.createElement('textarea');
    ta.value = teks; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* abaikan */ }
    ta.remove();
  }

  /* ---------- Grafik garis (SVG) ---------- */
  function gambarGrafik(svg, o) {
    const W = 640, H = 270, L = 48, R = 14, T = 14, B = 32;
    const pw = W - L - R, ph = H - T - B;
    const sungai = o.seri === 'sungai';
    const y0 = sungai ? 100 : 0, y1 = sungai ? 320 : 100;
    const X = function (t) { return L + pw * t / DURASI; };
    const Y = function (v) { return T + ph * (1 - (v - y0) / (y1 - y0)); };
    const ambang = sungai ? [PUNCAK - 100, PUNCAK - 60, PUNCAK - 30] : [20, 50, 80];
    const batas = [y0].concat(ambang, [y1]);
    const tNow = o.t;
    let h = '';
    for (let i = 0; i < 4; i++) {
      h += '<rect x="' + L + '" y="' + Y(batas[i + 1]).toFixed(1) + '" width="' + pw + '" height="' + (Y(batas[i]) - Y(batas[i + 1])).toFixed(1) + '" fill="var(--' + LEVEL[i].id + ')" opacity="0.13"/>';
      h += '<text x="' + (W - R - 6) + '" y="' + (Y(batas[i + 1]) + 15).toFixed(1) + '" text-anchor="end" class="g-teks g-zona">' + LEVEL[i].nama + '</text>';
    }
    ambang.forEach(function (a) {
      h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(a).toFixed(1) + '" y2="' + Y(a).toFixed(1) + '" class="g-ambang"/>';
      h += '<text x="' + (L - 8) + '" y="' + (Y(a) + 4).toFixed(1) + '" text-anchor="end" class="g-teks">' + a + '</text>';
    });
    h += '<text x="' + (L - 8) + '" y="' + (Y(y0) + 4) + '" text-anchor="end" class="g-teks">' + y0 + '</text>';
    h += '<text x="' + (L - 8) + '" y="' + (Y(y1) + 10) + '" text-anchor="end" class="g-teks">' + y1 + '</text>';
    if (sungai) {
      h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(PUNCAK).toFixed(1) + '" y2="' + Y(PUNCAK).toFixed(1) + '" class="g-puncak"/>';
      h += '<text x="' + (L + 6) + '" y="' + (Y(PUNCAK) - 5).toFixed(1) + '" class="g-teks g-puncak-teks">Puncak tanggul 300 cm</text>';
    }
    [0, 30, 60, 90, 120].forEach(function (m) {
      h += '<line x1="' + X(m).toFixed(1) + '" x2="' + X(m).toFixed(1) + '" y1="' + (T + ph) + '" y2="' + (T + ph + 5) + '" class="g-sumbu"/>';
      h += '<text x="' + X(m).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (m === 0 ? 'start' : m === DURASI ? 'end' : 'middle') + '" class="g-teks">' + jamDari(m) + '</text>';
    });
    h += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '" class="g-sumbu"/>';
    const n = Math.floor(tNow);
    let d = '', pts = [];
    for (let m = 0; m <= n; m++) {
      const r = baca(m, o.skenario);
      pts.push([X(m), Y(sungai ? r.sungai : r.gang)]);
    }
    const rNow = baca(tNow, o.skenario);
    const vNow = sungai ? rNow.sungai : rNow.gang;
    pts.push([X(tNow), Y(vNow)]);
    if (pts.length > 1) {
      d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
      h += '<path d="' + d + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (T + ph) + ' L' + L + ' ' + (T + ph) + ' Z" fill="var(--air)" opacity="0.18"/>';
      h += '<path d="' + d + '" class="g-garis"/>';
    }
    const idxNow = sungai ? rNow.is : rNow.ig;
    h += '<circle cx="' + X(tNow).toFixed(1) + '" cy="' + Y(vNow).toFixed(1) + '" r="6" fill="var(--' + LEVEL[idxNow].id + ')" stroke="#fff" stroke-width="2.5"/>';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', (sungai ? 'Grafik muka air sungai' : 'Grafik tinggi air saluran gang') + ' sampai pukul ' + rNow.jam + ', nilai terakhir ' + vNow + ' cm');
    svg.innerHTML = h;
  }

  /* ---------- Kepala dan kaki halaman ---------- */
  const HALAMAN = [
    ['beranda', 'Beranda'], ['simulasi', 'Simulasi'], ['peringatan', 'Peringatan'], ['riwayat', 'Riwayat']
  ];

  function bangunKepala() {
    const h = document.getElementById('kepala');
    if (!h) return;
    const aktif = document.body.dataset.halaman;
    h.innerHTML =
      '<div class="kepala-isi">' +
        '<a class="merek" href="beranda.html" aria-label="Pemantau banjir Desa Sukamaju, ke Beranda">' +
          '<svg class="merek-ikon" viewBox="0 0 24 32" aria-hidden="true"><rect x="7" y="2" width="10" height="28" fill="#fff" stroke="currentColor" stroke-width="1.6"/>' +
          '<path d="M7 8h5M7 14h5M7 20h5M7 26h5" stroke="currentColor" stroke-width="1.6"/><rect x="7.8" y="19" width="8.4" height="10.2" fill="var(--air)" opacity="0.75"/></svg>' +
          '<span class="merek-teks"><strong>Sukamaju</strong><span>Pemantau banjir</span></span>' +
        '</a>' +
        '<nav class="menu" aria-label="Halaman">' +
          HALAMAN.map(function (p) {
            return '<a href="' + p[0] + '.html"' + (p[0] === aktif ? ' aria-current="page"' : '') + '>' + p[1] + '</a>';
          }).join('') +
        '</nav>' +
        '<div class="kendali-kepala">' +
          '<span class="tanda-simulasi">Data simulasi</span>' +
          '<button type="button" class="tombol tombol-kecil" id="k-main">Jalankan</button>' +
          '<output class="jam-sim" id="k-jam" title="Jam simulasi">19:30</output>' +
          '<span class="pil" id="k-status" data-level="aman"><i></i><b>Aman</b></span>' +
        '</div>' +
      '</div>';
    document.getElementById('k-main').addEventListener('click', function () {
      if (S.jalan) jeda(); else mulai();
    });
  }

  function linkWa() {
    return 'https://wa.me/' + WA_NOMOR + '?text=' +
      encodeURIComponent('Halo admin Desa Sukamaju, saya ingin bertanya atau melaporkan kondisi air.');
  }

  function bangunKaki() {
    const f = document.getElementById('kaki');
    if (!f) return;
    f.innerHTML = '<p>Prototipe simulasi untuk presentasi Kelompok 6, mata kuliah Kontribusi Pemuda Islam di Masyarakat. Desa Sukamaju adalah nama rekaan. Seluruh angka adalah data contoh dan tidak ada sensor yang terhubung.</p>' +
      '<p class="kaki-wa">Ada pertanyaan atau laporan kondisi air? ' +
      '<a class="tombol tombol-kecil" href="' + linkWa() + '" target="_blank" rel="noopener">Hubungi admin lewat WhatsApp, ' + WA_TAMPIL + '</a></p>';
  }

  function perbaruiKepala(r) {
    const tombol = document.getElementById('k-main');
    if (!tombol) return;
    const selesai = waktuMentah() >= DURASI && !S.jalan;
    tombol.textContent = S.jalan ? 'Jeda' : (selesai || S.t >= DURASI) ? 'Ulangi' : S.t > 0 ? 'Lanjut' : 'Jalankan';
    document.getElementById('k-jam').textContent = r.jam;
    const pil = document.getElementById('k-status');
    pil.dataset.level = r.level.id;
    pil.querySelector('b').textContent = r.level.nama;
  }

  /* ---------- Pemicu waktu ---------- */
  const pelanggan = [];
  let terakhir = null;

  function proses(r) {
    if (r.level.id !== S.statusTerakhir) {
      const sebelum = LEVEL.findIndex(function (l) { return l.id === S.statusTerakhir; });
      const awal = S.statusTerakhir;
      setS({ statusTerakhir: r.level.id });
      tambahLog({
        kunci: S.runId + '-st-' + sebelum + '-' + r.idx + '-' + r.jam,
        jenis: 'status', idx: r.idx, t: r.t, jam: r.jam, gang: r.gang, sungai: r.sungai,
        detail: 'Status berubah dari ' + (LEVEL[sebelum] ? LEVEL[sebelum].nama : awal) + ' menjadi ' + r.level.nama
      });
      if (r.idx > sebelum && r.idx >= 1) buatDraf('naik', r, S.runId + '-naik-' + r.idx);
      else if (r.idx < sebelum && sebelum >= 1) buatDraf('turun', r, S.runId + '-turun-' + r.idx);
    }
  }

  function tik() {
    if (S.jalan && waktuMentah() >= DURASI) setS({ t: DURASI, jalan: false, wall: Date.now() });
    const r = baca(waktu());
    proses(r);
    terakhir = r;
    perbaruiKepala(r);
    pelanggan.forEach(function (fn) {
      try { fn(r, S); } catch (e) { console.error(e); }
    });
  }

  function onTik(fn) {
    pelanggan.push(fn);
    if (terakhir) { try { fn(terakhir, S); } catch (e) { console.error(e); } }
  }

  window.addEventListener('storage', function (e) {
    if (e.key === KUNCI.sim) { S = Object.assign(awalSim(), ambil(KUNCI.sim, {})); }
    if (e.key === KUNCI.sim || e.key === KUNCI.draf || e.key === KUNCI.log) tik();
  });

  function mulaiHalaman() {
    bangunKepala();
    bangunKaki();
    tik();
    setInterval(tik, 250);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulaiHalaman);
  else mulaiHalaman();

  global.Banjir = {
    LEVEL: LEVEL, DURASI: DURASI, PUNCAK: PUNCAK, SKENARIO: SKENARIO, NAMA_ADMIN: NAMA_ADMIN,
    baca: baca, waktu: waktu, state: function () { return S; }, sekarang: function () { return terakhir || baca(waktu()); },
    mulai: mulai, jeda: jeda, atur: atur, ulang: ulang, pilihSkenario: pilihSkenario, setKecepatan: setKecepatan,
    ambangWaktu: ambangWaktu, jamDari: jamDari, ringkasan: ringkasan,
    pesan: pesan, buatDraf: buatDraf, daftarDraf: daftarDraf, kirimDraf: kirimDraf, tolakDraf: tolakDraf, labelDraf: labelDraf,
    daftarLog: daftarLog, hapusRiwayat: hapusRiwayat, admin: admin,
    gambarGrafik: gambarGrafik, linkWa: linkWa, WA_TAMPIL: WA_TAMPIL, esc: esc, toast: toast, salin: salin, onTik: onTik, tik: tik
  };
})(window);