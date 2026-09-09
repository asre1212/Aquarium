const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

process.env.TZ = "America/New_York";

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function createElement(id = "") {
  const element = {
    id,
    classList: { toggle() {} },
    dataset: {},
    files: [],
    hidden: false,
    innerHTML: "",
    textContent: "",
    value: "",
    addEventListener() {},
    click() {},
    querySelectorAll() { return []; },
    reset() { this.value = ""; },
    scrollIntoView() {},
    setAttribute() {},
    getBoundingClientRect() { return { width: 740, height: 110 }; },
    getContext() { return createCanvasContext(); }
  };
  return element;
}

function createCanvasContext() {
  return {
    arc() {},
    beginPath() {},
    clearRect() {},
    closePath() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    ellipse() {},
    fill() {},
    fillRect() {},
    fillText() {},
    lineTo() {},
    measureText(text) { return { width: String(text).length * 7 }; },
    moveTo() {},
    quadraticCurveTo() {},
    restore() {},
    save() {},
    scale() {},
    setLineDash() {},
    setTransform() {},
    stroke() {},
    translate() {}
  };
}

function loadApp(storage = {}) {
  const elements = new Map();
  const document = {
    createElement: () => createElement(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, createElement(id));
      return elements.get(id);
    },
    querySelectorAll() {
      return [];
    }
  };

  const context = {
    AudioContext: function AudioContext() {},
    Blob: function Blob() {},
    Date,
    Math,
    Number,
    Promise,
    String,
    URL: {
      createObjectURL() { return "blob:test"; },
      revokeObjectURL() {}
    },
    alert() {},
    clearTimeout() {},
    confirm() { return true; },
    console,
    devicePixelRatio: 1,
    document,
    location: { href: "https://example.test/", protocol: "https:", replace() {} },
    localStorage: {
      getItem(key) {
        return Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null;
      },
      setItem(key, value) {
        storage[key] = value;
      }
    },
    navigator: {},
    requestAnimationFrame() {},
    setInterval() {},
    setTimeout() { return 1; }
  };
  context.globalThis = context;
  context.window = context;

  vm.createContext(context);
  const appSource = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const dateSource = fs.readFileSync(path.join(__dirname, "..", "app-date.js"), "utf8");
  vm.runInContext(appSource, context, { filename: "app.js" });
  vm.runInContext(dateSource, context, { filename: "app-date.js" });
  return context;
}

test("date patch makes today return the local calendar date, not the UTC date", () => {
  const app = loadApp();
  assert.equal(app.today(new Date("2026-09-10T01:30:00Z")), "2026-09-09");
});

test("parseMineralGrams keeps Sky and Sky+ separate and ignores volume", () => {
  const app = loadApp();
  assert.deepEqual(plain(app.parseMineralGrams("2.5 gal water change: sky 4g and sky+ 2g")), {
    sky: 4,
    skyPlus: 2,
    total: 6
  });
  assert.deepEqual(plain(app.parseMineralGrams("sky 2.5 gal")), {
    sky: 0,
    skyPlus: 0,
    total: 0
  });
});

test("changeFraction parses water-change volumes and percentages", () => {
  const app = loadApp();
  assert.equal(app.changeFraction("18% change"), 0.18);
  assert.ok(Math.abs(app.changeFraction("2 gal change") - 0.15) < 0.001);
  assert.equal(app.changeFraction("200% change"), null);
});

test("mineralSuggestions calculates doses from calibrated potency", () => {
  const app = loadApp();
  const suggestions = app.mineralSuggestions({}, 6, 5, {
    potency: 2,
    skyShare: 0.75
  });

  assert.equal(suggestions.length, 3);
  assert.ok(Math.abs(suggestions[0].total - 11.6667) < 0.001);
  assert.ok(Math.abs(suggestions[0].sky - 8.75) < 0.001);
  assert.ok(Math.abs(suggestions[0].skyPlus - 2.9167) < 0.001);
});

test("sanitizeImport keeps known readings and normalizes unknown event types", () => {
  const app = loadApp();
  const clean = app.sanitizeImport({
    parameters: [{ id: "gh", name: "GH", low: "4", high: "8", unit: "dGH" }],
    readings: [
      { id: "r1", date: "2026-09-09", values: { gh: "6", nitrate: "10" } }
    ],
    events: [{ id: "e1", date: "2026-09-09", type: "surprise", title: "Lily pipes cleaned" }],
    notes: "Stable"
  });

  assert.equal(clean.parameters.length, 1);
  assert.deepEqual(plain(clean.readings[0].values), { gh: 6 });
  assert.equal(clean.events[0].type, "other");
  assert.equal(clean.notes, "Stable");
  assert.equal(app.sanitizeImport({ notes: "only notes" }), null);
});
