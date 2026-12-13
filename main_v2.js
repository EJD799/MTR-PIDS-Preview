bulmaSelectmenu.attachMenu(pidsSizeMenu);

const pidsCtx = pidsCanvas.getContext('2d');
pidsCtx.imageSmoothingEnabled = false;

function downloadCanvas(canvas) {
    const ctx = canvas.getContext("2d");
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const link = document.createElement("a");
    link.download = "canvas.png";
    link.href = canvas.toDataURL("image/png");
    link.click();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.putImageData(imageData, 0, 0);

    window.setTimeout(function () {
        pidsCanvas.setAttribute("width", pidsSizes[pidsSizeMenu.value].canvas.w);
    }, 100);
}

function include(url) {
    const script = document.createElement('script');
    script.src = url;
    script.type = 'text/javascript';
    document.head.appendChild(script);
}

function normalizeId(id) {
    if (!id) return "";
    return String(id).replace(/^(jsblock:|mtr:|minecraft:)/, "");
}

const Resources = {
    id: function (name) {
        return normalizeId(name);
    },
    getAddonVersion: function (addon) {
        if (addon === "jcm") return "2.2.0";
        if (addon === "mtr") return "4.0.0";
        return null;
    },
    readString: async function (id) {
        const clean = normalizeId(id);
        if (textResources[clean] !== undefined) return textResources[clean];
        const res = await fetch(clean);
        return await res.text();
    }
};

print = function (...args) {
    console.log(...args);
};

Array.prototype.toArray = function () {
    return this;
};

Array.prototype.get = function (index) {
    return this[index];
};

Array.prototype.size = function () {
    return this.length;
};

function importPackage(pack) {}
const java = { awt: null };

// --- JCM Timing & Utility APIs ---
const _startTimeMs = performance.now();
let _lastFrameTimeMs = _startTimeMs;
let _deltaSec = 0.033;

const Timing = {
    elapsed: function () {
        return (performance.now() - _startTimeMs) / 1000.0;
    },
    delta: function () {
        return _deltaSec;
    },
    currentTimeMillis: function () {
        return Date.now();
    }
};

const MTRUtil = {
    getCycleString: function (str, index) {
        if (!str) return "";
        const parts = String(str).split("|");
        return parts[Math.abs(Math.floor(index)) % parts.length];
    },
    hasNonCJK: function (str) {
        return /[^\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF\s|]/.test(String(str || ""));
    },
    getCJKParts: function (str) {
        return String(str || "")
            .split("|")
            .filter(p => /[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF]/.test(p))
            .join("|");
    },
    getNonCJKParts: function (str) {
        return String(str || "")
            .split("|")
            .filter(p => !/[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF]/.test(p))
            .join("|");
    }
};

class StateTracker {
    constructor() {
        this._state = null;
        this._prevState = null;
        this._changed = false;
    }
    setState(val) {
        this._changed = val !== this._state;
        if (this._changed) {
            this._prevState = this._state;
            this._state = val;
        }
    }
    stateNow() { return this._state; }
    statePrev() { return this._prevState; }
    stateChanged() { return this._changed; }
}

class RateLimit {
    constructor(intervalSec) {
        this.interval = intervalSec;
        this.lastTrigger = -Infinity;
    }
    shouldUpdate() {
        const now = Timing.elapsed();
        if (now - this.lastTrigger >= this.interval) {
            this.lastTrigger = now;
            return true;
        }
        return false;
    }
    resetCoolDown() {
        this.lastTrigger = -Infinity;
    }
}

const MinecraftClient = {
    worldDayTime: function () {
        return 6000;
    },
    worldIsRaining: function () {
        return false;
    },
    worldIsThundering: function () {
        return false;
    }
};

// --- PIDS Dimensions ---
let pidsSizes = {
    "rv_pids": {
        actual: { w: 136, h: 76, rows: 4 },
        css: { w: 512, h: 286 },
        canvas: { w: 1024, h: 572 }
    },
    "lcd_pids": {
        actual: { w: 133, h: 72, rows: 4 },
        css: { w: 512, h: 277 },
        canvas: { w: 1024, h: 554 }
    },
    "pids_1a": {
        actual: { w: 186, h: 60, rows: 2 },
        css: { w: 512, h: 165 },
        canvas: { w: 1024, h: 330 }
    },
    "vertical_pids": {
        actual: { w: 82, h: 164, rows: 16 },
        css: { w: 225, h: 451 },
        canvas: { w: 451, h: 902 }
    }
};

function getRenderScale() {
    const sizeSpec = pidsSizes[pidsSizeMenu.value];
    return {
        x: sizeSpec.canvas.w / sizeSpec.actual.w,
        y: sizeSpec.canvas.h / sizeSpec.actual.h
    };
}

pidsSizeMenu.addEventListener("change", function () {
    pidsCanvas.style.width = `${pidsSizes[pidsSizeMenu.value].css.w}px`;
    pidsCanvas.style.height = `${pidsSizes[pidsSizeMenu.value].css.h}px`;
    pidsCanvas.setAttribute("width", pidsSizes[pidsSizeMenu.value].canvas.w);
    pidsCanvas.setAttribute("height", pidsSizes[pidsSizeMenu.value].canvas.h);
    pidsCtx.imageSmoothingEnabled = false;
    resetPIDSData();
    pidsObj.width = pidsData.width;
    pidsObj.height = pidsData.height;
    pidsObj.rows = pidsData.rows;
    pidsObj.type = pidsData.type;
});

