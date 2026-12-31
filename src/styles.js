/** Hoja de estilos de la tarjeta Fanpy Card. */
export const CARD_CSS = `
  :host {
    display: block;
    --fc-text: var(--primary-text-color, #1f2937);
    --fc-muted: var(--secondary-text-color, #6b7280);
    --fc-card: var(--ha-card-background, var(--card-background-color, #ffffff));
    --fc-fill: color-mix(in srgb, var(--fc-text) 5%, transparent);
    --fc-fill-strong: color-mix(in srgb, var(--fc-text) 9%, transparent);
    --fc-line: color-mix(in srgb, var(--fc-text) 10%, transparent);
    --fc-accent: #0ea5e9;
    --fc-primary: var(--fc-accent);
    --fc-cyan: #06b6d4;
    --fc-blue: #3b82f6;
    --fc-violet: #8b5cf6;
    --fc-green: #10b981;
    --fc-amber: #f59e0b;
    --fc-red: #ef4444;
    --fc-grey: #94a3b8;
    --fc-off: var(--fc-grey);
  }
  * { box-sizing: border-box; }
  ha-icon { display: inline-flex; pointer-events: none; }
  button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  button:disabled { cursor: default; }
  button:focus-visible { outline: 2px solid color-mix(in srgb, var(--fc-accent) 70%, transparent); outline-offset: 2px; }
  .entity-link { cursor: pointer; transition: background .2s, border-color .2s, box-shadow .2s, transform .08s; }
  .entity-link:hover:not(:disabled) { background: var(--fc-fill-strong); }
  .entity-link:active:not(:disabled) { transform: scale(.98); }
  .tone-cyan { --tone: var(--fc-cyan); }
  .tone-blue { --tone: var(--fc-blue); }
  .tone-green { --tone: var(--fc-green); }
  .tone-amber { --tone: var(--fc-amber); }
  .tone-red { --tone: var(--fc-red); }
  .tone-grey { --tone: var(--fc-grey); }

  .card {
    position: relative;
    overflow: hidden;
    padding: 18px;
    color: var(--fc-text);
    background: var(--fc-card);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--fc-line));
    border-radius: var(--ha-card-border-radius, 24px);
    box-shadow: var(--ha-card-box-shadow, none);
    container-type: inline-size;
    font-size: 14px;
    line-height: 1.3;
  }

  /* Header ---------------------------------------------------------------- */
  .head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
  .logo {
    position: relative;
    display: grid;
    place-items: center;
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 14px;
    color: #fff;
    background: linear-gradient(135deg, #06b6d4, #0ea5e9 55%, #4f46e5);
    box-shadow: 0 6px 16px color-mix(in srgb, var(--fc-cyan) 35%, transparent);
    --mdc-icon-size: 24px;
  }
  .logo.live::after {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: 18px;
    border: 2px solid color-mix(in srgb, var(--fc-cyan) 55%, transparent);
    animation: fc-pulse 2.4s ease-out infinite;
    pointer-events: none;
  }
  .logo ha-icon.spin { animation: fc-spin var(--fc-spin-duration, 1.5s) linear infinite; }
  .titles { display: flex; flex-direction: column; min-width: 0; }
  .title {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.2px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .subtitle {
    margin-top: 1px;
    font-size: 12px;
    color: var(--fc-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    padding: 6px 10px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    color: color-mix(in oklab, var(--tone) 74%, var(--fc-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
  }
  .status.entity-link:hover:not(:disabled) {
    background: color-mix(in srgb, var(--tone) 20%, transparent);
    border-color: color-mix(in srgb, var(--tone) 38%, transparent);
  }
  .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--tone); flex: none; }
  .status.on .status-dot { animation: fc-blink 1.6s ease-in-out infinite; }

  /* Power / light tiles ---------------------------------------------------- */
  .plug {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    min-width: 0;
    padding: 6px 6px 6px 8px;
    border: 1px solid transparent;
    border-radius: 16px;
    background: var(--fc-fill);
    transition: background .2s, border-color .2s;
  }
  .plug.on {
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    border-color: color-mix(in srgb, var(--tone) 30%, transparent);
  }
  .fan-plug { margin-top: 14px; }
  .plug-main {
    display: flex;
    align-items: center;
    gap: 11px;
    flex: 1;
    min-width: 0;
    padding: 4px;
    border: 0;
    border-radius: 11px;
    background: transparent;
    text-align: left;
  }
  .plug-icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 11px;
    background: var(--fc-fill-strong);
    color: var(--fc-muted);
    transition: background .2s, color .2s;
    --mdc-icon-size: 20px;
  }
  .plug.on .plug-icon {
    background: color-mix(in srgb, var(--tone) 18%, transparent);
    color: color-mix(in oklab, var(--tone) 76%, var(--fc-text));
  }
  .plug-text { display: flex; flex-direction: column; gap: 1px; flex: 1; min-width: 0; }
  .plug-name { font-size: 13.5px; font-weight: 600; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .plug-desc { font-size: 11px; line-height: 1.35; color: var(--fc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .power-btn {
    display: grid;
    place-items: center;
    flex: none;
    width: 42px;
    height: 42px;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: color-mix(in srgb, var(--fc-text) 8%, transparent);
    color: var(--fc-muted);
    transition: background .2s, color .2s, box-shadow .2s, filter .2s, transform .08s;
    --mdc-icon-size: 22px;
  }
  .power-btn:hover:not(:disabled):not(.active) {
    background: color-mix(in srgb, var(--fc-text) 14%, transparent);
    color: var(--fc-text);
  }
  .power-btn:active:not(:disabled) { transform: scale(.94); }
  .power-btn:disabled { opacity: .5; }
  .power-btn.active {
    color: #fff;
    background: linear-gradient(135deg, #06b6d4, #0ea5e9 55%, #3b82f6);
    box-shadow: 0 4px 12px color-mix(in srgb, var(--fc-blue) 38%, transparent);
  }
  .power-btn.active.light {
    color: #3b2500;
    background: linear-gradient(135deg, #fbbf24, #f59e0b);
    box-shadow: 0 4px 12px color-mix(in srgb, var(--fc-amber) 38%, transparent);
  }
  .power-btn.active:hover:not(:disabled) { filter: brightness(1.06); }

  /* Layout ----------------------------------------------------------------- */
  .layout { display: flex; flex-direction: column; gap: 16px; margin-top: 16px; }
  .main, .side { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
  .section { min-width: 0; }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 30px;
    margin: 0 0 9px;
  }
  .section-title {
    margin: 0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .09em;
    text-transform: uppercase;
    color: var(--fc-muted);
  }
  .section-actions { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
  .count-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    color: var(--fc-muted);
    background: var(--fc-fill);
    --mdc-icon-size: 13px;
  }
  .count-chip.tone-cyan,
  .count-chip.tone-blue {
    color: color-mix(in oklab, var(--tone) 74%, var(--fc-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
  }
  .section-btn {
    display: grid;
    place-items: center;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 9px;
    color: var(--fc-muted);
    background: var(--fc-fill);
    transition: background .2s, color .2s;
    --mdc-icon-size: 18px;
  }
  .section-btn ha-icon { transition: transform .2s; }
  details.section > summary {
    list-style: none;
    cursor: pointer;
    border-radius: 9px;
  }
  details.section > summary::-webkit-details-marker { display: none; }
  details.section > summary:hover .section-btn { background: var(--fc-fill-strong); color: var(--fc-text); }
  details.section > summary:focus-visible { outline: none; }
  details.section > summary:focus-visible .section-btn {
    outline: 2px solid color-mix(in srgb, var(--fc-accent) 70%, transparent);
    outline-offset: 2px;
  }
  details.section:not([open]) > summary { margin-bottom: 0; }
  details.section[open] .section-btn ha-icon { transform: rotate(180deg); }

  /* Speed ------------------------------------------------------------------ */
  .gauge-wrap {
    display: block;
    width: 188px;
    height: 188px;
    margin: 2px auto 10px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
    touch-action: none;
    -webkit-tap-highlight-color: transparent;
  }
  .gauge-wrap svg { display: block; width: 100%; height: 100%; }
  .gauge-wrap .arc-bg,
  .gauge-wrap .arc-active { fill: none; stroke-width: 11; stroke-linecap: round; }
  .gauge-wrap .arc-bg { stroke: var(--fc-fill-strong); }
  .gauge-wrap .arc-active {
    stroke: url(#fcGauge);
    filter: drop-shadow(0 2px 6px rgba(14, 165, 233, .35));
    transition: stroke .25s, opacity .25s;
  }
  .gauge-wrap .arc-dot {
    fill: var(--fc-card);
    stroke: var(--fc-accent);
    stroke-width: 3;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .3));
    transition: stroke .25s;
  }
  .gauge-wrap text { font-weight: 700; text-anchor: middle; }
  .gauge-wrap .speed-num { fill: var(--fc-text); font-size: 86px; letter-spacing: -3px; }
  .gauge-wrap .speed-label-ring { fill: var(--fc-muted); font-size: 24px; letter-spacing: .07em; text-transform: uppercase; }
  .gauge-wrap .speed-label-ring.solo { font-size: 32px; letter-spacing: .05em; }
  .gauge-wrap .speed-label-ring.solo-on { fill: var(--fc-accent); }
  .power-off .gauge-wrap:not(.preview) .arc-active { stroke: var(--fc-off); opacity: .35; filter: none; }
  .power-off .gauge-wrap:not(.preview) .arc-dot { stroke: var(--fc-off); }
  .power-off .gauge-wrap:not(.preview) .speed-num { fill: var(--fc-muted); }
  .power-off .gauge-wrap:not(.preview) .speed-label-ring { fill: var(--fc-muted); }
  @keyframes fc-spin { to { transform: rotate(360deg); } }

  .segmented {
    display: flex;
    gap: 2px;
    width: 100%;
    padding: 3px;
    border-radius: 999px;
    background: var(--fc-fill-strong);
  }
  .seg {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    flex: 1;
    min-width: 0;
    height: 32px;
    padding: 0 6px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--fc-muted);
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.1;
    white-space: nowrap;
    transition: background .2s, color .2s, box-shadow .2s, transform .08s;
    --mdc-icon-size: 16px;
  }
  .seg:hover:not(:disabled):not(.active) {
    color: var(--fc-text);
    background: color-mix(in srgb, var(--fc-text) 6%, transparent);
  }
  .seg:active:not(:disabled) { transform: scale(.97); }
  .seg.active {
    color: #fff;
    background: linear-gradient(135deg, #0ea5e9, #3b82f6);
    box-shadow: 0 2px 8px color-mix(in srgb, var(--fc-blue) 35%, transparent);
  }
  .power-off .seg.active {
    background: transparent;
    color: var(--fc-accent);
    box-shadow: inset 0 0 0 2px var(--fc-accent);
  }
  .segmented.actions .seg { color: var(--fc-text); }
  .segmented.actions .seg:hover:not(:disabled) { background: var(--fc-fill); }
  .segmented.actions .seg:active:not(:disabled) { background: var(--fc-fill-strong); }
  .segmented.actions .seg.temp-fria ha-icon { color: var(--fc-accent); }
  .segmented.actions .seg.temp-neutra ha-icon { color: color-mix(in oklab, var(--fc-grey) 76%, var(--fc-text)); }
  .segmented.actions .seg.temp-calida ha-icon { color: var(--fc-amber); }

  /* Light ------------------------------------------------------------------ */
  .light-body { display: flex; flex-direction: column; gap: 8px; }
  .stepper {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 8px 10px 8px 12px;
    border-radius: 16px;
    background: var(--fc-fill);
  }
  .stepper-btns { display: inline-flex; gap: 6px; margin-left: auto; }
  .step-btn {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 11px;
    background: var(--fc-fill-strong);
    color: var(--fc-text);
    transition: background .2s, color .2s, transform .08s;
    --mdc-icon-size: 20px;
  }
  .step-btn:hover:not(:disabled) {
    background: color-mix(in srgb, var(--fc-amber) 18%, transparent);
    color: color-mix(in oklab, var(--fc-amber) 70%, var(--fc-text));
  }
  .step-btn:active:not(:disabled) { transform: scale(.94); }
  .step-btn:disabled { opacity: .5; }

  /* Chips / timer ---------------------------------------------------------- */
  .chips { display: flex; gap: 6px; }
  .chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    flex: 1;
    min-width: 0;
    padding: 8px 10px;
    border: 0;
    border-radius: 999px;
    background: var(--fc-fill);
    color: var(--fc-muted);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
    transition: background .2s, color .2s, box-shadow .2s, transform .08s;
    --mdc-icon-size: 15px;
  }
  .chip span { overflow: hidden; text-overflow: ellipsis; }
  .chip:hover:not(:disabled):not(.active) { background: var(--fc-fill-strong); color: var(--fc-text); }
  .chip:active:not(:disabled) { transform: scale(.97); }
  .chip.active {
    color: #fff;
    background: linear-gradient(135deg, #0ea5e9, #3b82f6);
    box-shadow: 0 2px 8px color-mix(in srgb, var(--fc-blue) 35%, transparent);
  }
  .chip:disabled { opacity: .45; }
  .chip.action { color: var(--fc-text); }
  .chip.action ha-icon { color: var(--fc-accent); }

  /* Empty state ------------------------------------------------------------ */
  .empty { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 26px 10px; text-align: center; }
  .empty .logo { width: 48px; height: 48px; border-radius: 16px; }
  .empty-text { max-width: 330px; font-size: 13px; line-height: 1.5; color: var(--fc-muted); }

  /* Container queries ------------------------------------------------------ */
  .layout.solo .gauge-wrap { width: 200px; height: 200px; }
  .layout.solo .segmented { max-width: 400px; margin: 0 auto; }
  @container (min-width: 540px) {
    .layout:not(.solo) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 18px;
      align-items: start;
    }
    .layout:not(.solo) .gauge-wrap { width: 176px; height: 176px; }
  }
  @container (max-width: 330px) {
    .gauge-wrap { width: 164px; height: 164px; }
    .title { font-size: 16px; }
    .seg { height: 30px; font-size: 12px; }
    .power-btn { width: 40px; height: 40px; }
  }

  @keyframes fc-pulse {
    0% { transform: scale(.96); opacity: .8; }
    70%, 100% { transform: scale(1.18); opacity: 0; }
  }
  @keyframes fc-blink {
    50% { opacity: .35; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;
