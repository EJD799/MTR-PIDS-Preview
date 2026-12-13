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
    .texture("jsblock:textures/rectangle.png")
    .size(186, 60)
    .pos(0, 0)
    .color(0x000000)
    .draw(ctx);

    Texture.create("top bar")
    .texture("jsblock:textures/rectangle.png")
    .size(136, 10.5)
    .color(0x009dff)
    .draw(ctx);

    Text.create()
    .text("LN     CAR     DESTINATION       MIN")
    .color(0xFFFFFF)
    .font("jsblock:arimo_semibold")
    .pos(0, 2)
    .scale(0.9)
    .draw(ctx);

    for (let i = 0; i < pids.rows; i++) {
        let arrival = pids.arrivals().get(i);
        if (arrival != null) {
            let routeTextColor = getContrastColor(arrival.routeColor());

            if (!pids.getCustomMessage(i)) {
                Texture.create("route color")
                .texture("jsblock:textures/circle.png")
                .size(12, 12)
                .pos(2.75, i * 16.75 + 11.75)
                .color(pids.arrivals().get(i).routeColor())
                .draw(ctx);

                Text.create("Arrival route")
                .text(TextUtil.cycleString(arrival.routeNumber()))
                .color(routeTextColor)
                .font("jsblock:arimo_medium")
                .pos(8.5, i * 16.75 + 15)
                .scale(0.75)
                .centerAlign()
                .draw(ctx);

                let carCountColor = 0xFFFFFF;
                if (arrival.carCount() > 6) {
                    carCountColor = 0x00FF00;
                }

                Text.create("Arrival length")
                .text(TextUtil.cycleString(arrival.carCount()))
                .color(carCountColor)
                .font("jsblock:arimo_medium")
                .pos(27, i*16.75+14)
                .scale(1.25)
                .draw(ctx);
            }

            Text.create("Arrival destination")
            .text(getCustomOrDefault(pids, i, TextUtil.cycleString(arrival.destination())))
            .color(0xFFFFFF)
            .font("jsblock:arimo_medium")
            .pos(48, i*16.75+14)
            .scale(1.25)
            .stretchXY()
            .size(45, 100)
            .draw(ctx);

            if (!pids.getCustomMessage(i)) {
                if (TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime())).replace(" sec","s").replace(" mins","").replace(" min","") == "") {
                    Text.create("Arrival time")
                    .text("BRD")
                    .font("jsblock:arimo_medium")
                    .color(0xFFFFFF)
                    .pos(135, i*16.75+14)
                    .rightAlign()
                    .scale(1.25)
                    .draw(ctx);
                } else {
                    Text.create("Arrival time")
                    .text(TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime())).replace(" sec","s").replace(" mins","").replace(" min",""))
                    .color(0xFFFFFF)
                    .font("jsblock:arimo_medium")
                    .pos(135, i*16.75+14)
                    .rightAlign()
                    .scale(1.25)
                    .draw(ctx);
                }
            }
        }
    }
}

function dispose(ctx, state, pids) {}