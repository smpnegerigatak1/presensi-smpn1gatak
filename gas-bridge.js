/**
 * gas-bridge.js
 * Emulator google.script.run -> fetch() API JSON Google Apps Script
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

  function callGasApi(action, args, handlers) {
    const onSuccess = (handlers && handlers.success) || function () {};
    const onFailure = (handlers && handlers.failure) || function (err) { console.error(err); };

    if (!GAS_API_URL || GAS_API_URL.includes("GANTI_DENGAN_URL")) {
      onFailure(new Error("URL GAS_API_URL di gas-bridge.js belum diatur."));
      return;
    }

    const usePost = WRITE_ACTIONS.has(action);
    const fetchPromise = usePost
      ? fetch(GAS_API_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: action, args: args || [] })
        })
      : fetch(
          GAS_API_URL +
            "?action=" +
            encodeURIComponent(action) +
            "&args=" +
            encodeURIComponent(JSON.stringify(args || [])),
          { method: "GET" }
        );

    fetchPromise
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.text();
      })
      .then(function (text) {
        let data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          throw new Error("Respon bukan JSON valid: " + text.slice(0, 200));
        }
        if (data && data.ok === false && data.error) {
          onFailure(new Error(data.error));
          return;
        }
        onSuccess(data);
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
