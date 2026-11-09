/* CDP sobre pipe (Chromium headless). Reescrito tras el borrado de /tmp. */
"use strict";
const { spawn } = require("child_process");

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(ch, sessionId) {
    this.ch = ch;
    this.sessionId = sessionId;
    this.id = 0;
    this.esperas = new Map();
    this.errores = [];
    ch.stdio[4].on("data", (chunk) => {
      this._buf = Buffer.concat([this._buf || Buffer.alloc(0), chunk]);
      let idx;
      while ((idx = this._buf.indexOf(0)) >= 0) {
        const msg = this._buf.subarray(0, idx).toString("utf8");
        this._buf = this._buf.subarray(idx + 1);
        if (!msg) continue;
        let m;
        try { m = JSON.parse(msg); } catch (e) { continue; }
        if (m.id !== undefined && this.esperas.has(m.id)) {
          const { res, rej } = this.esperas.get(m.id);
          this.esperas.delete(m.id);
          m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
        } else if (m.method === "Runtime.exceptionThrown") {
          this.errores.push(String((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text));
        } else if (m.method === "Log.entryAdded" && m.params.entry.level === "error") {
          this.errores.push(m.params.entry.text);
        }
      }
    });
  }

  send(metodo, params = {}) {
    const id = ++this.id;
    const msg = { id, method: metodo, params };
    if (this.sessionId) msg.sessionId = this.sessionId;
    this.ch.stdio[3].write(JSON.stringify(msg) + "\0");
    return new Promise((res, rej) => this.esperas.set(id, { res, rej }));
  }

  async eval(expr, awaitPromise = true) {
    const r = await this.send("Runtime.evaluate", {
      expression: expr, returnByValue: true, awaitPromise, userGesture: true
    });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error("Excepción en página: " +
        ((d.exception && d.exception.description) || d.text || "?"));
    }
    return r.result ? r.result.value : undefined;
  }

  consolaErrores() { return this.errores; }

  async cerrar() {
    try { await this.send("Target.closeTarget", { targetId: this.targetId }); } catch (e) { /* */ }
    try { this.ch.kill(); } catch (e) { /* */ }
    await esperar(500);
  }

  static async crear(perfil, urlInicial) {
    const ch = spawn(CHROME, [
      "--headless=new", "--no-sandbox", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
      "--remote-debugging-pipe",
      "--user-data-dir=" + perfil,
      "--autoplay-policy=no-user-gesture-required",
      "--window-size=1400,900",
      urlInicial || "about:blank"
    ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });

    let buf = Buffer.alloc(0), id = 0;
    const esperas0 = new Map();
    ch.stdio[4].on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      let idx;
      while ((idx = buf.indexOf(0)) >= 0) {
        const msg = buf.subarray(0, idx).toString("utf8");
        buf = buf.subarray(idx + 1);
        if (!msg) continue;
        let m;
        try { m = JSON.parse(msg); } catch (e) { continue; }
        if (m.id !== undefined && esperas0.has(m.id)) {
          const { res, rej } = esperas0.get(m.id);
          esperas0.delete(m.id);
          m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
        }
      }
    });
    const send0 = (method, params = {}) => {
      const i = ++id;
      ch.stdio[3].write(JSON.stringify({ id: i, method, params }) + "\0");
      return new Promise((res, rej) => esperas0.set(i, { res, rej }));
    };
    await send0("Browser.getVersion");
    const { targetId } = await send0("Target.createTarget", { url: urlInicial || "about:blank" });
    const { sessionId } = await send0("Target.attachToTarget", { targetId, flatten: true });
    const cdp = new CDP(ch, sessionId);
    cdp.targetId = targetId;
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    return cdp;
  }
}

module.exports = { CDP, esperar };
