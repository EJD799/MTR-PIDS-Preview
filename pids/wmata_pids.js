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

include(Resources.id("jsblock:scripts/pids_util.js"));
include(Resources.id("jsblock:scripts/us_pids_pack_util.js"));
var eta;

function create(ctx, state, pids) {}

function render(ctx, state, pids) {
    Texture.create("background")
    .texture("jsblock:textures/led_bg.png")
    .size(136, 76)
    .naturalLight()
    .draw(ctx);

    Text.create()
    .text("LN  CAR       DEST       MIN")
    .color(0xFF0000)
    .font("jsblock:wmata_metro")
    .pos(0, 3)
    .scale(1.25)
    .draw(ctx);

    for (let i = 0; i < pids.rows; i++) {
        let arrival = pids.arrivals().get(i);
        if (arrival != null) {
            if (!pids.getCustomMessage(i)) {
                Text.create("Arrival route")
                .text(TextUtil.cycleString(arrival.routeNumber()))
                .color(0xFF9900)
                .font("jsblock:wmata_metro")
                .pos(0, i*16.75+15.5)
                .scale(1.25)
                .draw(ctx);

                if (TextUtil.cycleString(arrival.carCount()) >= 8) {
                    Text.create("Arrival length")
                    .text(TextUtil.cycleString(arrival.carCount()))
                    .color(0xA9D130)
                    .font("jsblock:wmata_metro")
                    .pos(27, i*16.75+15.5)
                    .scale(1.25)
                    .draw(ctx);
                } else {
                    Text.create("Arrival length")
                    .text(TextUtil.cycleString(arrival.carCount()))
                    .color(0xFF9900)
                    .font("jsblock:wmata_metro")
                    .pos(27, i*16.75+15.5)
                    .scale(1.25)
                    .draw(ctx);
                }
            }

            Text.create("Arrival destination")
            .text(getCustomOrDefault(pids, i, TextUtil.cycleString(arrival.destination())))
            .color(0xFF9900)
            .font("jsblock:wmata_metro")
            .pos(48, i*16.75+15.5)
            .scale(1.25)
            .stretchXY()
            .size(45, 100)
            .draw(ctx);

            if (!pids.getCustomMessage(i)) {
                if (TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime())).replace(" sec","s").replace(" mins","").replace(" min","") == "") {
                    Text.create("Arrival time")
                    .text("BRD")
                    .color(0xFF9900)
                    .font("jsblock:wmata_metro")
                    .pos(135, i*16.75+15.5)
                    .rightAlign()
                    .scale(1.25)
                    .draw(ctx);
                } else {
                    Text.create("Arrival time")
                    .text(TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime())).replace(" sec","s").replace(" mins","").replace(" min",""))
                    .color(0xFF9900)
                    .font("jsblock:wmata_metro")
                    .pos(135, i*16.75+15.5)
                    .rightAlign()
                    .scale(1.25)
                    .draw(ctx);
                }
            }
        }
    }
}

function dispose(ctx, state, pids) {}