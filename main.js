bulmaSelectmenu.attachMenu(pidsSizeMenu);

function downloadCanvas() {
    let canvas = pidsCanvasFrame.contentWindow.pidsCanvas;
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
        pidsCanvasFrame.contentWindow.pidsCanvas.setAttribute("width", pidsSizes[pidsSizeMenu.value].canvas.w);
    }, 100);
}

function normalizeId(id) {
    if (!id) return "";
    return String(id).replace(/^(jsblock:|mtr:|minecraft:)/, "");
}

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

pidsSizeMenu.addEventListener("change", function () {
    pidsCanvasFrame.contentWindow.pidsCanvas.style.width = `${pidsSizes[pidsSizeMenu.value].css.w}px`;
    pidsCanvasFrame.contentWindow.pidsCanvas.style.height = `${pidsSizes[pidsSizeMenu.value].css.h}px`;
    pidsCanvasFrame.contentWindow.pidsCanvas.setAttribute("width", pidsSizes[pidsSizeMenu.value].canvas.w);
    pidsCanvasFrame.contentWindow.pidsCanvas.setAttribute("height", pidsSizes[pidsSizeMenu.value].canvas.h);
    pidsCanvasFrame.contentWindow.pidsCtx.imageSmoothingEnabled = false;
    pidsCanvasFrame.contentWindow.resetPIDSData();
    pidsCanvasFrame.contentWindow.pidsObj.width = pidsCanvasFrame.contentWindow.pidsData.width;
    pidsCanvasFrame.contentWindow.pidsObj.height = pidsCanvasFrame.contentWindow.pidsData.height;
    pidsCanvasFrame.contentWindow.pidsObj.rows = pidsCanvasFrame.contentWindow.pidsData.rows;
    pidsCanvasFrame.contentWindow.pidsObj.type = pidsCanvasFrame.contentWindow.pidsData.type;
    pidsCanvasFrame.contentWindow.resizePIDSCanvas();
});

let renderingActive = false;

function renderFrame() {
    try {
        if (renderingActive) {
            pidsCanvasFrame.contentWindow.renderFrame();
        }
    } catch (err) {}
    setTimeout(renderFrame, 33);
}
renderFrame();

function addResourceToList(list, name, type, onDelete) {
    // Avoid duplicate entries.
    const existing = Array.from(list.children).find(
        item => item.dataset.resourceId === name
    );

    if (existing) return;

    const listItem = document.createElement("li");
    listItem.dataset.resourceId = name;

    const label = document.createElement("span");
    label.textContent = name;

    const deleteButton = document.createElement("button");
    deleteButton.className = "button is-small is-danger is-light delete-resource";
    deleteButton.textContent = "Delete";
    deleteButton.type = "button";

    deleteButton.addEventListener("click", () => {
        if (!confirm(`Delete ${type} "${name}"?`)) return;

        onDelete(name);
        listItem.remove();

        // Refresh the preview with the updated resource registries.
        setCustomCode(editor.getValue());
    });

    listItem.append(label, deleteButton);
    list.appendChild(listItem);
}

function deleteTexture(name) {
    const texture = textureResources[name];

    if (texture && typeof texture.close === "function") {
        texture.close();
    }

    delete textureResources[name];
}

function deleteFont(name) {
    const cleanId = normalizeId(name);
    const noExtId = cleanId.replace(/\.[^.]+$/, "");

    // Remove the font registry entries.
    delete fonts[cleanId];
    delete fonts[noExtId];

    // Remove Minecraft JSON source, if applicable.
    delete textResources[cleanId];

    // Remove associated TTF font registrations.
    const family = ttfFontFamilies[cleanId];

    if (family) {
        for (const fontFace of fontFacesById[cleanId] || []) {
            document.fonts.delete(fontFace);
        }
    }

    delete ttfFontFamilies[cleanId];
    delete ttfFontFamilies[noExtId];
    delete fontFacesById[cleanId];
}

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
let fontFaces = [];
let fontFacesById = {};
let ttfFontBuffers = {};

