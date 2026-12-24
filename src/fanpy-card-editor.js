import { t } from "./translations.js";

const DEFAULT_TIMER_LABELS = { 1: "1h", 2: "2h", 3: "4h" };
const TEMPERATURES = ["fria", "neutra", "calida"];

const isDirectMode = (mode) => mode === "direct" || mode === "fanpy_direct" || mode === "fanpypro_direct";
const isFanpyDirectMode = (mode) => mode === "fanpy_direct" || mode === "fanpypro_direct";
const isFanpyRemoteMode = (mode) => mode === "fanpy_remote" || mode === "fanpypro_remote" || mode === "fanpypro_hybrid";
const setupOf = (mode) => (mode.startsWith("fanpypro") ? "fanpypro" : mode.startsWith("fanpy") ? "fanpy" : "custom");

class FanpyCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._form = null;
    this._note = null;
    this._data = {};
  }

  setConfig(config) {
    const next = JSON.parse(JSON.stringify(config || {}));
    // Home Assistant echoes back our own changes; rebuilding would reset the field being typed.
    const echo = JSON.stringify(next) === JSON.stringify(this._config);
    this._config = next;
    if (this._hass && !(echo && this._form)) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  _dispatch() {
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: JSON.parse(JSON.stringify(this._config)) },
      bubbles: true, composed: true,
    }));
  }

  _slugify(text) {
    if (!text) return "";
    return text.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }

  _mode() {
    return this._config.mode || "fanpypro_remote";
  }

  _detectFanpyConfigs(hass) {
    const configs = {};
    Object.keys(hass.states || {}).forEach(entityId => {
      let m = entityId.match(/^select\.(fanpy)_ventilador_(.+)_velocidad$/);
      let ep = "fanpy";
      if (!m) {
        m = entityId.match(/^select\.(fanpypro)_ventilador_(.+)_velocidad$/);
        ep = "fanpypro";
      }
      if (!m) return;
      let raw = m[2];
      const parts = raw.split('_');
      const last = parseInt(parts[parts.length - 1], 10);
      let slug, fanNum;
      if (!isNaN(last) && last >= 2 && last <= 5) {
        slug = parts.slice(0, -1).join('_');
        fanNum = last;
      } else {
        slug = raw;
        fanNum = 1;
      }
      if (!configs[slug]) configs[slug] = { numbers: [], byNum: {} };
      if (!configs[slug].numbers.includes(fanNum)) configs[slug].numbers.push(fanNum);
      const attrs = hass.states[entityId]?.attributes || {};
      const modeAttr = attrs[ep + "_mode"] || "remote";
      if (!configs[slug].byNum[fanNum]) {
        configs[slug].byNum[fanNum] = {
          entity_fan: attrs.entity_fan || "",
          entity_light: attrs.entity_light || "",
          fanpy_mode: modeAttr,
          fanpy_prefixes: [ep],
        };
      } else {
        const existing = configs[slug].byNum[fanNum];
        existing.fanpy_mode = modeAttr;
        if (!existing.fanpy_prefixes.includes(ep)) {
          existing.fanpy_prefixes.push(ep);
        }
        if (attrs.entity_fan) existing.entity_fan = attrs.entity_fan;
        if (attrs.entity_light) existing.entity_light = attrs.entity_light;
      }
    });
    return configs;
  }

  _numTimers() {
    const c = this._config;
    const pp = c.prefix || `ventilador_${this._slugify(c.name || "")}`;
    const mode = this._mode();
    const ep = (mode === "fanpy_remote" || mode === "fanpy_direct") ? "fanpy" : "fanpypro";
    const entityId = `select.${ep}_${pp}_num_timers`;
    const state = this._hass?.states?.[entityId]?.state;
    if (state !== undefined) return parseInt(state, 10) || 0;
    if (c.num_timers !== undefined) return parseInt(c.num_timers, 10) || 0;
    return 3;
  }

  // Everything the form needs that is derived from the config and the registry.
  _context() {
    const c = this._config;
    const hass = this._hass;
    const mode = this._mode();
    const setup = setupOf(mode);
    const prefix = c.prefix || "";
    const match = prefix.match(/^ventilador_(.+?)(?:_(\d+))?$/);
    const prefixSlug = match ? match[1] : null;
    const prefixFan = match && match[2] ? parseInt(match[2], 10) : 1;

    const areas = hass.areas ? Object.entries(hass.areas) : [];
    const currentArea = areas.find(([, a]) => this._slugify(a.name) === prefixSlug || a.name === c.name);
    const areaId = currentArea ? currentArea[0] : "";

    const fanpyConfigs = this._detectFanpyConfigs(hass);
    const matches = (fc) => fc && fc.fanpy_mode === (isFanpyRemoteMode(mode) ? "remote" : "direct")
      && fc.fanpy_prefixes.includes(setup === "fanpypro" ? "fanpypro" : "fanpy");
    const fanData = areaId ? fanpyConfigs[this._slugify(currentArea[1].name)] : null;
    const fanNumbers = fanData ? fanData.numbers.filter(n => matches(fanData.byNum[n])) : [1];
    const areaOptions = setup === "custom" ? areas : areas.filter(([, a]) => {
      const cfg = fanpyConfigs[this._slugify(a.name)];
      return cfg && Object.values(cfg.byNum).some(matches);
    });

    const detected = isFanpyDirectMode(mode) ? fanData?.byNum[prefixFan] : null;
    const entityFan = detected?.entity_fan || c.entity_fan || "";
    const entityLight = detected?.entity_light || c.entity_light || "";
    const canHaveLight = !isFanpyDirectMode(mode) || !!entityLight;

    return {
      mode, setup, prefix, prefixSlug, prefixFan, areaId, areaOptions, fanNumbers, fanpyConfigs,
      entityFan, entityLight, canHaveLight,
      canHaveResync: isFanpyRemoteMode(mode),
      numTimers: this._numTimers(),
    };
  }

  _formData(ctx) {
    const c = this._config;
    const hasLight = ctx.canHaveLight && c.has_light !== false;
    // Entity modes only show the light extras when explicitly enabled.
    const entityMode = isDirectMode(ctx.mode);
    const hasTemp = hasLight && (entityMode ? c.has_light_temperature === true : c.has_light_temperature !== false);
    const data = {
      setup: ctx.setup,
      mode: ctx.mode,
      area: ctx.areaId,
      fan_number: String(ctx.prefixFan),
      entity_fan: c.entity_fan || "",
      entity_light: c.entity_light || "",
      name: c.name || "",
      has_ring: c.has_ring !== false,
      has_animation: c.has_animation !== false,
      has_light: hasLight,
      temperatures: TEMPERATURES.filter((key) => hasTemp && (key === "neutra"
        ? c.has_light_temperature_neutra === true
        : c[`has_light_temperature_${key}`] !== false)),
      has_light_intensity: hasLight && (entityMode ? c.has_light_intensity === true : c.has_light_intensity !== false),
      has_timer: c.has_timer !== false,
      has_light_resync: hasLight && c.has_light_resync !== false,
      has_fan_resync: c.has_fan_resync !== false,
    };
    for (let i = 1; i <= ctx.numTimers; i++) {
      data[`timer${i}_entity`] = c[`timer${i}_entity`] || "";
      data[`timer${i}_label`] = c[`timer${i}_label`] || DEFAULT_TIMER_LABELS[i];
    }
    return data;
  }

  _schema(ctx, data) {
    const L = (k) => t(this._hass, k);
    const select = (name, options, extra) => ({
      name, selector: { select: { mode: "dropdown", options, ...extra } },
    });
    const bool = (name, disabled) => ({ name, disabled, selector: { boolean: {} } });
    const section = (title, icon, schema, expanded) => ({
      type: "expandable", name: "", flatten: true, title, icon, expanded, schema,
    });
    const modes = {
      fanpypro: ["fanpypro_hybrid", "fanpypro_remote", "fanpypro_direct"],
      fanpy: ["fanpy_remote", "fanpy_direct"],
      custom: ["helpers", "direct"],
    };

    const fan = [
      select("setup", [
        { value: "fanpypro", label: "Fanpy Pro" },
        { value: "fanpy", label: "Fanpy" },
        { value: "custom", label: L("custom") },
      ]),
      select("mode", modes[ctx.setup].map((value) => ({ value, label: L(`mode_${value}`) }))),
      select("area", ctx.areaOptions.map(([value, a]) => ({ value, label: a.name }))),
    ];
    if (ctx.setup !== "custom") {
      fan.push(select("fan_number", ctx.fanNumbers.map((n) => ({ value: String(n), label: String(n) }))));
    }
    if (ctx.mode === "direct") {
      fan.push(
        { name: "entity_fan", selector: { entity: { domain: "switch" } } },
        { name: "entity_light", selector: { entity: { domain: "light" } } },
      );
    }

    const light = [
      bool("has_light", !ctx.canHaveLight),
      {
        name: "temperatures",
        disabled: !data.has_light,
        selector: {
          select: {
            multiple: true,
            mode: "list",
            options: TEMPERATURES.map((value) => ({ value, label: L(value) })),
          },
        },
      },
      bool("has_light_intensity", !data.has_light),
    ];

    const timerEntities = Object.keys(this._hass.states || {})
      // Leave out the timers of other numbered fans in the same area.
      .filter((e) => e.startsWith("timer.") && (!ctx.prefix
        || (e.includes(ctx.prefix) && !new RegExp(`${ctx.prefix}_\\d+_`).test(e))))
      .sort();
    const timers = [bool("has_timer", ctx.numTimers === 0)];
    if (data.has_timer) {
      for (let i = 1; i <= ctx.numTimers; i++) {
        timers.push(
          {
            name: `timer${i}_entity`,
            selector: {
              entity: timerEntities.length ? { include_entities: timerEntities } : { domain: "timer" },
            },
          },
          { name: `timer${i}_label`, selector: { text: {} } },
        );
      }
    }

    const schema = [
      section(L("ventilator"), "mdi:fan", fan, true),
      section(L("sec_appearance"), "mdi:palette", [
        { name: "name", selector: { text: {} } },
        bool("has_animation"),
        bool("has_ring"),
      ]),
      section(L("luz"), "mdi:lightbulb", light),
      section(L("sec_timers"), "mdi:timer-outline", timers),
    ];
    if (ctx.canHaveResync) {
      schema.push(section(L("sec_sync"), "mdi:sync", [
        bool("has_light_resync", !data.has_light),
        bool("has_fan_resync"),
      ]));
    }
    return schema;
  }

  _label(name) {
    const L = (k) => t(this._hass, k);
    const timer = name.match(/^timer(\d)_(entity|label)$/);
    if (timer) return `${L(timer[2] === "label" ? "timer_label" : "timer")} ${timer[1]}`;
    return L(name);
  }

  _render() {
    if (!this._hass) return;
    if (!this._form) {
      const style = document.createElement("style");
      style.textContent = `
        .note { margin-top: 12px; font-size: 12px; line-height: 1.5; color: var(--secondary-text-color, #727272); }
      `;
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (item) => this._label(item.name);
      this._form.computeHelper = (item) => (item.name === "has_timer" ? t(this._hass, "timer_count_hint") : undefined);
      this._form.addEventListener("value-changed", (e) => this._valueChanged(e));
      this._note = document.createElement("div");
      this._note.className = "note";
      this.shadowRoot.append(style, this._form, this._note);
    }
    const ctx = this._context();
    this._data = this._formData(ctx);
    this._form.hass = this._hass;
    this._form.schema = this._schema(ctx, this._data);
    this._form.data = this._data;
    this._renderNote(ctx);
  }

  _renderNote(ctx) {
    const L = (k) => t(this._hass, k);
    const lines = [];
    if (ctx.mode !== "direct") lines.push(`${L("prefix")}: ${ctx.prefix || "—"}`);
    if (isFanpyDirectMode(ctx.mode)) {
      lines.push(
        L("auto_entities"),
        `${L("entity_fan")}: ${ctx.entityFan || "—"}`,
        `${L("entity_light")}: ${ctx.entityLight || "—"}`,
      );
    }
    lines.push(L("edit_code_hint"));
    this._note.replaceChildren(...lines.map((line) => {
      const div = document.createElement("div");
      div.textContent = line;
      return div;
    }));
  }

  _valueChanged(e) {
    e.stopPropagation();
    const value = { ...e.detail.value };
    const changed = Object.keys(value).filter((k) => JSON.stringify(value[k]) !== JSON.stringify(this._data[k]));
    if (!changed.length) return;
    this._data = value;

    let typing = false;
    for (const key of changed) {
      const v = value[key];
      if (key === "setup") {
        this._setMode({ fanpypro: "fanpypro_remote", fanpy: "fanpy_remote", custom: "helpers" }[v] || "fanpypro_remote");
      } else if (key === "mode") {
        this._setMode(v);
      } else if (key === "area") {
        this._setArea(v, 1);
      } else if (key === "fan_number") {
        this._setArea(value.area, parseInt(v, 10) || 1);
      } else if (key === "temperatures") {
        this._setTemperatures(v || []);
      } else if (key === "name" || /^timer\d_label$/.test(key)) {
        typing = true;
        const text = (v || "").trim();
        const fallback = DEFAULT_TIMER_LABELS[key.match(/\d/)?.[0]];
        if (text && text !== fallback) this._config[key] = v;
        else delete this._config[key];
      } else if (key === "entity_fan" || key === "entity_light" || /^timer\d_entity$/.test(key)) {
        if (v) this._config[key] = v;
        else delete this._config[key];
      } else {
        this._config[key] = v;
      }
    }

    this._dispatch();
    if (typing) {
      this._form.data = this._data;
      this._renderNote(this._context());
    } else {
      this._render();
    }
  }

  _setTemperatures(selected) {
    this._config.has_light_temperature = selected.length > 0;
    for (const key of TEMPERATURES) {
      this._config[`has_light_temperature_${key}`] = selected.includes(key);
    }
  }

  _setMode(mode) {
    const { prefixSlug, prefixFan, fanpyConfigs } = this._context();
    const c = this._config;
    c.mode = mode;
    if (isDirectMode(mode)) {
      this._setTemperatures([]);
      c.has_light_intensity = false;
      if (mode === "direct") {
        delete c.name;
        delete c.prefix;
      } else {
        const fc = prefixSlug ? fanpyConfigs[prefixSlug]?.byNum?.[prefixFan] : null;
        if (fc?.entity_fan) c.entity_fan = fc.entity_fan;
        if (fc?.entity_light) {
          c.entity_light = fc.entity_light;
          c.has_light = true;
        }
      }
      return;
    }

    delete c.entity_fan;
    delete c.entity_light;
    if (!isFanpyRemoteMode(mode)) {
      delete c.name;
      delete c.prefix;
    }
    if (c.has_light_temperature === false) {
      delete c.has_light_temperature;
      for (const key of TEMPERATURES) delete c[`has_light_temperature_${key}`];
    }
    if (c.has_light_intensity === false) delete c.has_light_intensity;
  }

  _setArea(areaId, fanNumber) {
    const area = areaId && this._hass.areas?.[areaId];
    if (!area) return;
    const { fanpyConfigs, setup, mode } = this._context();
    const c = this._config;
    const slug = this._slugify(area.name);

    c.name = area.name.toUpperCase();
    c.prefix = fanNumber > 1 ? `ventilador_${slug}_${fanNumber}` : `ventilador_${slug}`;
    if (setup === "custom") return;

    c.fan_number = fanNumber;
    const fc = fanpyConfigs[slug]?.byNum?.[fanNumber];
    const detected = fc?.fanpy_prefixes?.includes("fanpypro") ? "fanpypro" : "fanpy";
    const direct = isFanpyDirectMode(mode);
    // Keep the hybrid choice when only the room or fan changes.
    if (!(mode === "fanpypro_hybrid" && detected === "fanpypro")) {
      c.mode = `${detected}_${direct ? "direct" : "remote"}`;
    }
    if (!direct || !fc) return;

    if (fc.entity_fan) c.entity_fan = fc.entity_fan;
    else delete c.entity_fan;
    if (fc.entity_light) {
      c.entity_light = fc.entity_light;
      c.has_light = true;
    } else {
      delete c.entity_light;
      c.has_light = false;
    }
    this._setTemperatures([]);
    c.has_light_intensity = false;
  }
}

customElements.define("fanpy-card-editor", FanpyCardEditor);
