import "./fanpy-card-editor.js";
import { t } from "./translations.js";
import { CARD_CSS } from "./styles.js";

const STYLE = CARD_CSS;

// Updates the existing DOM to match `next`, keeping the nodes that did not
// change so taps, pointer capture and animations survive a re-render.
function patchChildren(current, next) {
  const nextNodes = Array.from(next.childNodes);
  nextNodes.forEach((node, i) => {
    const old = current.childNodes[i];
    if (!old) {
      current.appendChild(node);
    } else if (old.nodeType !== node.nodeType || old.nodeName !== node.nodeName) {
      current.replaceChild(node, old);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      for (const { name } of Array.from(old.attributes)) {
        const userState = name === "open" && old.nodeName === "DETAILS";
        if (!node.hasAttribute(name) && !userState) old.removeAttribute(name);
      }
      for (const { name, value } of Array.from(node.attributes)) {
        if (old.getAttribute(name) !== value) old.setAttribute(name, value);
      }
      patchChildren(old, node);
    } else if (old.nodeValue !== node.nodeValue) {
      old.nodeValue = node.nodeValue;
    }
  });
  while (current.childNodes.length > nextNodes.length) {
    current.removeChild(current.lastChild);
  }
}

class FanpyCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._renderedSignature = null;
    this._dragging = false;
    this._boundRings = new WeakSet();
    this._countdownTimer = null;
    this.shadowRoot.addEventListener("click", (e) => this._handleClick(e));
  }

  connectedCallback() {
    this._syncCountdown();
  }

  disconnectedCallback() {
    this._stopCountdown();
  }

  static async getConfigElement() {
    await customElements.whenDefined("fanpy-card-editor");
    return document.createElement("fanpy-card-editor");
  }

  static getStubConfig() {
    return { name: "SALÓN", prefix: "ventilador_salon" };
  }

  setConfig(config) {
    if (!config) {
      this._config = {};
      this._render();
      return;
    }
    this._config = JSON.parse(JSON.stringify(config));
    this._render();
  }

  set hass(hass) {
    const prevHass = this._hass;
    this._hass = hass;
    if (prevHass) {
      const n = this._numTimers();
      for (let i = 1; i <= n; i++) {
        const e = this._timerEntity(i);
        if (this._timerFinished(prevHass.states?.[e], hass.states?.[e])) {
          this._autoPowerOff();
        }
      }
    }
    this._renderIfChanged();
  }

  _signature() {
    if (!this._hass) return "";
    const prefix = this._config.prefix || `ventilador_${this._slugify(this._config.name)}`;
    const entities = [
      this._mapEntity("power_state"),
      this._mapEntity("light_state"),
      this._mapEntity("speed_state"),
      `select.${this._entityPrefix()}_${prefix}_num_timers`,
    ];
    for (let i = 1; i <= Math.max(3, this._numTimers()); i++) {
      entities.push(this._timerEntity(i));
    }
    return JSON.stringify([
      this._hass.language,
      entities.map((id) => {
        const s = this._hass.states?.[id];
        return s ? [s.state, s.attributes?.options, s.attributes?.finishes_at] : null;
      }),
    ]);
  }

  _renderIfChanged() {
    if (this._signature() !== this._renderedSignature) this._render();
  }

  _state(entity) {
    if (!this._hass || !entity) return null;
    const s = this._hass.states[entity];
    return s ? s.state : null;
  }

  _call(script) {
    if (!this._hass || !script) return Promise.reject(new Error("no hass or script"));
    const name = script.replace(/^script\./, "");
    if (!this._hass.callService) return Promise.reject(new Error("no callService"));
    if (!this._hass.states[script]) return Promise.reject(new Error(`script not found: ${script}`));
    return this._hass.callService("script", name).catch((e) => {
      console.error("FanCustomCard: service call failed", script, e);
    });
  }

  _callService(domain, service, data) {
    if (!this._hass) return Promise.reject(new Error("no hass"));
    if (domain !== "button" && data && data.entity_id && !this._hass.states[data.entity_id]) {
      return Promise.reject(new Error(`entity not found: ${data.entity_id}`));
    }
    return this._hass.callService(domain, service, data).catch((e) => {
      console.error("FanCustomCard: service call failed", `${domain}.${service}`, e);
    });
  }

  _mode() {
    return this._config.mode || "fanpypro_remote";
  }

  _entityPrefix() {
    const mode = this._mode();
    if (mode === "fanpy_remote" || mode === "fanpy_direct") return "fanpy";
    return "fanpypro";
  }

  _numTimers() {
    const config = this._config;
    const pp = config.prefix || `ventilador_${this._slugify(config.name)}`;
    const ep = this._entityPrefix();
    const entityId = `select.${ep}_${pp}_num_timers`;
    const state = this._hass?.states?.[entityId]?.state;
    if (state !== undefined) return parseInt(state, 10) || 0;
    if (config.num_timers !== undefined) return parseInt(config.num_timers, 10) || 0;
    return 3;
  }

  _mapEntity(type) {
    const mode = this._mode();
    const p = this._config.prefix;
    const speedPrefix = p || (this._config.name ? `ventilador_${this._slugify(this._config.name)}` : null);
    const isFanpy = mode.startsWith("fanpy");
    const isDirect = mode === "direct" || mode === "fanpy_direct" || mode === "fanpypro_direct";
    const ep = this._entityPrefix();

    switch (type) {
      case "power_state":
        if (isDirect) return this._config.entity_fan;
        return isFanpy ? `fan.${ep}_${p}` : `input_boolean.${p}_power`;
      case "light_state":
        if (isDirect) return this._config.entity_light;
        return isFanpy ? `light.${ep}_${p}_luz` : `input_boolean.${p}_luz`;
      case "speed_state":
        if (isFanpy) return `select.${ep}_${speedPrefix}_velocidad`;
        return `input_select.${speedPrefix}_velocidad`;
      case "power_moreinfo":
        if (isDirect) return this._config.entity_fan;
        return isFanpy ? `fan.${ep}_${p}` : `binary_sensor.${p}_power`;
      case "light_moreinfo":
        if (isDirect) return this._config.entity_light;
        return isFanpy ? `light.${ep}_${p}_luz` : `binary_sensor.${p}_luz`;
    }
    return null;
  }

  _execute(cmd, data) {
    const mode = this._mode();
    const isDirect = mode === "direct" || mode === "fanpy_direct" || mode === "fanpypro_direct";
    const isFanpy = mode.startsWith("fanpy");
    const config = this._config;
    const ep = this._entityPrefix();
    let p;

    const scriptFor = (key, fallback) => {
      return config[key] || `script.${config.prefix || `ventilador_${this._slugify(config.name)}`}_${fallback}`;
    };

    const fanEntityId = () => `fan.${ep}_${config.prefix}`;
    const lightEntityId = () => `light.${ep}_${config.prefix}_luz`;

    switch (cmd) {
      case "power": {
        const on = isDirect
          ? this._state(config.entity_fan) === "on"
          : this._state(this._mapEntity("power_state")) === "on";
        if (isDirect) {
          p = this._callService("switch", on ? "turn_off" : "turn_on", { entity_id: config.entity_fan });
        } else if (isFanpy) {
          p = this._callService("fan", on ? "turn_off" : "turn_on", { entity_id: fanEntityId() });
        } else {
          p = this._call(on ? scriptFor("power_off_script", "power_off") : scriptFor("power_on_script", "power_on"));
        }
        break;
      }
      case "luz": {
        if (isDirect) {
          const on = this._state(config.entity_light) === "on";
          p = this._callService("light", on ? "turn_off" : "turn_on", { entity_id: config.entity_light });
        } else if (isFanpy) {
          const on = this._state(this._mapEntity("light_state")) === "on";
          p = this._callService("light", on ? "turn_off" : "turn_on", { entity_id: lightEntityId() });
        } else {
          const on = this._state(this._mapEntity("light_state")) === "on";
          p = this._call(on ? scriptFor("luz_off_script", "luz_off") : scriptFor("luz_on_script", "luz_on"));
        }
        break;
      }
      case "luz_fria":
        p = isDirect
          ? this._callService("light", "turn_on", { entity_id: config.entity_light, color_temp: 153 })
          : this._call(scriptFor("luz_fria_script", "luz_fria"));
        break;
      case "luz_neutra":
        p = isDirect
          ? this._callService("light", "turn_on", { entity_id: config.entity_light, color_temp: 350 })
          : this._call(scriptFor("luz_neutra_script", "luz_neutra"));
        break;
      case "luz_calida":
        p = isDirect
          ? this._callService("light", "turn_on", { entity_id: config.entity_light, color_temp: 500 })
          : this._call(scriptFor("luz_calida_script", "luz_calida"));
        break;
      case "intensidad_baja":
        p = isDirect
          ? this._callService("light", "turn_on", { entity_id: config.entity_light, brightness_step_pct: -25 })
          : this._call(scriptFor("intensidad_baja_script", "intensidad_baja"));
        break;
      case "intensidad_alta":
        p = isDirect
          ? this._callService("light", "turn_on", { entity_id: config.entity_light, brightness_step_pct: 25 })
          : this._call(scriptFor("intensidad_alta_script", "intensidad_alta"));
        break;
      case "vel": {
        if (isFanpy && !isDirect) {
          const velEntity = this._hass?.states?.[this._mapEntity("speed_state")];
          const velOptions = velEntity?.attributes?.options;
          const nv = Array.isArray(velOptions) ? velOptions.length : 6;
          const pct = Math.round(parseInt(data, 10) / nv * 100);
          p = this._callService("fan", "set_percentage", { entity_id: fanEntityId(), percentage: pct });
        } else {
          p = this._call(scriptFor(`velocidad_${data}_script`, `velocidad_${data}`));
        }
        break;
      }
      case "timer": {
        const pow = this._state(this._mapEntity("power_state"));
        if (pow !== "on") return;
        const te = this._timerEntity(data);
        if (this._timerRunning(data)) {
          // Pressing the running timer again means "switch off now".
          this._callService("timer", "cancel", { entity_id: te });
          this._autoPowerOff();
          return;
        }
        for (let i = 1; i <= 3; i++) {
          if (i !== parseInt(data) && this._timerRunning(i)) {
            const ot = this._timerEntity(i);
            this._callService("timer", "cancel", { entity_id: ot });
          }
        }
        p = this._callService("timer", "start", { entity_id: te });
        break;
      }
      case "resync": {
        const buttonEntity = `button.${ep}_${config.prefix}_resync_luz`;
        p = this._callService("button", "press", { entity_id: buttonEntity });
        break;
      }
      case "resync_fan": {
        const buttonEntity = `button.${ep}_${config.prefix}_resync_fan`;
        p = this._callService("button", "press", { entity_id: buttonEntity });
        break;
      }
    }
    return p;
  }

  _timerEntity(timerNum) {
    const configured = this._config[`timer${timerNum}_entity`];
    if (configured) return configured;
    const prefix = this._config.prefix || `ventilador_${this._slugify(this._config.name)}`;
    const entity = `timer.${prefix}_timer_${timerNum}`;
    const legacy = `timer.timer_${prefix}_${timerNum}`;
    const states = this._hass?.states;
    return !states?.[entity] && states?.[legacy] ? legacy : entity;
  }

  // A cancelled timer also goes from active to idle, so only one that reached
  // its end time counts. Old transitions seen by a view that was in the
  // background are ignored.
  _timerFinished(previous, current) {
    if (previous?.state !== "active" || current?.state !== "idle") return false;
    const end = Date.parse(previous.attributes?.finishes_at);
    const changed = Date.parse(current.last_changed);
    return changed >= end - 1000 && Date.now() - changed < 60000;
  }

  _timerRunning(timerNum) {
    const entity = this._timerEntity(timerNum);
    return this._hass?.states?.[entity]?.state === "active";
  }

  _formatCountdown(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(s / 3600);
    const minutes = Math.floor((s % 3600) / 60);
    const seconds = String(s % 60).padStart(2, "0");
    return hours > 0
      ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
      : `${minutes}:${seconds}`;
  }

  _stopCountdown() {
    if (this._countdownTimer !== null) {
      clearInterval(this._countdownTimer);
      this._countdownTimer = null;
    }
  }

  // Only touches the countdown text each tick, never re-renders the card.
  _syncCountdown() {
    this._stopCountdown();
    const el = this.shadowRoot.querySelector("[data-countdown]");
    if (!el || !this._hass) return;
    const numTimers = this._config.has_timer !== false ? this._numTimers() : 0;
    let end = NaN;
    for (let i = 1; i <= numTimers; i++) {
      const state = this._hass.states?.[this._timerEntity(i)];
      if (state?.state === "active") {
        end = Date.parse(state.attributes?.finishes_at);
        break;
      }
    }
    if (!Number.isFinite(end)) return;
    const update = () => {
      const text = this._formatCountdown(Math.ceil((end - Date.now()) / 1000));
      if (el.textContent !== text) el.textContent = text;
    };
    update();
    this._countdownTimer = setInterval(update, 250);
  }

  _autoPowerOff() {
    // The integration may already have turned it off.
    if (this._state(this._mapEntity("power_state")) !== "on") return;
    const config = this._config;
    const mode = this._mode();
    const isFanpy = mode.startsWith("fanpy");
    const ep = this._entityPrefix();
    if (mode === "direct" || mode === "fanpy_direct" || mode === "fanpypro_direct") {
      this._callService("switch", "turn_off", { entity_id: config.entity_fan });
    } else if (isFanpy) {
      this._callService("fan", "turn_off", { entity_id: `fan.${ep}_${config.prefix}` });
    } else {
      const s = (key, fallback) => config[key] || `script.${config.prefix || `ventilador_${this._slugify(config.name)}`}_${fallback}`;
      this._call(s("power_off_script", "power_off"));
    }
  }

  _slugify(text) {
    if (!text) return "";
    return text.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }

  _ringArc(from, to) {
    const point = (deg) => `${160 + 135 * Math.cos(deg * Math.PI / 180)} ${160 + 135 * Math.sin(deg * Math.PI / 180)}`;
    return `M ${point(from)} A 135 135 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
  }

  _ringDot(deg) {
    return [160 + 135 * Math.cos(deg * Math.PI / 180), 160 + 135 * Math.sin(deg * Math.PI / 180)];
  }

  _spinDuration(numVel, speed) {
    return numVel <= 1 ? 1.3 : Math.max(0.6, 2.4 - speed * 0.3 * 6 / numVel);
  }

  _esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  _buildRingSVG(numVel, activeVel, isOn) {
    const showText = numVel > 1;
    const end = 135 + 270 * (showText ? activeVel / numVel : 1);
    const [x, y] = this._ringDot(end);
    const solo = this._esc(t(this._hass, isOn ? "on" : "off"));
    return `<svg viewBox="0 0 320 320" aria-hidden="true">
      <defs>
        <linearGradient id="fcGauge" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#22d3ee"></stop>
          <stop offset="55%" stop-color="#0ea5e9"></stop>
          <stop offset="100%" stop-color="#6366f1"></stop>
        </linearGradient>
      </defs>
      <path class="arc-bg" d="${this._ringArc(135, 405)}"/>
      <path class="arc-active" d="${this._ringArc(135, end)}"/>
      <circle class="arc-dot" cx="${x}" cy="${y}" r="9"/>
      ${showText ? `
      <text x="160" y="168" class="speed-num">${activeVel}</text>
      <text x="160" y="196" class="speed-label-ring">${this._esc(t(this._hass, isOn ? "velocidad" : "off"))}</text>
      ` : `
      <text x="160" y="172" class="speed-label-ring solo${isOn ? " solo-on" : ""}">${solo}</text>
      `}
    </svg>`;
  }

  _render() {
    // A ring drag draws its own preview; it re-renders when it ends.
    if (this._dragging) return;

    const config = this._config;
    const hass = this._hass;
    this._renderedSignature = config && hass ? this._signature() : null;

    const empty = (key) => `<div class="card"><div class="empty">
      <div class="logo"><ha-icon icon="mdi:fan"></ha-icon></div>
      <div class="empty-text">${this._esc(t(hass, key))}</div>
    </div></div>`;
    const mode = config ? this._mode() : null;
    const isDirect = mode === "direct" || mode === "fanpy_direct";

    let body;
    if (!config) body = empty("no_config");
    else if (!hass) body = empty("no_hass");
    else if (isDirect && !config.entity_fan) body = empty("no_config");
    else if (!isDirect && !config.prefix) body = empty("no_config");
    else body = this._fanHTML();

    const template = document.createElement("template");
    template.innerHTML = `<style>${STYLE}</style>${body}`;
    patchChildren(this.shadowRoot, template.content);
    this._bind();
    this._syncCountdown();
  }

  _fanHTML() {
    const config = this._config;
    const hass = this._hass;
    const L = (key) => this._esc(t(hass, key));
    const p = config.prefix || `ventilador_${this._slugify(config.name)}`;

    const isOn = this._state(this._mapEntity("power_state")) === "on";
    const luzOn = this._state(this._mapEntity("light_state")) === "on";

    const activeVel = parseInt(this._state(this._mapEntity("speed_state")) || "0", 10);
    const numVel = this._numSpeeds();
    const showSpeed = numVel > 1;
    const ringVel = Math.max(1, Math.min(activeVel || 1, numVel));

    const hasLight = config.has_light !== false;
    const hasTemp = hasLight && config.has_light_temperature !== false;
    const temps = [
      ["luz_fria", "fria", "mdi:snowflake", hasTemp && config.has_light_temperature_fria !== false],
      ["luz_neutra", "neutra", "mdi:circle-half-full", hasTemp && config.has_light_temperature_neutra === true],
      ["luz_calida", "calida", "mdi:white-balance-sunny", hasTemp && config.has_light_temperature_calida !== false],
    ].filter((temp) => temp[3]);
    const hasInt = hasLight && config.has_light_intensity !== false;
    const canHaveResync = this._mode() === "fanpy_remote" || this._mode() === "fanpypro_remote" || this._mode() === "fanpypro_hybrid";
    const hasResync = canHaveResync && hasLight && config.has_light_resync !== false;
    const hasFanResync = canHaveResync && config.has_fan_resync !== false;
    const hasRing = config.has_ring !== false;
    const hasAnim = config.has_animation !== false;
    const numTimers = config.has_timer !== false ? this._numTimers() : 0;

    const name = this._esc(config.name || p);
    const subtitleParts = [L(isOn ? "encendido" : "apagado")];
    if (showSpeed && activeVel) {
      subtitleParts.push(`${L(isOn ? "velocidad" : "ultima_velocidad")} ${activeVel}`);
    }

    const defaultLabels = { 1: "1h", 2: "2h", 3: "4h" };
    const timers = Array.from({ length: numTimers }, (_, i) => {
      const n = i + 1;
      return {
        n,
        running: this._timerRunning(n),
        label: this._esc(config[`timer${n}_label`] || defaultLabels[n] || `${n}h`),
      };
    });
    const running = timers.find((timer) => timer.running);

    const header = `<header class="head">
      <div class="brand">
        <div class="logo${isOn ? " live" : ""}"><ha-icon icon="mdi:fan" class="${isOn && hasAnim ? "spin" : ""}"></ha-icon></div>
        <div class="titles">
          <div class="title">${name}</div>
          <div class="subtitle">${subtitleParts.join(" · ")}</div>
        </div>
      </div>
      <button type="button" class="status entity-link tone-${isOn ? "green" : "grey"}${isOn ? " on" : ""}" data-more-info="power" aria-label="${L("more_info")}">
        <span class="status-dot"></span>
        <span>${L(isOn ? "en_marcha" : "apagado")}</span>
      </button>
    </header>`;

    const fanPlug = `<div class="plug tone-blue fan-plug${isOn ? " on" : ""}">
      <button type="button" class="plug-main entity-link" data-more-info="power" aria-label="${L("ventilator")} · ${L("more_info")}">
        <span class="plug-icon"><ha-icon icon="mdi:fan"></ha-icon></span>
        <span class="plug-text">
          <span class="plug-name">${L("ventilator")}</span>
          <span class="plug-desc">${L(isOn ? "encendido" : "apagado")}</span>
        </span>
      </button>
      <button type="button" class="plug-toggle" role="switch" aria-checked="${isOn}" data-cmd="power" aria-label="${L("ventilator")}">
        <span class="mini-switch" aria-hidden="true"><span class="mini-knob"></span></span>
      </button>
    </div>`;

    const speedSection = `<section class="section">
      <div class="section-head"><span class="section-title">${L("velocidad")}</span></div>
      ${hasRing ? `<div class="gauge-wrap" data-cmd="ring" aria-hidden="true">${this._buildRingSVG(numVel, ringVel, isOn)}</div>` : ""}
      ${showSpeed ? `<div class="segmented" role="group" aria-label="${L("velocidad")}">
        ${Array.from({ length: numVel }, (_, i) => `<button type="button" class="seg${activeVel === i + 1 ? " active" : ""}" data-cmd="vel" data-val="${i + 1}" aria-pressed="${activeVel === i + 1}">${i + 1}</button>`).join("")}
      </div>` : ""}
    </section>`;

    const lightSection = hasLight ? `<section class="section">
      <div class="section-head"><span class="section-title">${L("luz")}</span></div>
      <div class="light-body">
        <div class="plug tone-amber${luzOn ? " on" : ""}">
          <button type="button" class="plug-main entity-link" data-more-info="luz" aria-label="${L("luz")} · ${L("more_info")}">
            <span class="plug-icon"><ha-icon icon="mdi:lightbulb"></ha-icon></span>
            <span class="plug-text">
              <span class="plug-name">${L("luz")}</span>
              <span class="plug-desc">${L(luzOn ? "encendida" : "apagada")}</span>
            </span>
          </button>
          <button type="button" class="plug-toggle" role="switch" aria-checked="${luzOn}" data-cmd="luz" aria-label="${L("luz")}">
            <span class="mini-switch" aria-hidden="true"><span class="mini-knob"></span></span>
          </button>
        </div>
        ${temps.length ? `<div class="segmented actions" role="group" aria-label="${L("temperatura")}">
          ${temps.map(([cmd, key, icon]) => `<button type="button" class="seg" data-cmd="${cmd}"><ha-icon icon="${icon}"></ha-icon><span>${L(key)}</span></button>`).join("")}
        </div>` : ""}
        ${hasInt ? `<div class="stepper">
          <span class="plug-icon"><ha-icon icon="mdi:brightness-6"></ha-icon></span>
          <span class="plug-text"><span class="plug-name">${L("intensidad")}</span></span>
          <span class="stepper-btns">
            <button type="button" class="step-btn" data-cmd="intensidad_baja" aria-label="${L("int_menos")}"><ha-icon icon="mdi:minus"></ha-icon></button>
            <button type="button" class="step-btn" data-cmd="intensidad_alta" aria-label="${L("int_mas")}"><ha-icon icon="mdi:plus"></ha-icon></button>
          </span>
        </div>` : ""}
      </div>
    </section>` : "";

    const timerSection = timers.length ? `<section class="section">
      <div class="section-head">
        <span class="section-title">${L("timer")}</span>
        <span class="section-actions">
          ${running ? `<span class="count-chip tone-cyan"><ha-icon icon="mdi:timer-outline"></ha-icon>${running.label}</span><span class="count-chip tone-blue" data-countdown></span>` : ""}
        </span>
      </div>
      <div class="chips">
        ${timers.map((timer) => `<button type="button" class="chip${timer.running ? " active" : ""}" data-cmd="timer" data-val="${timer.n}" aria-pressed="${timer.running}"${isOn ? "" : " disabled"}><ha-icon icon="mdi:timer-outline"></ha-icon><span>${timer.label}</span></button>`).join("")}
      </div>
    </section>` : "";

    const resyncSection = (hasResync || hasFanResync) ? `<details class="section">
      <summary class="section-head">
        <span class="section-title">${L("desincronizado")}</span>
        <span class="section-btn" aria-hidden="true"><ha-icon icon="mdi:chevron-down"></ha-icon></span>
      </summary>
      <div class="chips">
        ${hasResync ? `<button type="button" class="chip action" data-cmd="resync"><ha-icon icon="mdi:lightbulb"></ha-icon><span>${L("corregir_luz")}</span></button>` : ""}
        ${hasFanResync ? `<button type="button" class="chip action" data-cmd="resync_fan"><ha-icon icon="mdi:fan"></ha-icon><span>${L("corregir_ventilador")}</span></button>` : ""}
      </div>
    </details>` : "";

    const hasMain = hasRing || showSpeed;
    const hasSide = hasLight || timers.length > 0 || hasResync || hasFanResync;

    return `
      <div class="card${isOn ? "" : " power-off"}" style="--fc-spin-duration: ${this._spinDuration(numVel, ringVel)}s">
        ${header}
        ${fanPlug}
        ${hasMain || hasSide ? `<div class="layout${hasMain && hasSide ? "" : " solo"}">
          ${hasMain ? `<div class="main">${speedSection}</div>` : ""}
          ${hasSide ? `<div class="side">${lightSection}${timerSection}${resyncSection}</div>` : ""}
        </div>` : ""}
      </div>`;
  }

  _bind() {
    for (const el of this.shadowRoot.querySelectorAll("[data-cmd=ring]")) {
      if (this._boundRings.has(el)) continue;
      this._boundRings.add(el);
      this._initRingDrag(el);
    }
  }

  _handleClick(e) {
    const infoEl = e.target.closest("[data-more-info]");
    if (infoEl) {
      const entityId = infoEl.dataset.moreInfo === "power"
        ? this._mapEntity("power_moreinfo")
        : this._mapEntity("light_moreinfo");
      if (entityId) {
        this.dispatchEvent(new CustomEvent("hass-more-info", {
          detail: { entityId },
          bubbles: true, composed: true,
        }));
      }
      return;
    }

    const btn = e.target.closest("[data-cmd]");
    if (!btn) return;
    const cmd = btn.dataset.cmd;
    if (cmd === "ring") return;
    this._execute(cmd, btn.dataset.val);
  }

  _numSpeeds() {
    const options = this._hass?.states?.[this._mapEntity("speed_state")]?.attributes?.options;
    return Array.isArray(options) ? options.length : 6;
  }

  _initRingDrag(ring) {
    const getSpeed = (clientX, clientY) => {
      const nv = this._numSpeeds();
      if (nv <= 1) return -1;
      const rect = ring.getBoundingClientRect();
      // The viewBox is 320x300 with the ring centred at (160, 160).
      const maxR = rect.width / 2;
      const dx = clientX - (rect.left + maxR);
      const dy = clientY - (rect.top + maxR);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < maxR * 0.65 || dist > maxR) return -1;
      let angle = Math.atan2(dy, dx) * 180 / Math.PI - 135;
      if (angle < 0) angle += 360;
      // Past the end of the arc, snap to the nearest end.
      if (angle > 315) angle = 0;
      return Math.max(1, Math.min(nv, Math.round(Math.min(270, angle) / 270 * nv)));
    };

    const preview = (speed) => {
      const end = 135 + 270 * speed / this._numSpeeds();
      const [x, y] = this._ringDot(end);
      ring.classList.add("preview");
      ring.querySelector(".arc-active")?.setAttribute("d", this._ringArc(135, end));
      ring.querySelector(".arc-dot")?.setAttribute("cx", x);
      ring.querySelector(".arc-dot")?.setAttribute("cy", y);
      const num = ring.querySelector(".speed-num");
      if (num) num.textContent = speed;
      const label = ring.querySelector(".speed-label-ring");
      if (label) label.textContent = t(this._hass, "velocidad");
      for (const button of this.shadowRoot.querySelectorAll("[data-cmd=vel]")) {
        button.classList.toggle("sel", Number(button.dataset.val) === speed);
      }
    };

    let dragging = false;

    ring.addEventListener("pointerdown", (e) => {
      const vel = getSpeed(e.clientX, e.clientY);
      if (vel < 0) return;
      ring.setPointerCapture(e.pointerId);
      dragging = true;
      this._dragging = true;
      preview(vel);
    });

    ring.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const vel = getSpeed(e.clientX, e.clientY);
      if (vel > 0) preview(vel);
    });

    ring.addEventListener("pointerup", (e) => {
      if (!dragging) return;
      dragging = false;
      this._dragging = false;
      const vel = getSpeed(e.clientX, e.clientY);
      if (vel > 0) {
        // Keep the preview until the new state arrives.
        this._execute("vel", vel)?.catch(() => this._render());
        this._renderIfChanged();
      } else {
        this._render();
      }
    });

    ring.addEventListener("pointercancel", () => {
      if (!dragging) return;
      dragging = false;
      this._dragging = false;
      this._render();
    });
  }
}

customElements.define("fanpy-card", FanpyCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "fanpy-card",
  name: "Fanpy Card",
  description: "Fanpy card to control ceiling fans with light and speed",
  preview: true,
});
