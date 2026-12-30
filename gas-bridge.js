/**
 * gas-bridge.js
 * Emulator google.script.run -> JSONP (GET) & fetch (POST) API JSON Google Apps Script
 * Taruh di folder yang sama dengan index.html di GitHub Pages.
 */
(function () {
  // GANTI dengan URL Web App hasil Deploy Google Apps Script (berakhiran /exec)
  const GAS_API_URL = "https://script.google.com/macros/s/AKfycbz-1XpvajEMOsjfHSzI9z4213Y282587tC0w-7H1qZ8oN9jK6lM5nP4qR3sT2uV1wX0y/exec";

  // Daftar action yang mengubah data (gunakan POST)
  const WRITE_ACTIONS = new Set([
    "simpanPresensi",
    "simpanTransaksiPelanggaran",
    "hapusCatatanPelanggaranMurid",
    "simpanPresensiIbadahKokulikuler",
    "simpanSetoranKitabSuci",
    "hapusSetoranKitabSuci",
    "simpanPenilaianLiterasiNumerasi",
    "tambahRentangPenilaian",
    "hapusRentangPenilaian",
    "tambahHariLibur",
    "kunciSemuaSheetDatabase",
    "uploadMassalDatabase"
  ]);

  function handleResponseData(data, onSuccess, onFailure) {
    if (!data || typeof data !== "object") {
      onFailure(new Error("Respon API kosong atau tidak valid."));
      return;
    }
    if (data.ok === false && data.error) {
      onFailure(new Error(data.error));
      return;
    }
    if (data.success === false && data.message && !("muridList" in data) && !("profil" in data)) {
      onFailure(new Error(data.message));
      return;
    }
    onSuccess(data);
  }

  function callJsonpGet(action, args, onSuccess, onFailure) {
    const cbName = "__gasJsonpCb_" + Date.now() + "_" + Math.floor(Math.random() * 1000000);
    const script = document.createElement("script");
    let settled = false;

    const cleanup = function () {
      clearTimeout(timer);
      try {
        delete window[cbName];
      } catch (_e) {
        window[cbName] = undefined;
      }
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };

    const timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      cleanup();
      onFailure(new Error("Timeout saat menghubungi API Google Apps Script (" + action + ")."));
    }, 20000);

    window[cbName] = function (data) {
      if (settled) return;
      settled = true;
      cleanup();
      handleResponseData(data, onSuccess, onFailure);
    };

    const url =
      GAS_API_URL +
      "?action=" + encodeURIComponent(action) +
      "&args=" + encodeURIComponent(JSON.stringify(args || [])) +
      "&callback=" + encodeURIComponent(cbName) +
      "&_=" + Date.now();

    script.async = true;
    script.src = url;
    script.onerror = function () {
      if (settled) return;
      settled = true;
      cleanup();
      onFailure(new Error("Gagal memuat JSONP dari Apps Script. Cek URL /exec dan izin akses Anyone."));
    };

    (document.head || document.documentElement).appendChild(script);
  }

  function callGasApi(action, args, handlers) {
    const onSuccess = (handlers && handlers.success) || function () {};
    const onFailure = (handlers && handlers.failure) || function (err) { console.error(err); };

    if (!GAS_API_URL || GAS_API_URL.includes("GANTI_DENGAN_URL")) {
      onFailure(new Error("URL GAS_API_URL di gas-bridge.js belum diatur."));
      return;
    }

    if (!WRITE_ACTIONS.has(action)) {
      callJsonpGet(action, args, onSuccess, onFailure);
      return;
    }

    fetch(GAS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: action, args: args || [] })
    })
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.text();
      })
      .then(function (text) {
        let data;
        try {
          data = JSON.parse(text);
        } catch (_e) {
          throw new Error("Respon bukan JSON valid: " + text.slice(0, 200));
        }
        handleResponseData(data, onSuccess, onFailure);
      })
      .catch(function (err) {
        onFailure(err);
      });
  }

  function createRunner(handlers) {
    return new Proxy(
      {},
      {
        get: function (_target, prop) {
          if (prop === "withSuccessHandler") {
            return function (cb) {
              return createRunner({ success: cb, failure: handlers.failure });
            };
          }
          if (prop === "withFailureHandler") {
            return function (cb) {
              return createRunner({ success: handlers.success, failure: cb });
            };
          }
          return function () {
            const args = Array.prototype.slice.call(arguments);
            callGasApi(String(prop), args, handlers);
          };
        }
      }
    );
  }

  if (!window.google) window.google = {};
  if (!window.google.script) window.google.script = {};
  window.google.script.run = createRunner({ success: null, failure: null });
})();
