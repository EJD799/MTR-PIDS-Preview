function getCustomOrDefault(pids, customMessageIndex, defaultText) {
    if (pids.getCustomMessage(customMessageIndex)) {
        return pids.getCustomMessage(customMessageIndex);
    } else {
        return defaultText;
    }
}

function mapLEDColor(color) {
    const r = (color >> 16) & 0xFF;
    const g = (color >> 8) & 0xFF;
    const b = color & 0xFF;

    const dominanceThreshold = 1.4; // higher = more yellow range

    if (r > g * dominanceThreshold && r > b * dominanceThreshold) {
        return 0xFF0000;
    } else if (g > r * dominanceThreshold && g > b * dominanceThreshold) {
        return 0xA9D130;
    } else {
        return 0xFF9900;
    }
}

function isBrightColor(hexColor) {
    let r = (hexColor >> 16) & 0xFF;
    let g = (hexColor >> 8) & 0xFF;
    let b = hexColor & 0xFF;

    let brightness =
        (r * 0.299) +
        (g * 0.587) +
        (b * 0.114);

    return brightness > 180;
}

function getContrastColor(hexColor) {
    return isBrightColor(hexColor) ? 0x000000 : 0xFFFFFF;
}