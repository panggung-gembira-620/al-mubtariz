const P = window.PENGATURAN;
const $ = id => document.getElementById(id);
const ONLINE = Boolean(P.SUPABASE_URL && P.SUPABASE_KEY);
const KUNCI = "kamera:" + P.NAMA_ACARA;
const PER_HALAMAN = 60;

$("judul").textContent = P.NAMA_ACARA;
$("subjudul").textContent = P.SUBJUDUL;
document.title = "Kamera | " + P.NAMA_ACARA;
$("modeCoba").hidden = ONLINE;

const baca = k => { try { return localStorage.getItem(KUNCI + k); } catch { return null; } };
const tulis = (k, v) => { try { localStorage.setItem(KUNCI + k, v); } catch {} };

function muatSkrip(src) {
  return new Promise((ok, gagal) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => { s.remove(); gagal(new Error("Gagal memuat, cek internet")); };
    document.head.appendChild(s);
  });
}

let klien;
async function bucket() {
  if (!klien) {
    if (!window.supabase) await muatSkrip("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js");
    klien = window.supabase.createClient(P.SUPABASE_URL, P.SUPABASE_KEY);
  }
  return klien.storage.from("foto");
}

// ---------- Simpanan di HP (antrean unggah) ----------
const memori = new Map();
const dbSiap = new Promise(ok => {
  try {
    const r = indexedDB.open(KUNCI, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("foto", { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
  } catch { ok(null); }
});
async function db(mode, aksi) {
  const d = await dbSiap;
  return new Promise((ok, gagal) => {
    const t = d.transaction("foto", mode);
    const r = aksi(t.objectStore("foto"));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => gagal(t.error);
  });
}
async function simpan(foto) {
  try { await db("readwrite", s => s.put(foto)); } catch { memori.set(foto.id, foto); }
}
async function semuaLokal() {
  let isi = [];
  try { isi = await db("readonly", s => s.getAll()); } catch {}
  return [...isi, ...memori.values()];
}
async function hapusLokal(id) {
  memori.delete(id);
  try { await db("readwrite", s => s.delete(id)); } catch {}
}

// ---------- Unggah ----------
let sedangUnggah = false;
async function kirimAntrean() {
  if (!ONLINE || sedangUnggah) return;
  sedangUnggah = true;
  try {
    let antrean = await semuaLokal();
    while (antrean.length) {
      for (const f of antrean) {
        $("status").textContent = "Mengunggah " + antrean.length + " foto...";
        const b = await bucket();
        // thumbnail dulu, supaya foto di galeri selalu punya pratinjau
        for (const [jalur, isi] of [["thumb/" + f.id, f.kecil], [f.id, f.blob]]) {
          const { error } = await b.upload(jalur, isi, { contentType: "image/jpeg", cacheControl: "31536000" });
          if (error && !/exist|duplicate/i.test(error.message)) throw error;
        }
        await hapusLokal(f.id);
        antrean = antrean.slice(1);
      }
      antrean = await semuaLokal();
      if (!antrean.length) $("status").textContent = "Semua foto sudah masuk album ✓";
    }
  } catch (e) {
    $("status").textContent = "Belum terkirim, dicoba lagi otomatis. (" + e.message + ")";
  } finally { sedangUnggah = false; }
}
addEventListener("online", kirimAntrean);
setInterval(kirimAntrean, 15000);
kirimAntrean();

// ---------- Kamera ----------
let aliran, arah = "environment", sibuk = false;
const terpakai = () => Number(baca(":terpakai")) || 0;
let hitung = terpakai();
function perbarui() {
  const sisa = Math.max(0, P.JATAH_FOTO - hitung);
  $("sisa").textContent = sisa;
  $("jepret").disabled = !aliran || !sisa || sibuk;
  $("berkas").disabled = !sisa;
  if (!sisa) $("status").textContent = "Jatah foto habis. Terima kasih!";
}
function matikan() {
  aliran?.getTracks().forEach(t => t.stop());
  aliran = null; $("video").srcObject = null;
  $("pesan").hidden = false; $("balik").disabled = true; perbarui();
}
async function nyalakan() {
  matikan();
  try {
    aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: arah, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    $("video").srcObject = aliran;
    $("video").classList.toggle("depan", arah === "user");
    await $("video").play();
    $("pesan").hidden = true; $("balik").disabled = false;
  } catch {
    $("status").textContent = "Kamera tidak bisa dibuka. Izinkan akses kamera, atau tekan \"Pakai kamera HP\".";
  }
  perbarui();
}
$("mulai").onclick = nyalakan;
$("balik").onclick = () => { arah = arah === "user" ? "environment" : "user"; nyalakan(); };
addEventListener("pagehide", matikan);

function keBlob(kanvas, mutu) {
  return new Promise((ok, gagal) => kanvas.toBlob(b => b ? ok(b) : gagal(new Error("Foto gagal diproses")), "image/jpeg", mutu));
}
function efekFilm(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const bintik = (Math.random() - .5) * 14;
    d[i]     = d[i] * 1.04 + 10 + bintik;
    d[i + 1] = d[i + 1] * 1.00 + 6 + bintik;
    d[i + 2] = d[i + 2] * .88 + 8 + bintik;
  }
  ctx.putImageData(img, 0, 0);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .4, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, "#0000"); g.addColorStop(1, "#0007");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const t = new Date(), dua = n => String(n).padStart(2, "0");
  ctx.fillStyle = "#ff9a3c"; ctx.textAlign = "right";
  ctx.font = "bold " + Math.round(Math.min(w, h) * .04) + "px monospace";
  ctx.fillText(`${dua(t.getDate())} ${dua(t.getMonth() + 1)} '${dua(t.getFullYear() % 100)}`, w - w * .05, h - h * .04);
}
async function proses(sumber, lebar, tinggi) {
  if (sibuk || hitung >= P.JATAH_FOTO) return;
  sibuk = true; perbarui();
  try {
    const skala = Math.min(1, 1600 / Math.max(lebar, tinggi));
    const k = document.createElement("canvas");
    k.width = Math.round(lebar * skala); k.height = Math.round(tinggi * skala);
    const ctx = k.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(sumber, 0, 0, k.width, k.height);
    efekFilm(ctx, k.width, k.height);
    const mini = document.createElement("canvas");
    mini.width = 360; mini.height = Math.round(360 * k.height / k.width);
    mini.getContext("2d").drawImage(k, 0, 0, mini.width, mini.height);
    const siapa = $("nama").value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tamu";
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${siapa}.jpg`;
    await simpan({ id, blob: await keBlob(k, .85), kecil: await keBlob(mini, .75) });
    hitung++; tulis(":terpakai", hitung);
    $("status").textContent = ONLINE ? "Foto tersimpan, mengunggah..." : "Foto tersimpan di HP (mode coba)";
    kirimAntrean();
  } catch (e) {
    $("status").textContent = e.message;
  } finally { sibuk = false; perbarui(); }
}
$("jepret").onclick = () => {
  const v = $("video");
  if (!v.videoWidth) return;
  $("kilat").classList.remove("nyala"); void $("kilat").offsetWidth; $("kilat").classList.add("nyala");
  proses(v, v.videoWidth, v.videoHeight);
};
$("berkas").onchange = async e => {
  const file = e.target.files[0]; e.target.value = "";
  if (!file) return;
  const img = new Image(), url = URL.createObjectURL(file);
  img.src = url;
  try { await img.decode(); await proses(img, img.naturalWidth, img.naturalHeight); }
  catch { $("status").textContent = "File itu bukan foto yang bisa dibaca."; }
  URL.revokeObjectURL(url);
};
$("nama").value = baca(":nama") || "";
$("nama").oninput = e => tulis(":nama", e.target.value);
perbarui();

// ---------- Galeri ----------
let daftar = [], posisi = 0, urlLokal = [], memuat = false;
const terkunci = () => P.BUKA_GALERI && Date.now() < new Date(P.BUKA_GALERI).getTime();

function tampil(foto) {
  daftar.push(foto);
  const img = document.createElement("img");
  img.src = foto.kecil; img.loading = "lazy"; img.alt = "Foto acara";
  img.onclick = () => { $("besar").src = foto.penuh; $("unduh").onclick = () => unduh(foto); $("layar").hidden = false; };
  $("kisi").appendChild(img);
}
async function muatGaleri(ulang) {
  if (memuat) return;
  if (terkunci()) {
    $("statusGaleri").textContent = "Foto akan dibuka pada " + new Date(P.BUKA_GALERI).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
    $("unduhSemua").disabled = true; return;
  }
  memuat = true; $("unduhSemua").disabled = false;
  if (ulang) { daftar = []; posisi = 0; $("kisi").textContent = ""; urlLokal.forEach(URL.revokeObjectURL); urlLokal = []; }
  $("statusGaleri").textContent = "Memuat...";
  try {
    if (ONLINE) {
      const b = await bucket();
      const { data, error } = await b.list("", { limit: PER_HALAMAN, offset: posisi, sortBy: { column: "name", order: "desc" } });
      if (error) throw error;
      posisi += data.length;
      for (const f of data.filter(f => f.name.endsWith(".jpg"))) {
        if (daftar.some(x => x.nama === f.name)) continue;
        tampil({ nama: f.name, penuh: b.getPublicUrl(f.name).data.publicUrl, kecil: b.getPublicUrl("thumb/" + f.name).data.publicUrl });
      }
      $("lagi").hidden = data.length < PER_HALAMAN;
    } else {
      for (const f of (await semuaLokal()).sort((a, b) => b.id.localeCompare(a.id))) {
        const penuh = URL.createObjectURL(f.blob), kecil = URL.createObjectURL(f.kecil);
        urlLokal.push(penuh, kecil);
        tampil({ nama: f.id, penuh, kecil });
      }
    }
    $("statusGaleri").textContent = daftar.length ? daftar.length + " foto ditampilkan" : "Belum ada foto. Jadilah yang pertama!";
  } catch (e) {
    $("statusGaleri").textContent = "Galeri gagal dimuat: " + e.message;
  } finally { memuat = false; }
}
$("segarkan").onclick = () => muatGaleri(true);
$("lagi").onclick = () => muatGaleri(false);
$("tutup").onclick = () => $("layar").hidden = true;

async function ambil(foto) {
  const r = await fetch(foto.penuh);
  if (!r.ok) throw new Error("Gagal mengunduh foto");
  return r.blob();
}
function simpanFile(blob, nama) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function unduh(foto) {
  try { simpanFile(await ambil(foto), foto.nama); }
  catch (e) { alert(e.message); }
}
// Mengunduh foto yang sedang ditampilkan (tekan "Muat lagi" untuk menambah)
$("unduhSemua").onclick = async () => {
  if (!daftar.length) return;
  $("unduhSemua").disabled = true;
  try {
    if (!window.JSZip) await muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
    const zip = new JSZip(), pilih = [...daftar];
    for (let i = 0; i < pilih.length; i++) {
      $("statusGaleri").textContent = `Menyiapkan ${i + 1} dari ${pilih.length}...`;
      zip.file(pilih[i].nama, await ambil(pilih[i]));
    }
    simpanFile(await zip.generateAsync({ type: "blob" }), "album-acara.zip");
    $("statusGaleri").textContent = pilih.length + " foto diunduh";
  } catch (e) { $("statusGaleri").textContent = e.message; }
  $("unduhSemua").disabled = false;
};

// ---------- Bagikan ----------
const link = location.href.split(/[?#]/)[0].replace(/index\.html$/, "");
$("alamat").textContent = link;
async function buatQR() {
  if ($("qr").querySelector("canvas")) return;
  try {
    if (!window.QRCode) await muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js");
    $("qr").textContent = "";
    new QRCode($("qr"), { text: link, width: 220, height: 220 });
  } catch (e) { $("qr").textContent = e.message; }
}
$("salin").onclick = async () => {
  try { await navigator.clipboard.writeText(link); $("salin").textContent = "Tersalin ✓"; }
  catch { prompt("Salin link ini:", link); }
};

document.querySelectorAll("nav button").forEach(t => t.onclick = () => {
  const tab = t.dataset.tab;
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("aktif", x === t));
  ["kamera", "galeri", "bagikan"].forEach(id => $(id).hidden = id !== tab);
  if (tab !== "kamera") matikan();
  if (tab === "galeri") muatGaleri(true);
  if (tab === "bagikan") buatQR();
});