async function loadTTFFont(fontId, arrayBuffer) {
    const cleanId = normalizeId(fontId);
    const noExtId = cleanId.replace(/\.[^.]+$/, "");

    const cssFamily = "JCMFont_" +
        cleanId.replace(/[^a-zA-Z0-9_-]/g, "_");

    // Preserve the original font data for the iframe.
    ttfFontBuffers[cleanId] = arrayBuffer.slice(0);

    // Register in the parent document as well.
    const fontFace = new FontFace(cssFamily, arrayBuffer);
    const loadedFace = await fontFace.load();

    document.fonts.add(loadedFace);
    fontFacesById[cleanId] = [loadedFace];

    const familyString = `"${cssFamily}"`;

    ttfFontFamilies[cleanId] = familyString;
    ttfFontFamilies[noExtId] = familyString;

    fonts[cleanId] = {
        type: "css",
        family: familyString
    };

    if (!fonts[noExtId]) {
        fonts[noExtId] = fonts[cleanId];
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

async function loadFontFromURL(url, fontId) {
    const lowerName = url.toLowerCase();

    if (lowerName.endsWith(".json")) {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to fetch font JSON: ${url}`);
        }

        const jsonText = await response.text();

        textResources[normalizeId(fontId)] = jsonText;
        loadMinecraftFontJSON(fontId, jsonText);

        console.log("Loaded Minecraft JSON font:", fontId);
    } else {
        const buffer = await getArrayBufferFromURL(url);

        await loadTTFFont(fontId, buffer);

        console.log("Loaded TTF font:", fontId);

        // Refresh JSON fonts that may reference this TTF.
        for (const [id, json] of Object.entries(textResources)) {
            try {
                loadMinecraftFontJSON(id, json);
            } catch (err) {
                console.warn("Failed to refresh JSON font:", id, err);
            }
        }
    }

    return normalizeId(fontId);
}

function resolveColor(color, fallback = "#ffffff") {
    if (color === null || color === undefined) return fallback;
    if (typeof color === "number") {
        return "#" + (color & 0xFFFFFF).toString(16).padStart(6, "0");
    }
    return String(color);
}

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

    let name = prompt("Enter texture name:", file.name);
    if (!name) return;

    name = normalizeId(name);
    const buffer = await file.arrayBuffer();
    await loadTexture(name, buffer);

    console.log("Loaded texture:", name);

    addResourceToList(
        textureList,
        name,
        "texture",
        deleteTexture
    );

    e.target.value = "";

    setCustomCode(editor.getValue());
};

// Custom Font Importer (supports .ttf and Minecraft font .json)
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
        let fontId = prompt("Enter font ID:", defaultId);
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
                console.log("Loaded TTF font:", fontId);
                for (const [id, json] of Object.entries(textResources)) {
                    try {
                        loadMinecraftFontJSON(id, json);
                    } catch (err) {
                        console.warn("Failed to refresh JSON font:", id, err);
                    }
                }
            }

            if (fontList) {
                addResourceToList(
                    fontList,
                    `${fontId} (${lowerName.endsWith(".json") ? "MC JSON" : "TTF"})`,
                    "font",
                    () => deleteFont(fontId)
                );
            }
        } catch (err) {
            console.error("Failed to load font:", err);
            alert("Failed to load font: " + err.message);
        }

        e.target.value = "";

        setCustomCode(editor.getValue());
    };
}

function exitSetup() {
    setupDlg.classList.remove("is-active");
}

async function getArrayBufferFromURL(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to fetch: " + res.status);
    return await res.arrayBuffer();
}

async function getTextFromUrl(url) {
  const response = await fetch(url);
  const html = await response.text();
  return html;
}

const examplePIDS = [
    {
        js: "pids/wmata_pids.js",
        textures: ["textures/us_pids_pack/led_bg.png"],
        textureNames: ["textures/led_bg.png"],
        fonts: ["fonts/us_pids_pack/wmata_metro.ttf", "fonts/us_pids_pack/wmata_bus.ttf", "fonts/us_pids_pack/nyc_subway_daktronics.ttf", "fonts/us_pids_pack/wmata_metro.json"],
        fontNames: ["jsblock:wmata_metro.ttf", "jsblock:wmata_bus.ttf", "jsblock:nyc_subway_daktronics.ttf", "jsblock:wmata_metro"],
        pidsType: "rv_pids"
    },
    {
        js: "pids/wmata_pids_lcd.js",
        textures: ["textures/us_pids_pack/rectangle.png", "textures/us_pids_pack/circle.png"],
        textureNames: ["textures/rectangle.png", "textures/circle.png"],
        fonts: ["fonts/us_pids_pack/arimo_medium.ttf", "fonts/us_pids_pack/arimo_medium.json", "fonts/us_pids_pack/arimo_semibold.ttf", "fonts/us_pids_pack/arimo_semibold.json"],
        fontNames: ["jsblock:arimo_medium.ttf", "jsblock:arimo_medium", "jsblock:arimo_semibold.ttf", "jsblock:arimo_semibold"],
        pidsType: "rv_pids"
    },
    {
        js: "pids/cta_pids.js",
        textures: ["textures/us_pids_pack/rectangle.png", "textures/us_pids_pack/cta_station_pids.png", "textures/us_pids_pack/cta_realtime.png", "textures/us_pids_pack/cta_scheduled.png"],
        textureNames: ["textures/rectangle.png", "textures/cta_station_pids.png", "textures/cta_realtime.png", "textures/cta_scheduled.png"],
        fonts: ["fonts/us_pids_pack/arimo_regular.ttf", "fonts/us_pids_pack/arimo_regular.json", "fonts/us_pids_pack/arimo_bold.ttf", "fonts/us_pids_pack/arimo_bold.json", "fonts/us_pids_pack/arimo_semibold.ttf", "fonts/us_pids_pack/arimo_semibold.json"],
        fontNames: ["jsblock:arimo_regular.ttf", "jsblock:arimo_regular", "jsblock:arimo_bold.ttf", "jsblock:arimo_bold", "jsblock:arimo_semibold.ttf", "jsblock:arimo_semibold"],
        pidsType: "pids_1a"
    },
    {
        js: "pids/legible_prague_tram.js",
        textures: ["textures/legible_tram/white.png", "textures/legible_tram/white_circle.png"],
        textureNames: ["custom_directory/white.png", "custom_directory/white_circle.png"],
        fonts: [],
        fontNames: [],
        pidsType: "pids_1a"
    },
    {
        js: "pids/uk_led_1a.js",
        textures: ["textures/uk_led_pids/black.png"],
        textureNames: ["textures/black.png"],
        fonts: [],
        fontNames: [],
        pidsType: "pids_1a"
    }
];

async function selectExamplePIDS(item) {
    const button = document.getElementById(`examplePIDSBtn${item}`);
    button.classList.add("is-loading");

    try {
        // Load the example's textures.
        for (let i = 0; i < examplePIDS[item].textures.length; i++) {
            const file = await getArrayBufferFromURL(
                examplePIDS[item].textures[i]
            );

            const name = normalizeId(examplePIDS[item].textureNames[i]);

            await loadTexture(name, file);

            addResourceToList(
                textureList,
                name,
                "texture",
                deleteTexture
            );

            console.log("Loaded texture:", name);
        }

        // Load the example's fonts.
        for (let i = 0; i < examplePIDS[item].fonts.length; i++) {
            const url = examplePIDS[item].fonts[i];
            const fontId = examplePIDS[item].fontNames[i];

            await loadFontFromURL(url, fontId);

            const isJSON = url.toLowerCase().endsWith(".json");

            addResourceToList(
                fontList,
                `${fontId} (${isJSON ? "MC JSON" : "TTF"})`,
                "font",
                () => deleteFont(fontId)
            );
        }

        // Load the example's script.
        const code = await getTextFromUrl(examplePIDS[item].js);

        editor.setValue(code);

        pidsSizeMenu.value = examplePIDS[item].pidsType;
        pidsSizeMenu.dispatchEvent(
            new Event("change", { bubbles: true })
        );

        setCustomCode(code);

        exitSetup();
    } catch (err) {
        console.error("Failed to load example PIDS:", err);
        alert("Failed to load example PIDS: " + err.message);
    } finally {
        button.classList.remove("is-loading");
    }
}

let pendingPIDSCode = null;

function setCustomCode(code) {
    pendingPIDSCode = code;

    try {
        pidsCanvasFrame.contentWindow.location.reload();
    } catch (err) {
        console.warn("Error reloading PIDS preview:", err);
    }
}

pidsCanvasFrame.addEventListener("load", function () {
    if (pendingPIDSCode === null) return;

    try {
        pidsCanvasFrame.contentWindow.setPIDSResources({
            textureResources: textureResources,
            textResources: textResources,
            fonts: fonts,
            ttfFontFamilies: ttfFontFamilies,
            ttfFontBuffers: ttfFontBuffers,
            code: pendingPIDSCode
        });

        pidsCanvasFrame.contentWindow.pidsCanvas.style.width = `${pidsSizes[pidsSizeMenu.value].css.w}px`;
        pidsCanvasFrame.contentWindow.pidsCanvas.style.height = `${pidsSizes[pidsSizeMenu.value].css.h}px`;
        pidsCanvasFrame.contentWindow.pidsCanvas.setAttribute("width", pidsSizes[pidsSizeMenu.value].canvas.w);
        pidsCanvasFrame.contentWindow.pidsCanvas.setAttribute("height", pidsSizes[pidsSizeMenu.value].canvas.h);
        pidsCanvasFrame.contentWindow.resizePIDSCanvas();
    } catch (err) {
        console.warn("Error in PIDS script:", err);
    }
});

let currentFileHandle = null;

const PROJECT_FILE_TYPES = [
    {
        description: "PIDS Project File",
        accept: {
            "application/json": [".pids.json", ".json"]
        }
    }
];

// Builds the serializable project JSON string
function serializeProject() {
    const textures = Object.entries(textureResources).map(([name, bitmap]) => ({
        name,
        data: imageBitmapToBase64PNG(bitmap)
    }));

    const fontsData = [];

    for (const [fontId, buffer] of Object.entries(ttfFontBuffers)) {
        if (fontId === "mtr") continue;
        fontsData.push({
            name: fontId,
            kind: "ttf",
            data: arrayBufferToBase64(buffer)
        });
    }

    for (const [fontId, jsonText] of Object.entries(textResources)) {
        fontsData.push({
            name: fontId,
            kind: "json",
            data: jsonText
        });
    }

    const project = {
        version: 1,
        pidsType: pidsSizeMenu.value,
        js: editor.getValue(),
        textures,
        fonts: fontsData
    };

    return JSON.stringify(project, null, 2);
}

// --- Save / Save As ---
async function saveProject({ saveAs = false } = {}) {
    const jsonString = serializeProject();

    // Use File System Access API if supported (Chromium browsers)
    if ("showSaveFilePicker" in window) {
        try {
            if (saveAs || !currentFileHandle) {
                currentFileHandle = await window.showSaveFilePicker({
                    suggestedName: currentFileHandle?.name || "my_pids_project.pids.json",
                    types: PROJECT_FILE_TYPES
                });
            }

            const writable = await currentFileHandle.createWritable();
            await writable.write(jsonString);
            await writable.close();

            console.log("Saved project to:", currentFileHandle.name);
            return;
        } catch (err) {
            // User cancelled the picker dialog
            if (err.name === "AbortError") return;
            console.error("File System save failed:", err);
            alert("Failed to save project: " + err.message);
            return;
        }
    }

    // Fallback for browsers without File System Access API (Firefox, Safari)
    const inputName = prompt("Enter project file name:", "my_pids_project");
    if (!inputName) return;
    const filename = inputName.endsWith(".json") ? inputName : `${inputName}.pids.json`;

    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

// --- Open Project ---
async function openProject() {
    const loadBtn = document.getElementById("loadProjectBtn");

    // Use File System Access API if supported
    if ("showOpenFilePicker" in window) {
        try {
            const [handle] = await window.showOpenFilePicker({
                types: PROJECT_FILE_TYPES,
                multiple: false
            });

            loadBtn?.classList.add("is-loading");
            const file = await handle.getFile();
            const text = await file.text();
            const project = JSON.parse(text);

            await loadProjectFromData(project);
            currentFileHandle = handle;
            console.log("Opened project:", handle.name);
        } catch (err) {
            if (err.name === "AbortError") return;
            console.error("Failed to open project:", err);
            alert("Failed to open project: " + err.message);
        } finally {
            loadBtn?.classList.remove("is-loading");
        }
        return;
    }

    // Fallback to hidden <input type="file">
    document.getElementById("projectFileInput")?.click();
}

// Fallback <input> listener for non-Chromium browsers
document.getElementById("projectFileInput")?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const loadBtn = document.getElementById("loadProjectBtn");
    loadBtn?.classList.add("is-loading");
    try {
        const text = await file.text();
        await loadProjectFromData(JSON.parse(text));
    } catch (err) {
        console.error("Failed to load project:", err);
        alert("Failed to load project: " + err.message);
    } finally {
        loadBtn?.classList.remove("is-loading");
        e.target.value = "";
    }
});

// --- Binary <-> Base64 Helpers ---
function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}

function base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}

function imageBitmapToBase64PNG(bitmap) {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);
    // Strip the "data:image/png;base64," prefix
    return canvas.toDataURL("image/png").split(",")[1];
}

// --- Clear Current Project Resources ---
function clearProjectResources() {
    for (const name of Object.keys(textureResources)) {
        deleteTexture(name);
    }
    if (typeof textureList !== "undefined" && textureList) {
        textureList.innerHTML = "";
    }

    const protectedFonts = new Set(["mtr", "mtr:mtr", "minecraft:default"]);
    const fontIds = new Set([
        ...Object.keys(ttfFontBuffers),
        ...Object.keys(textResources)
    ]);

    for (const id of fontIds) {
        if (!protectedFonts.has(id)) {
            deleteFont(id);
            delete ttfFontBuffers[id];
        }
    }
    if (typeof fontList !== "undefined" && fontList) {
        fontList.innerHTML = "";
    }
}

// --- Restore Project From Parsed JSON ---
async function loadProjectFromData(project) {
    clearProjectResources();

    // 1. Restore textures first (Minecraft JSON bitmap fonts depend on them)
    for (const tex of project.textures || []) {
        const name = normalizeId(tex.name);
        const buffer = base64ToArrayBuffer(tex.data);
        await loadTexture(name, buffer);

        if (typeof textureList !== "undefined" && textureList) {
            addResourceToList(textureList, name, "texture", deleteTexture);
        }
    }

    // 2. Restore TTF fonts before JSON fonts so TTF fallbacks resolve cleanly
    const fontEntries = project.fonts || [];
    const ttfFonts = fontEntries.filter(f => f.kind === "ttf");
    const jsonFonts = fontEntries.filter(f => f.kind === "json");

    for (const font of ttfFonts) {
        const fontId = normalizeId(font.name);
        const buffer = base64ToArrayBuffer(font.data);
        await loadTTFFont(fontId, buffer);

        if (typeof fontList !== "undefined" && fontList) {
            addResourceToList(
                fontList,
                `${fontId} (TTF)`,
                "font",
                () => deleteFont(fontId)
            );
        }
    }

    for (const font of jsonFonts) {
        const fontId = normalizeId(font.name);
        textResources[fontId] = font.data;
        loadMinecraftFontJSON(fontId, font.data);

        if (typeof fontList !== "undefined" && fontList) {
            addResourceToList(
                fontList,
                `${fontId} (MC JSON)`,
                "font",
                () => deleteFont(fontId)
            );
        }
    }

    // 3. Restore editor code and PIDS dimensions
    const code = project.js || "";
    editor.setValue(code);

    if (project.pidsType && pidsSizes[project.pidsType]) {
        pidsSizeMenu.value = project.pidsType;
        pidsSizeMenu.dispatchEvent(new Event("change", { bubbles: true }));
    }

    setCustomCode(code);
    if (typeof setupDlg !== "undefined") {
        exitSetup();
    }
}