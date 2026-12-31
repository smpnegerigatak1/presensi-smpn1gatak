window.GAS_API_URL = "https://script.google.com/macros/s/AKfycbz-1XpvajEMOsjfHSrsJCmt1nWdj2u2T8QoUdg12UdSzXwJXm9fFAWdG2RjewsIKVii/exec";

(function () {
  const originalCallGas = window.callGas_;

  window.callGas_ = function (fnName, ...args) {
    if (window.google && google.script && google.script.run) {
      return new Promise((resolve, reject) => {
        google.script.run
          .withFailureHandler(reject)
          .withSuccessHandler(resolve)[fnName](...args);
      });
    }

    const endpoint = window.GAS_API_URL;
    if (!endpoint || endpoint.includes("GANTI_WITH_DEPLOYMENT_ID")) {
      return Promise.reject(new Error("GAS_API_URL belum diatur di gas-bridge.js."));
    }

    // Read-only actions bisa memakai JSONP fallback bila CORS membatasi; mutasi memakai POST
    const readActions = new Set([
      "getInitData",
      "getKelasBelumPresensi",
      "cekStatusPresensi",
      "getMuridDanPresensiByKelas",
      "getProfilPelanggaranMurid",
      "getMonitoringIndividu",
      "getDataSubMenuKokulikuler",
      "getRekapHapalanQuran",
      "getRekapBulananKokulikuler",
      "getRekapHarianSemuaKelas",
      "getDashboardBulananSekolah",
      "getRekapNominatifBulanan"
    ]);

    if (readActions.has(fnName)) {
      return jsonpRequest_(endpoint, fnName, args).catch(() => postRequest_(endpoint, fnName, args));
    }

    return postRequest_(endpoint, fnName, args);
  };

  function postRequest_(endpoint, fnName, args) {
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: fnName, args })
    }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
  }

  function jsonpRequest_(endpoint, fnName, args) {
    return new Promise((resolve, reject) => {
      const cbName = "gasCb_" + Date.now() + "_" + Math.floor(Math.random() * 1e6);
      const script = document.createElement("script");
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("JSONP timeout"));
      }, 15000);

      function cleanup() {
        clearTimeout(timer);
        delete window[cbName];
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[cbName] = (data) => {
        cleanup();
        resolve(data);
      };

      const params = new URLSearchParams({
        action: fnName,
        args: JSON.stringify(args || []),
        callback: cbName
      });
      script.src = `${endpoint}?${params.toString()}`;
      script.onerror = () => {
        cleanup();
        reject(new Error("JSONP load error"));
      };
      document.body.appendChild(script);
    });
  }

  if (typeof originalCallGas === "function") {
    window.__originalCallGas = originalCallGas;
  }
})();
