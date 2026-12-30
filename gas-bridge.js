(function (global) {
  const GAS_API_URL = global.GAS_API_URL || "";

  function setApiUrl(url) {
    global.GAS_API_URL = String(url || "").trim();
  }

  function getApiUrl() {
    return String(global.GAS_API_URL || GAS_API_URL || "").trim();
  }

  async function callGasApi(action, payload, method) {
    const endpoint = getApiUrl();
    if (!endpoint) {
      throw new Error("GAS_API_URL belum diatur.");
    }

    const httpMethod = (method || (payload && Object.keys(payload).length > 0 ? "POST" : "GET")).toUpperCase();
    const bodyObj = Object.assign({ action: action }, payload || {});

    let response;
    if (httpMethod === "GET") {
      const params = new URLSearchParams();
      Object.keys(bodyObj).forEach(function (key) {
        if (bodyObj[key] !== undefined && bodyObj[key] !== null) {
          params.set(key, typeof bodyObj[key] === "object" ? JSON.stringify(bodyObj[key]) : String(bodyObj[key]));
        }
      });
      const sep = endpoint.indexOf("?") === -1 ? "?" : "&";
      response = await fetch(endpoint + sep + params.toString(), {
        method: "GET",
        redirect: "follow"
      });
    } else {
      response = await fetch(endpoint, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(bodyObj)
      });
    }

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error(
        "Respons API bukan JSON valid (HTTP " +
          response.status +
          "). Pastikan Web App di-deploy dengan akses 'Anyone'."
      );
    }

    if (!response.ok) {
      throw new Error((data && data.message) || "HTTP " + response.status);
    }

    if (data && data.ok === false) {
      throw new Error(data.message || "Permintaan API gagal.");
    }

    return data && Object.prototype.hasOwnProperty.call(data, "data") ? data.data : data;
  }

  function createRunner(handlers) {
    const successCb = (handlers && handlers.success) || function () {};
    const failureCb =
      (handlers && handlers.failure) ||
      function (err) {
        console.error(err);
      };

    return new Proxy(
      {},
      {
        get: function (_target, prop) {
          return function () {
            const args = Array.prototype.slice.call(arguments);
            const action = String(prop);
            const payload = buildPayloadFromAction_(action, args);
            const method = action === "getInitData" || action === "getRekapHarianSemuaKelas" || action === "getRekapNominatifBulanan" ? "GET" : "POST";

            callGasApi(action, payload, method)
              .then(successCb)
              .catch(failureCb);
          };
        }
      }
    );
  }

  function buildPayloadFromAction_(action, args) {
    if (action === "verifikasiPasswordAksi" || action === "verifyAdminPassword") {
      return { password: args[0] || "" };
    }
    if (action === "getRekapHarianSemuaKelas") {
      return { tanggal: args[0] || "" };
    }
    if (action === "getRekapNominatifBulanan") {
      return { kelas: args[0] || "", bulan: args[1] || "", tahun: args[2] || "" };
    }
    if (args.length === 1 && args[0] && typeof args[0] === "object" && !Array.isArray(args[0])) {
      return args[0];
    }
    return { args: args };
  }

  global.gasBridge = {
    setApiUrl: setApiUrl,
    getApiUrl: getApiUrl,
    callGasApi: callGasApi,
    script: {
      run: createRunner({ success: null, failure: null })
    }
  };

  if (!global.google || !global.google.script || !global.google.script.run) {
    global.google = global.google || {};
    global.google.script = global.google.script || {};
    global.google.script.run = new Proxy(
      {},
      {
        get: function (_t, prop) {
          let successCb = function () {};
          let failureCb = function (err) {
            console.error(err);
          };
          const runner = {
            withSuccessHandler: function (fn) {
              successCb = fn || successCb;
              return runner;
            },
            withFailureHandler: function (fn) {
              failureCb = fn || failureCb;
              return runner;
            }
          };
          return new Proxy(runner, {
            get: function (target, methodName) {
              if (methodName === "withSuccessHandler" || methodName === "withFailureHandler") {
                return target[methodName];
              }
              return function () {
                const args = Array.prototype.slice.call(arguments);
                const action = String(methodName);
                const payload = buildPayloadFromAction_(action, args);
                const httpMethod =
                  action === "getInitData" ||
                  action === "getRekapHarianSemuaKelas" ||
                  action === "getRekapNominatifBulanan"
                    ? "GET"
                    : "POST";
                callGasApi(action, payload, httpMethod)
                  .then(successCb)
                  .catch(failureCb);
              };
            }
          });
        }
      }
    );
  }
})(window);
