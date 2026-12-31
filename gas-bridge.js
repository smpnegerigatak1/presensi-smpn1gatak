/**
 * gas-bridge.js — meniru google.script.run di GitHub Pages.
 * Semua permintaan dikirim lewat POST beserta kode akses guru.
 */
(function () {
  if (window.google && window.google.script) return;

  const URL_API = "https://script.google.com/macros/s/AKfycbxTy6a5XK93i6jpUBp6JzaSP6r2rGtoRa2yMGnGWiLs-Y2_7qdxw9x4DBEkbg-0Zoby/exec";
  const KUNCI = "kodeAksesPresensi";
  let kode = "";
  let ditolak = false;

  function ambilKode() {
    if (!kode) {
      try { kode = sessionStorage.getItem(KUNCI) || ""; } catch (e) {}
    }
    if (!kode) {
      kode = (window.prompt("Masukkan kode akses guru:") || "").trim();
      try { sessionStorage.setItem(KUNCI, kode); } catch (e) {}
    }
    return kode;
  }

  async function panggil(action, args) {
    const res = await fetch(URL_API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, args, kode: ambilKode() })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (data.kodeSalah && !ditolak) {
      ditolak = true;
      try { sessionStorage.removeItem(KUNCI); } catch (e) {}
      window.alert("Kode akses salah. Halaman akan dimuat ulang.");
      window.location.reload();
    }
    if (data.error) throw new Error(data.error);
    return data.hasil;
  }

  function buatRunner(sukses, gagal) {
    return new Proxy({}, {
      get(_, nama) {
        if (nama === "withSuccessHandler") return fn => buatRunner(fn, gagal);
        if (nama === "withFailureHandler") return fn => buatRunner(sukses, fn);
        return (...args) => {
          panggil(nama, args).then(
            hasil => { if (sukses) sukses(hasil); },
            err => { if (gagal) gagal(err); else console.error(nama, err); }
          );
        };
      }
    });
  }

  window.google = { script: {} };
  Object.defineProperty(window.google.script, "run", { get: () => buatRunner() });
})();