// --- PIDS Mock Data & API Wrapper ---
let pidsData;
function resetPIDSData() {
    const rowCount = pidsSizes[pidsSizeMenu.value].actual.rows;
    const customMessages = Array(rowCount).fill("");
    const hiddenArrivals = Array(rowCount).fill(false);

    pidsData = {
        type: pidsSizeMenu.value,
        width: pidsSizes[pidsSizeMenu.value].actual.w,
        height: pidsSizes[pidsSizeMenu.value].actual.h,
        rows: rowCount,
        customMessages,
        hiddenArrivals,
        platformNumberHidden: false,
        position: [0, 0, 0],
        keyBlock: false,
        station: {
            id: "station_3",
            name: "Station 3|三號車站",
            color: 0x3366CC,
            zone: 1
        },
        arrivals: [
            {
                destination: "Station 1|一號車站",
                arrivalTime: Date.now(),
                departureTime: Date.now() + 15000,
                deviation: 0,
                departureIndex: 0,
                realtime: true,
                terminating: false,
                route: {
                    id: "route_1",
                    name: "Route 1|一號線",
                    number: "123",
                    color: 0xFF0000,
                    circularState: "NONE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: ["sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"]
            },
            {
                destination: "Station 2|二號車站",
                arrivalTime: Date.now() + 30000,
                departureTime: Date.now() + 45000,
                deviation: 5000,
                departureIndex: 1,
                realtime: true,
                terminating: false,
                route: {
                    id: "route_2",
                    name: "Route 2|二號線",
                    number: "124",
                    color: 0x00FF00,
                    circularState: "CLOCKWISE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: [
                    "sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_trailer",
                    "sp1900_trailer", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"
                ]
            },
            {
                destination: "Station 3|三號車站",
                arrivalTime: Date.now() + 60000,
                departureTime: Date.now() + 75000,
                deviation: 0,
                departureIndex: 2,
                realtime: true,
                terminating: true,
                route: {
                    id: "route_3",
                    name: "Route 3|三號線",
                    number: "125",
                    color: 0x0000FF,
                    circularState: "ANTICLOCKWISE"
                },
                platform: {
                    id: "2",
                    name: "2",
                    dwellTime: 15000
                },
                cars: ["sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"]
            },
            {
                destination: "Station 4|四號車站",
                arrivalTime: Date.now() + 90000,
                departureTime: Date.now() + 105000,
                deviation: 0,
                departureIndex: 3,
                realtime: true,
                terminating: false,
                route: {
                    id: "route_4",
                    name: "Route 4|四號線",
                    number: "126",
                    color: 0xFF00FF,
                    circularState: "NONE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: [
                    "sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_trailer",
                    "sp1900_trailer", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"
                ]
            },
            {
                destination: "Station 5|五號車站",
                arrivalTime: Date.now() + 120000,
                departureTime: Date.now() + 135000,
                deviation: 0,
                departureIndex: 4,
                realtime: false,
                terminating: false,
                route: {
                    id: "route_5",
                    name: "Route 5|五號線",
                    number: "127",
                    color: 0x00FFFF,
                    circularState: "NONE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: ["sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"]
            },
            {
                destination: "Station 1|一號車站",
                arrivalTime: Date.now() + 150000,
                departureTime: Date.now() + 165000,
                deviation: 0,
                departureIndex: 5,
                realtime: true,
                terminating: false,
                route: {
                    id: "route_1",
                    name: "Route 1|一號線",
                    number: "123",
                    color: 0xFF0000,
                    circularState: "NONE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: ["sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"]
            },
            {
                destination: "Station 2|二號車站",
                arrivalTime: Date.now() + 180000,
                departureTime: Date.now() + 195000,
                deviation: 0,
                departureIndex: 6,
                realtime: true,
                terminating: false,
                route: {
                    id: "route_2",
                    name: "Route 2|二號線",
                    number: "124",
                    color: 0x00FF00,
                    circularState: "CLOCKWISE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: [
                    "sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_trailer",
                    "sp1900_trailer", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"
                ]
            },
            {
                destination: "Station 3|三號車站",
                arrivalTime: Date.now() + 210000,
                departureTime: Date.now() + 225000,
                deviation: 0,
                departureIndex: 7,
                realtime: true,
                terminating: false,
                route: {
                    id: "route_3",
                    name: "Route 3|三號線",
                    number: "125",
                    color: 0x0000FF,
                    circularState: "ANTICLOCKWISE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: ["sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"]
            },
            {
                destination: "Station 4|四號車站",
                arrivalTime: Date.now() + 240000,
                departureTime: Date.now() + 255000,
                deviation: 0,
                departureIndex: 8,
                realtime: true,
                terminating: false,
                route: {
                    id: "route_4",
                    name: "Route 4|四號線",
                    number: "126",
                    color: 0xFF00FF,
                    circularState: "NONE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: [
                    "sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_trailer",
                    "sp1900_trailer", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"
                ]
            },
            {
                destination: "Station 5|五號車站",
                arrivalTime: Date.now() + 270000,
                departureTime: Date.now() + 285000,
                deviation: 0,
                departureIndex: 9,
                realtime: false,
                terminating: false,
                route: {
                    id: "route_5",
                    name: "Route 5|五號線",
                    number: "127",
                    color: 0x00FFFF,
                    circularState: "NONE"
                },
                platform: {
                    id: "1",
                    name: "1",
                    dwellTime: 15000
                },
                cars: ["sp1900_cab_1", "sp1900_trailer", "sp1900_trailer", "sp1900_cab_2"]
            }
        ]
    };
}
resetPIDSData();

function wrapPlatform(plat) {
    return {
        getName: () => plat.name,
        getId: () => plat.id,
        getDwellTime: () => plat.dwellTime
    };
}

function wrapRoute(route) {
    return {
        getName: () => route.name,
        getId: () => route.id,
        getNumber: () => route.number,
        getColor: () => route.color,
        getCircularState: () => route.circularState,
        getPlatforms: () => {
            const platforms = [];
            for (let i = 0; i < 6; i++) {
                platforms.push({
                    getPlatformId: () => String(i + 1),
                    getStationId: () => `station_${i + 1}`,
                    getStationName: () => `Stop ${i + 1}|第${i + 1}站`,
                    getDestination: () => `Destination ${i + 1}|終點站${i + 1}`,
                    stationName: `Stop ${i + 1}|第${i + 1}站`,
                    destination: `Destination ${i + 1}|終點站${i + 1}`,
                    stationId: `station_${i + 1}`,
                    platformId: String(i + 1)
                });
            }
            return platforms;
        }
    };
}

const pidsObj = {
    arrivals: function () {
        return {
            size: function () {
                return pidsData.arrivals.length;
            },
            count: function () {
                return pidsData.arrivals.length;
            },
            get: function (index) {
                if (index < 0 || index >= pidsData.arrivals.length) return null;
                const entry = pidsData.arrivals[index];
                return {
                    destination: () => entry.destination,
                    arrivalTime: () => entry.arrivalTime,
                    departureTime: () => entry.departureTime,
                    deviation: () => entry.deviation ?? 0,
                    realtime: () => entry.realtime,
                    departureIndex: () => entry.departureIndex ?? index,
                    terminating: () => entry.terminating,
                    route: () => wrapRoute(entry.route),
                    routeId: () => entry.route.id,
                    routeName: () => entry.route.name,
                    routeNumber: () => entry.route.number,
                    routeColor: () => entry.route.color,
                    circularState: () => entry.route.circularState,
                    platform: () => wrapPlatform(entry.platform),
                    platformId: () => entry.platform.id,
                    platformName: () => entry.platform.name,
                    carCount: () => entry.cars.length,
                    cars: () => entry.cars.map(vehicleId => ({
                        getVehicleId: () => vehicleId,
                        getOccupancy: () => 0.5
                    }))
                };
            },
            mixedCarLength: function () {
                if (pidsData.arrivals.length <= 1) return false;
                const firstLen = pidsData.arrivals[0].cars.length;
                return pidsData.arrivals.some(a => a.cars.length !== firstLen);
            },
            platforms: function () {
                const seen = new Set();
                const result = [];
                for (const a of pidsData.arrivals) {
                    if (!seen.has(a.platform.id)) {
                        seen.add(a.platform.id);
                        result.push(wrapPlatform(a.platform));
                    }
                }
                return result;
            }
        };
    },
    station: function () {
        if (!pidsData.station) return null;
        return {
            getName: () => pidsData.station.name,
            getId: () => pidsData.station.id,
            getColor: () => pidsData.station.color,
            getZone: () => pidsData.station.zone
        };
    },
    isKeyBlock: function () {
        return pidsData.keyBlock;
    },
    blockPos: function () {
        return {
            x: pidsData.position[0],
            y: pidsData.position[1],
            z: pidsData.position[2],
            getX: () => pidsData.position[0],
            getY: () => pidsData.position[1],
            getZ: () => pidsData.position[2]
        };
    },
    isPlatformNumberHidden: function () {
        return pidsData.platformNumberHidden;
    },
    isRowHidden: function (row) {
        return Boolean(pidsData.hiddenArrivals[row]);
    },
    getCustomMessage: function (row) {
        return pidsData.customMessages[row] ?? "";
    },
    width: pidsData.width,
    height: pidsData.height,
    rows: pidsData.rows,
    type: pidsSizeMenu.value
};

// --- Script Lifecycle & Context ---
let scriptState = {};
let scriptInitialized = false;
let debugInfoMap = {};

const scriptContext = {
    setDebugInfo: function (key, value) {
        if (arguments.length === 1) {
            debugInfoMap[""] = key;
        } else {
            debugInfoMap[String(key)] = value;
        }
    }
};

function reloadScriptLifecycle() {
    if (scriptInitialized && typeof dispose === "function") {
        try {
            dispose(scriptContext, scriptState, pidsObj);
        } catch (e) {
            console.error("Error in dispose():", e);
        }
    }
    scriptState = {};
    debugInfoMap = {};
    scriptInitialized = false;
}

let renderingActive = false;

function renderFrame() {
    const now = performance.now();
    _deltaSec = (now - _lastFrameTimeMs) / 1000.0;
    _lastFrameTimeMs = now;

    if (renderingActive) {
        pidsCtx.clearRect(0, 0, pidsCanvas.width, pidsCanvas.height);

        try {
            if (!scriptInitialized) {
                scriptInitialized = true;
                if (typeof create === "function") {
                    create(scriptContext, scriptState, pidsObj);
                }
            }
            if (typeof render === "function") {
                render(scriptContext, scriptState, pidsObj);
            }
        } catch (e) {
            console.error(e);
        }
    }
    setTimeout(renderFrame, 33);
}
renderFrame();

// --- Font Registry (TTF + Minecraft JSON Bitmap Fonts) ---
let fonts = {
    "mtr:mtr": { type: "css", family: "sans-serif" },
    "minecraft:default": { type: "css", family: "monospace" }
};
let textureResources = {};
let textResources = {};

/**
 * Registers a TTF/OTF/WOFF font from an ArrayBuffer into CSS FontFace & font registry.
 */
let ttfFontFamilies = {}; // Maps normalized file/font id -> CSS font-family name

async function loadTTFFont(fontId, arrayBuffer) {
    const cleanId = normalizeId(fontId);
    const noExtId = cleanId.replace(/\.[^.]+$/, "");
    const cssFamily = "JCMFont_" + cleanId.replace(/[^a-zA-Z0-9_-]/g, "_");

    const fontFace = new FontFace(cssFamily, arrayBuffer);
    const loadedFace = await fontFace.load();
    document.fonts.add(loadedFace);

    const familyString = `"${cssFamily}"`;
    ttfFontFamilies[cleanId] = familyString;
    ttfFontFamilies[noExtId] = familyString;

    // Also register directly so .font("jsblock:nyc_subway_telecite.ttf") works standalone
    fonts[cleanId] = { type: "css", family: familyString };
    if (!fonts[noExtId]) {
        fonts[noExtId] = { type: "css", family: familyString };
    }
}

async function initDefaultFonts() {
    try {
        const buffer = await getArrayBufferFromURL("noto-sans-semibold.ttf");
        await loadTTFFont("mtr:mtr", buffer);
        // Ensure both namespaced and normalized keys point to it
        fonts["mtr:mtr"] = fonts["mtr"];
        console.log("Default font loaded: noto-sans-semibold.ttf");
    } catch (err) {
        console.warn("Failed to load default font noto-sans-semibold.ttf, falling back to sans-serif:", err);
    }
}

initDefaultFonts();

/**
 * Registers a Minecraft Font JSON (supporting "bitmap" providers) using already-loaded
 * or newly supplied textures in textureResources.
 * Example JSON:
 * {
 *   "providers": [
 *     { "type": "bitmap", "file": "namespace:font/custom.png", "height": 8, "ascent": 7, "chars": ["ABCD", "EFGH"] }
 *   ]
 * }
 */
function loadMinecraftFontJSON(fontId, jsonStringOrObj) {
    const cleanId = normalizeId(fontId);
    const data = typeof jsonStringOrObj === "string"
        ? JSON.parse(jsonStringOrObj)
        : jsonStringOrObj;

    const glyphMap = new Map();
    const ttfChain = [];
    const providers = Array.isArray(data.providers) ? data.providers : [];
    let defaultHeight = 8;

    for (const provider of providers) {
        // Handle TTF providers in order (first = primary, subsequent = fallbacks)
        if (provider.type === "ttf" && provider.file) {
            const fileKey = normalizeId(provider.file);
            const noExtKey = fileKey.replace(/\.[^.]+$/, "");
            const cssFam = ttfFontFamilies[fileKey] || ttfFontFamilies[noExtKey];
            if (cssFam) {
                ttfChain.push(cssFam);
            } else {
                console.warn(`TTF font "${provider.file}" referenced by "${fontId}" is not loaded yet.`);
            }
            continue;
        }

        // Handle Bitmap providers
        if (provider.type === "bitmap" && Array.isArray(provider.chars)) {
            const texKey = normalizeId(provider.file);
            const rows = provider.chars.length;
            if (rows === 0) continue;

            const providerHeight = provider.height || 8;
            const providerAscent = provider.ascent ?? 7;
            defaultHeight = providerHeight;

            for (let r = 0; r < rows; r++) {
                const rowChars = Array.from(provider.chars[r]);
                const cols = rowChars.length;
                if (cols === 0) continue;

                for (let c = 0; c < cols; c++) {
                    const ch = rowChars[c];
                    if (ch === "\u0000" || glyphMap.has(ch)) continue;
                    glyphMap.set(ch, {
                        texKey,
                        row: r,
                        col: c,
                        rows,
                        cols,
                        height: providerHeight,
                        ascent: providerAscent
                    });
                }
            }
        }
    }

    const fallbackCss = ttfChain.length > 0 ? ttfChain.join(", ") : "monospace";

    if (glyphMap.size > 0) {
        fonts[cleanId] = {
            type: "mc_bitmap",
            glyphs: glyphMap,
            defaultHeight,
            fallbackFamily: fallbackCss
        };
    } else {
        fonts[cleanId] = {
            type: "css",
            family: fallbackCss
        };
    }
}

function resolveColor(color, fallback = "#ffffff") {
    if (color === null || color === undefined) return fallback;
    if (typeof color === "number") {
        return "#" + (color & 0xFFFFFF).toString(16).padStart(6, "0");
    }
    return String(color);
}

// --- Text API (Full JCM PIDS Spec) ---
class TextObj {
    constructor(comment = "") {
        this.comment = comment;
        this.textContent = "";
        this.textColor = "#ffffff";
        this.textPos = [0, 0];
        this.boxSize = null; // [w, h]
        this.scaleFactor = [1, 1];
        this.overflowMode = "none"; // "none" | "scaleXY" | "stretchXY" | "wrapText" | "marquee"
        this.marqueeDurationTicks = 100;
        this.marqueeOverride = null; // 0.0 - 1.0 or null
        this.isBold = false;
        this.isItalic = false;
        this.isShadowed = false;
        this.textAlign = "left";
        this.fontKey = "mtr:mtr";
    }

    text(content) {
        this.textContent = content !== null && content !== undefined ? String(content) : "";
        return this;
    }

    color(color) {
        this.textColor = resolveColor(color, "#ffffff");
        return this;
    }

    pos(x, y) {
        this.textPos = [x, y];
        return this;
    }

    size(w, h) {
        this.boxSize = [w, h];
        return this;
    }

    scale(value) {
        this.scaleFactor = [value, value];
        return this;
    }

    scaleXY(sx, sy) {
        this.scaleFactor = [sx, sy];
        this.overflowMode = "scaleXY";
        return this;
    }

    stretchXY() {
        this.overflowMode = "stretchXY";
        return this;
    }

    wrapText() {
        this.overflowMode = "wrapText";
        return this;
    }

    marquee(durationTicks) {
        this.overflowMode = "marquee";
        if (typeof durationTicks === "number" && durationTicks > 0) {
            this.marqueeDurationTicks = durationTicks;
        }
        return this;
    }

    withMarqueeProgress(progress) {
        this.marqueeOverride = Math.max(0, Math.min(1, Number(progress)));
        return this;
    }

    leftAlign() {
        this.textAlign = "left";
        return this;
    }

    centerAlign() {
        this.textAlign = "center";
        return this;
    }

    rightAlign() {
        this.textAlign = "right";
        return this;
    }

    bold() {
        this.isBold = true;
        return this;
    }

    italic() {
        this.isItalic = true;
        return this;
    }

    shadowed() {
        this.isShadowed = true;
        return this;
    }

    font(fontId) {
        this.fontKey = normalizeId(fontId);
        return this;
    }

    fontMC() {
        this.fontKey = "minecraft:default";
        return this;
    }

    // No-op stubs for world-space methods omitted by request
    naturalLight() { return this; }
    renderType() { return this; }
    matrices() { return this; }
    zOrder() { return this; }

    _getFontEntry() {
        return fonts[this.fontKey] || fonts[normalizeId(this.fontKey)] || fonts["mtr:mtr"];
    }

    _buildCssFont(pxSize) {
        const fontEntry = this._getFontEntry();
        const family = fontEntry.type === "css" ? fontEntry.family : fontEntry.fallbackFamily;
        let prefix = "";
        if (this.isBold) prefix += "bold ";
        if (this.isItalic) prefix += "italic ";
        return `${prefix}${pxSize}px ${family}, sans-serif`;
    }

    /**
     * Measures unscaled width in PIDS screen units (logical pixels).
     */
    measureWidth() {
        if (!this.textContent) return 0;
        const fontEntry = this._getFontEntry();

        if (fontEntry.type === "mc_bitmap") {
            let total = 0;
            for (const ch of Array.from(this.textContent)) {
                if (ch === " ") {
                    total += 4;
                    continue;
                }
                const g = fontEntry.glyphs.get(ch);
                if (g) {
                    const img = textureResources[g.texKey];
                    if (img) {
                        const cellW = img.width / g.cols;
                        const cellH = img.height / g.rows;
                        const advance = this._scanBitmapGlyphWidth(img, g.col * cellW, g.row * cellH, cellW, cellH);
                        total += (advance / cellH) * g.height + 1;
                    } else {
                        total += g.height * 0.75;
                    }
                } else {
                    total += 6;
                }
            }
            return total * this.scaleFactor[0];
        }

        pidsCtx.save();
        pidsCtx.font = this._buildCssFont(8);
        const w = pidsCtx.measureText(this.textContent).width;
        pidsCtx.restore();
        return w * this.scaleFactor[0];
    }

    /**
     * Measures unscaled height in PIDS screen units (logical pixels).
     */
    measureHeight() {
        const fontEntry = this._getFontEntry();
        const baseH = fontEntry.type === "mc_bitmap" ? fontEntry.defaultHeight : 8;
        if (this.overflowMode === "wrapText" && this.boxSize) {
            const lines = this._wrapLines(this.textContent, this.boxSize[0]);
            return lines.length * baseH * this.scaleFactor[1];
        }
        return baseH * this.scaleFactor[1];
    }

    _scanBitmapGlyphWidth(img, sx, sy, sw, sh) {
        if (!img._glyphWidthCache) img._glyphWidthCache = {};
        const cacheKey = `${sx},${sy},${sw},${sh}`;
        if (img._glyphWidthCache[cacheKey] !== undefined) {
            return img._glyphWidthCache[cacheKey];
        }

        const off = document.createElement("canvas");
        off.width = Math.ceil(sw);
        off.height = Math.ceil(sh);
        const octx = off.getContext("2d");
        octx.drawImage(img, sx, sy, sw, sh, 0, 0, off.width, off.height);
        const pixels = octx.getImageData(0, 0, off.width, off.height).data;

        let maxX = 0;
        for (let y = 0; y < off.height; y++) {
            for (let x = 0; x < off.width; x++) {
                const alpha = pixels[(y * off.width + x) * 4 + 3];
                if (alpha > 10 && x + 1 > maxX) {
                    maxX = x + 1;
                }
            }
        }
        const width = maxX > 0 ? maxX : Math.floor(sw * 0.5);
        img._glyphWidthCache[cacheKey] = width;
        return width;
    }

    _wrapLines(text, maxWidthLogical) {
        const words = text.split(/(\s+)/);
        const lines = [];
        let current = "";

        for (const token of words) {
            const candidate = current + token;
            const prevText = this.textContent;
            this.textContent = candidate;
            const w = this.measureWidth();
            this.textContent = prevText;

            if (w > maxWidthLogical && current.trim().length > 0) {
                lines.push(current.trimEnd());
                current = token.trimStart();
            } else {
                current = candidate;
            }
        }
        if (current.length > 0 || lines.length === 0) {
            lines.push(current);
        }
        return lines;
    }

    _drawBitmapString(str, xCanvas, yCanvas, scaleX, scaleY, colorHex) {
        const fontEntry = this._getFontEntry();
        let cursorX = xCanvas;

        for (const ch of Array.from(str)) {
            if (ch === " ") {
                cursorX += 4 * scaleX;
                continue;
            }
            const g = fontEntry.glyphs.get(ch);
            const img = g ? textureResources[g.texKey] : null;

            if (g && img) {
                const cellW = img.width / g.cols;
                const cellH = img.height / g.rows;
                const sx = g.col * cellW;
                const sy = g.row * cellH;
                const glyphPxW = this._scanBitmapGlyphWidth(img, sx, sy, cellW, cellH);

                const drawW = (glyphPxW / cellH) * g.height * scaleX;
                const drawH = g.height * scaleY;

                // Tint glyph via offscreen canvas
                const off = document.createElement("canvas");
                off.width = Math.max(1, Math.ceil(drawW));
                off.height = Math.max(1, Math.ceil(drawH));
                const octx = off.getContext("2d");
                octx.imageSmoothingEnabled = false;
                octx.drawImage(img, sx, sy, glyphPxW, cellH, 0, 0, off.width, off.height);

                if (colorHex && colorHex.toLowerCase() !== "#ffffff") {
                    octx.globalCompositeOperation = "source-atop";
                    octx.fillStyle = colorHex;
                    octx.fillRect(0, 0, off.width, off.height);
                }

                pidsCtx.drawImage(off, cursorX, yCanvas);
                cursorX += drawW + (1 * scaleX);
            } else {
                // Fallback for unmapped characters
                pidsCtx.font = this._buildCssFont(8 * scaleY);
                pidsCtx.textBaseline = "top";
                pidsCtx.textAlign = "left";
                pidsCtx.fillStyle = colorHex;
                pidsCtx.fillText(ch, cursorX, yCanvas);
                cursorX += pidsCtx.measureText(ch).width;
            }
        }
    }

    draw(ctx) {
        if (!this.textContent) return;

        const scale = getRenderScale();
        const fontEntry = this._getFontEntry();
        const rawWidth = this.measureWidth();
        const rawHeight = this.measureHeight();

        let sx = this.scaleFactor[0];
        let sy = this.scaleFactor[1];
        let lines = [this.textContent];
        let marqueeOffsetX = 0;

        // Handle bounding box & overflow modes
        if (this.boxSize) {
            const [boxW, boxH] = this.boxSize;

            if (this.overflowMode === "stretchXY" && rawWidth > 0 && rawHeight > 0) {
                if (rawWidth > boxW) sx *= boxW / rawWidth;
                if (rawHeight > boxH) sy *= boxH / rawHeight;
            } else if (this.overflowMode === "scaleXY" && rawWidth > boxW) {
                const ratio = boxW / rawWidth;
                sx *= ratio;
                sy *= ratio;
            } else if (this.overflowMode === "wrapText") {
                lines = this._wrapLines(this.textContent, boxW);
            } else if (this.overflowMode === "marquee" && rawWidth > boxW) {
                const cycleSec = this.marqueeDurationTicks / 20.0;
                const progress = this.marqueeOverride !== null
                    ? this.marqueeOverride
                    : (Timing.elapsed() % cycleSec) / cycleSec;
                const totalTravel = rawWidth + boxW;
                marqueeOffsetX = boxW - progress * totalTravel;
            }
        }

        const xCanvas = this.textPos[0] * scale.x;
        const yCanvas = this.textPos[1] * scale.y;

        pidsCtx.save();

        // Clip to boxSize when marquee or wrapText is active
        if (this.boxSize && (this.overflowMode === "marquee" || this.overflowMode === "wrapText")) {
            let clipX = xCanvas;
            if (this.textAlign === "center") clipX -= (this.boxSize[0] * scale.x) / 2;
            if (this.textAlign === "right") clipX -= this.boxSize[0] * scale.x;

            pidsCtx.beginPath();
            pidsCtx.rect(clipX, yCanvas, this.boxSize[0] * scale.x, this.boxSize[1] * scale.y);
            pidsCtx.clip();
        }

        // Minecraft standard line height is 8 logical units (plus 1 unit line spacing when wrapped)
        const baseGlyphH = fontEntry.type === "mc_bitmap" ? fontEntry.defaultHeight : 8;
        const lineHeightPx = (lines.length > 1 ? baseGlyphH + 1 : baseGlyphH) * sy * scale.y;

        lines.forEach((line, idx) => {
            const lineY = yCanvas + idx * lineHeightPx;

            if (fontEntry.type === "mc_bitmap") {
                const prevText = this.textContent;
                this.textContent = line;
                const lineW = (this.measureWidth() / this.scaleFactor[0]) * sx * scale.x;
                this.textContent = prevText;

                let drawX = xCanvas + marqueeOffsetX * scale.x;
                if (this.textAlign === "center") drawX -= lineW / 2;
                if (this.textAlign === "right") drawX -= lineW;

                if (this.isShadowed) {
                    this._drawBitmapString(
                        line,
                        drawX + (sx * scale.x),
                        lineY + (sy * scale.y),
                        sx * scale.x,
                        sy * scale.y,
                        "#111111"
                    );
                }
                this._drawBitmapString(
                    line,
                    drawX,
                    lineY,
                    sx * scale.x,
                    sy * scale.y,
                    this.textColor
                );
            } else {
                // In Minecraft, 1 logical text unit = 8px font height with baseline at y + 7
                // Setting 8 * scale.y with alphabetic baseline at y + 7 * scale.y matches MC's exact glyph baseline
                const fontSizePx = 8 * scale.y;
                pidsCtx.font = this._buildCssFont(fontSizePx);
                pidsCtx.textBaseline = "alphabetic";
                pidsCtx.textAlign = this.textAlign;

                // Measure font ascent if supported by browser to align cap-height/ascent cleanly
                const metrics = pidsCtx.measureText(line || "M");
                const ascentOffset = metrics.actualBoundingBoxAscent
                    ? metrics.actualBoundingBoxAscent
                    : 7 * scale.y;

                pidsCtx.save();
                pidsCtx.translate(xCanvas + marqueeOffsetX * scale.x, lineY + ascentOffset);
                pidsCtx.scale(sx * (scale.x / scale.y), sy);

                if (this.isShadowed) {
                    pidsCtx.fillStyle = "#111111";
                    pidsCtx.fillText(line, scale.y, scale.y);
                }
                pidsCtx.fillStyle = this.textColor;
                pidsCtx.fillText(line, 0, 0);
                pidsCtx.restore();
            }
        });

        pidsCtx.restore();
    }
}

const Text = {
    create: function (comment) {
        return new TextObj(comment);
    }
};

function getWrappedItem(list, index) {
    return list[index % list.length];
}

let textCycle = 0;
function updateTextCycle() {
    textCycle += 1;
    setTimeout(updateTextCycle, 2000);
}
updateTextCycle();

// --- Texture API (Full JCM PIDS Spec including UV Cropping) ---
// --- Texture API (Full JCM PIDS Spec including UV Cropping & No-op Stubs) ---
class TextureObj {
    constructor(comment = "") {
        this.comment = comment;
        this.texturePath = "";
        this.textureColor = null;
        this.texturePos = [0, 0];
        this.textureSize = [0, 0];
        this.uvCoords = [0, 0, 1, 1]; // [u1, v1, u2, v2] normalized 0.0 - 1.0
    }

    texture(path) {
        this.texturePath = normalizeId(path);
        return this;
    }

    color(color) {
        this.textureColor = resolveColor(color, "#ffffff");
        return this;
    }

    pos(x, y) {
        this.texturePos = [x, y];
        return this;
    }

    size(w, h) {
        this.textureSize = [w, h];
        return this;
    }

    uv(u1, v1, u2, v2) {
        if (arguments.length === 4) {
            this.uvCoords = [u1, v1, u2, v2];
        } else if (arguments.length === 2) {
            this.uvCoords = [0, 0, u1, v1];
        }
        return this;
    }

    // No-op stubs for world-space/render-stage methods
    naturalLight() { return this; }
    renderType() { return this; }
    matrices() { return this; }
    zOrder() { return this; }
    light() { return this; }
    overlay() { return this; }

    draw(ctx) {
        const img = textureResources[this.texturePath];
        if (!img) return;

        const [x, y] = this.texturePos;
        const [w, h] = this.textureSize;
        const [u1, v1, u2, v2] = this.uvCoords;

        const scale = getRenderScale();

        const sx = u1 * img.width;
        const sy = v1 * img.height;
        const sw = Math.max(1, (u2 - u1) * img.width);
        const sh = Math.max(1, (v2 - v1) * img.height);

        const dx = x * scale.x;
        const dy = y * scale.y;
        const dw = Math.max(1, Math.round((w || sw) * scale.x));
        const dh = Math.max(1, Math.round((h || sh) * scale.y));

        if (!this.textureColor || this.textureColor.toLowerCase() === "#ffffff") {
            pidsCtx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
            return;
        }

        const off = document.createElement("canvas");
        off.width = dw;
        off.height = dh;

        const offCtx = off.getContext("2d");
        if (!offCtx) return;
        offCtx.imageSmoothingEnabled = false;

        offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
        offCtx.globalCompositeOperation = "source-atop";
        offCtx.fillStyle = this.textureColor;
        offCtx.fillRect(0, 0, dw, dh);
        offCtx.globalCompositeOperation = "source-over";

        pidsCtx.drawImage(off, dx, dy);
    }
}

const Texture = {
    create: function (comment) {
        return new TextureObj(comment);
    }
};

// --- Rect API (JCM PIDS Spec - Solid Colored Rectangle) ---
class RectObj {
    constructor(comment = "") {
        this.comment = comment;
        this.rectColor = "#ffffff";
        this.rectPos = [0, 0];
        this.rectSize = [0, 0];
    }

    color(color) {
        this.rectColor = resolveColor(color, "#ffffff");
        return this;
    }

    pos(x, y) {
        this.rectPos = [x, y];
        return this;
    }

    size(w, h) {
        this.rectSize = [w, h];
        return this;
    }

    // No-op stubs for world-space/render-stage methods
    naturalLight() { return this; }
    renderType() { return this; }
    matrices() { return this; }
    zOrder() { return this; }
    light() { return this; }
    overlay() { return this; }

    draw(ctx) {
        const [x, y] = this.rectPos;
        const [w, h] = this.rectSize;
        if (w <= 0 || h <= 0) return;

        const scale = getRenderScale();

        pidsCtx.save();
        pidsCtx.fillStyle = this.rectColor;
        pidsCtx.fillRect(x * scale.x, y * scale.y, w * scale.x, h * scale.y);
        pidsCtx.restore();
    }
}

const Rect = {
    create: function (comment) {
        return new RectObj(comment);
    }
};

// --- Resource Importers (Textures + TTF & Minecraft JSON Fonts) ---
async function loadTexture(path, arrayBuffer) {
    const cleanPath = normalizeId(path);
    const blob = new Blob([arrayBuffer], { type: "image/png" });
    const bitmap = await createImageBitmap(blob);
    textureResources[cleanPath] = bitmap;
}

document.getElementById("importTextureBtn").onclick = () => {
    document.getElementById("textureFileInput").click();
};

document.getElementById("textureFileInput").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    let name = prompt("Enter texture name (e.g. textures/logo.png or font/ascii.png):", file.name);
    if (!name) return;

    name = normalizeId(name);
    const buffer = await file.arrayBuffer();
    await loadTexture(name, buffer);

    console.log("Loaded texture:", name);

    const listItem = document.createElement("li");
    listItem.textContent = name;
    textureList.appendChild(listItem);

    e.target.value = "";
};

// Custom Font Importer (supports .ttf/.otf/.woff and Minecraft font .json)
const importFontBtn = document.getElementById("importFontBtn");
const fontFileInput = document.getElementById("fontFileInput");
const fontList = document.getElementById("fontList");

if (importFontBtn && fontFileInput) {
    importFontBtn.onclick = () => {
        fontFileInput.click();
    };

    fontFileInput.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const defaultId = file.name.replace(/\.[^.]+$/, "");
        let fontId = prompt("Enter font ID (e.g. my_pack:custom_font or default):", defaultId);
        if (!fontId) return;

        fontId = normalizeId(fontId);
        const lowerName = file.name.toLowerCase();

        try {
            if (lowerName.endsWith(".json")) {
                const jsonText = await file.text();
                textResources[fontId] = jsonText;
                loadMinecraftFontJSON(fontId, jsonText);
                console.log("Loaded Minecraft JSON font:", fontId);
            } else {
                const buffer = await file.arrayBuffer();
                await loadTTFFont(fontId, buffer);
                console.log("Loaded TTF/OTF font:", fontId);
            }

            if (fontList) {
                const listItem = document.createElement("li");
                listItem.textContent = `${fontId} (${lowerName.endsWith(".json") ? "MC JSON" : "TTF"})`;
                fontList.appendChild(listItem);
            }
        } catch (err) {
            console.error("Failed to load font:", err);
            alert("Failed to load font: " + err.message);
        }

        e.target.value = "";
    };
}

// --- Setup UI & Example Presets ---
function setupPage(number) {
    setupPage1.classList.toggle("hidden", number !== 1);
    setupPage2.classList.toggle("hidden", number !== 2);
    setupPage3.classList.toggle("hidden", number !== 3);
    setupPage4.classList.toggle("hidden", number !== 4);
}

function exitSetup() {
    setupDlg.classList.remove("is-active");
}

async function getArrayBufferFromURL(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to fetch: " + res.status);
    return await res.arrayBuffer();
}

const examplePIDS = [
    {
        js: "pids/wmata_pids.js",
        textures: ["textures/us_pids_pack/led_bg.png"],
        textureNames: ["textures/led_bg.png"],
        pidsType: "rv_pids"
    },
    {
        js: "pids/wmata_pids_lcd.js",
        textures: ["textures/us_pids_pack/rectangle.png", "textures/us_pids_pack/circle.png"],
        textureNames: ["textures/rectangle.png", "textures/circle.png"],
        pidsType: "rv_pids"
    },
    {
        js: "pids/cta_pids.js",
        textures: ["textures/us_pids_pack/rectangle.png", "textures/us_pids_pack/cta_station_pids.png"],
        textureNames: ["textures/rectangle.png", "textures/cta_station_pids.png"],
        pidsType: "pids_1a"
    },
    {
        js: "pids/legible_prague_tram.js",
        textures: ["textures/legible_tram/white.png", "textures/legible_tram/white_circle.png"],
        textureNames: ["custom_directory/white.png", "custom_directory/white_circle.png"],
        pidsType: "pids_1a"
    },
    {
        js: "pids/uk_led_1a.js",
        textures: ["textures/uk_led_pids/black.png"],
        textureNames: ["textures/black.png"],
        pidsType: "pids_1a"
    }
];

async function selectExamplePIDS(item) {
    document.getElementById(`examplePIDSBtn${item}`).classList.add("is-loading");

    reloadScriptLifecycle();
    include(examplePIDS[item].js);

    for (let i = 0; i < examplePIDS[item].textures.length; i++) {
        const file = await getArrayBufferFromURL(examplePIDS[item].textures[i]);
        const name = examplePIDS[item].textureNames[i];
        await loadTexture(name, file);
        console.log("Loaded texture:", name);
    }

    pidsSizeMenu.value = examplePIDS[item].pidsType;
    pidsSizeMenu.dispatchEvent(new Event('change', { bubbles: true }));

    exitSetup();
}

function setCustomCode() {
    reloadScriptLifecycle();
    const code = editor.getValue();
    const scriptTag = document.createElement("script");
    scriptTag.textContent = code;
    document.body.appendChild(scriptTag);
}