(function (global) {
  "use strict";

  const GAS_EXEC_URL =
    global.GAS_EXEC_URL ||
    "https://script.google.com/macros/s/AKfycbz-1XpvajEMOsjfHSrsJCmt1nWdj2u2T8QoUdg12UdSzXwJXm9fFAWdG2RjewsIKVii/exec";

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

  const isGasNative =
    typeof global.google !== "undefined" &&
    global.google &&
    global.google.script &&
    typeof global.google.script.run === "object";

  function normalizeArgs_(action, args) {
    if (args.length === 1 && args[0] && typeof args[0] === "object" && !Array.isArray(args[0])) {
      return args[0];
    }
    switch (action) {
      case "verifikasiPasswordAksi":
        return { password: args[0] || "" };
      case "getKelasBelumPresensi":
        return { tanggal: args[0] || "" };
      case "cekStatusPresensi":
        return { kelas: args[0] || "", tanggal: args[1] || "" };
      case "getMuridDanPresensiByKelas":
        return { kelas: args[0] || "", tanggal: args[1] || "" };
      case "getProfilPelanggaranMurid":
        return { namaMurid: args[0] || "", kelas: args[1] || "" };
      case "getMonitoringIndividu":
        return { kelas: args[0] || "", namaMurid: args[1] || "" };
      case "getDataSubMenuKokulikuler":
        return { kelas: args[0] || "", tanggal: args[1] || "" };
      case "getRekapHapalanQuran":
        return { kelas: args[0] || "" };
      case "getRekapBulananKokulikuler":
        return { kelas: args[1] ? args[0] : args[0] || "", bulanYm: args[1] || "" };
      case "getRekapHarianSemuaKelas":
        return { tanggal: args[0] || "" };
      case "getDashboardBulananSekolah":
        return { bulan: args[0], tahun: args[1] };
      case "getRekapNominatifBulanan":
        return { bulan: args[0], tahun: args[1], kelas: args[2] || "" };
      case "getMuridDanRiwayatKitabByGuruWali":
        return { key: args[0] || "" };
      case "hapusSetoranKitabSuci":
        return { rowIndex: args[0], password: args[1] || "" };
      case "hapusRentangPenilaian":
        return { rowIndex: args[0], password: args[1] || "" };
      case "tambahHariLibur":
        return { tanggal: args[0] || "", keterangan: args[1] || "", password: args[2] || "" };
      default:
        return { args: args };
    }
  }

  function callViaFetch_(action, payload, onSuccess, onFailure) {
    const isWrite = WRITE_ACTIONS.has(action);
    const url = isWrite
      ? GAS_EXEC_URL
      : `${GAS_EXEC_URL}?action=${encodeURIComponent(action)}&payload=${encodeURIComponent(JSON.stringify(payload || {}))}&_t=${Date.now()}`;

    const options = isWrite
      ? {
          method: "POST",
          mode: "cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action, payload: payload || {}, data: payload || {} })
        }
      : {
          method: "GET",
          mode: "cors"
        };

    fetch(url, options)
      .then(async (resp) => {
        const text = await resp.text();
        try {
          return JSON.parse(text);
        } catch (e) {
          throw new Error("Respons server bukan JSON valid.");
        }
      })
      .then((data) => {
        if (typeof onSuccess === "function") onSuccess(data);
      })
      .catch((err) => {
        if (typeof onFailure === "function") {
          onFailure(err instanceof Error ? err : new Error(String(err || "Gagal terhubung ke server.")));
        }
      });
  }

  function createRunner(handlers) {
    const h = handlers || {};
    return new Proxy(
      {},
      {
        get(_target, action) {
          if (typeof action !== "string") return undefined;
          return function (...args) {
            const payload = normalizeArgs_(action, args);

            if (isGasNative && !global.__FORCE_GAS_FETCH__) {
              try {
                const runner = global.google.script.run;
                const withFail =
                  typeof h.onFailure === "function"
                    ? runner.withFailureHandler(h.onFailure)
                    : runner;
                const withSucc =
                  typeof h.onSuccess === "function"
                    ? withFail.withSuccessHandler(h.onSuccess)
                    : withFail;
                if (typeof withSucc[action] === "function") {
                  return withSucc[action].apply(withSucc, args);
                }
              } catch (e) {
                // Jatuh ke fetch() jika konteks native gagal
              }
            }

            callViaFetch_(action, payload, h.onSuccess, h.onFailure);
          };
        }
      }
    );
  }

  function buildScriptApi() {
    return {
      withSuccessHandler(cb) {
        return createRunner({ onSuccess: cb });
      },
      withFailureHandler(cb) {
        return createRunner({ onFailure: cb });
      }
    };
  }

  global.GAS_BRIDGE = {
    execUrl: GAS_EXEC_URL,
    WRITE_ACTIONS,
    call(action, payload) {
      return new Promise((resolve, reject) => {
        callViaFetch_(action, payload || {}, resolve, reject);
      });
    }
  };

  if (!isGasNative) {
    global.google = global.google || {};
    global.google.script = global.google.script || {};
    global.google.script.run = buildScriptApi();
  }
})(window);
