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
    if (pids.type == "pids_1a") {
        Texture.create("Background")
        .texture("jsblock:textures/rectangle.png")
        .size(186, 60)
        .color(0x383838)
        .draw(ctx);

        Text.create("Title text")
        .text("Next services at " + pids.station().getName())
        .color(0xFFFFFF)
        .font("jsblock:arimo_regular")
        .pos(3, 3)
        .scale(0.75)
        .draw(ctx);

        Text.create("Arrival number")
        .text("1")
        .color(0xFFFFFF)
        .font("jsblock:arimo_regular")
        .pos(3, 15)
        .scale(0.75)
        .draw(ctx);

        Text.create("Arrival number")
        .text("2")
        .color(0xFFFFFF)
        .font("jsblock:arimo_regular")
        .pos(3, 40)
        .scale(0.75)
        .draw(ctx);

        for (let i = 0; i < 2; i++) {
            let arrival = pids.arrivals().get(i);

            if (arrival != null) {
                let routeTextColor = getContrastColor(arrival.routeColor());

                if (!pids.getCustomMessage(i)) {
                    Texture.create("arrival_first Circle Colored")
                    .texture("jsblock:textures/rectangle.png")
                    .pos(10, 10 + 25 * i)
                    .size(175, 25)
                    .color(arrival.routeColor())
                    .draw(ctx);

                    Text.create("Arrival line")
                    .text(TextUtil.getNonExtraParts(arrival.routeName()) + " to")
                    .color(routeTextColor)
                    .font("jsblock:arimo_regular")
                    .pos(15, 12 + 25 * i)
                    .scale(0.6)
                    .draw(ctx);
                }

                Text.create("Arrival destination")
                .text(getCustomOrDefault(pids, i, TextUtil.cycleString(arrival.destination())))
                .color(pids.getCustomMessage(i) ? 0xFFFFFF : routeTextColor)
                .font("jsblock:arimo_bold")
                .pos(15, 22 + 25 * i)
                .scale(1.2)
                .stretchXY()
                .size(100, 100)
                .draw(ctx);

                if (!pids.getCustomMessage(i)) {
                    if (arrival.realtime()) {
                        Texture.create("Real-time icon")
                        .texture("jsblock:textures/cta_realtime.png")
                        .pos(171.5, 19.5 + 25 * i)
                        .size(8, 8)
                        .color(routeTextColor)
                        .draw(ctx);
                    } else {
                        Texture.create("Scheduled icon")
                        .texture("jsblock:textures/cta_scheduled.png")
                        .pos(171.5, 19.5 + 25 * i)
                        .size(8, 8)
                        .color(routeTextColor)
                        .draw(ctx);
                    }

                    if (TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime()))) {
                        Text.create("Arrival ETA")
                        .text(TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime())))
                        .color(routeTextColor)
                        .font("jsblock:arimo_bold")
                        .pos(170, 22 + 25 * i)
                        .scale(1.2)
                        .rightAlign()
                        .draw(ctx);
                    } else {
                        Text.create("Arrival ETA")
                        .text("Due")
                        .color(routeTextColor)
                        .font("jsblock:arimo_bold")
                        .pos(170, 22 + 25 * i)
                        .scale(1.2)
                        .rightAlign()
                        .draw(ctx);
                    }
                }
            }
        }

        Texture.create("line between arrivals")
        .texture("jsblock:textures/rectangle.png")
        .pos(0,34)
        .size(186, 1)
        .color(0x2e2e2e)
        .draw(ctx);
    } else if (pids.type == "rv_pids" || pids.type == "rv_pids_sil_1" || pids.type == "rv_pids_sil_2" || pids.type == "pids_projector") {
        Texture.create("Background")
        .texture("jsblock:textures/cta_station_pids.png")
        .size(136, 76)
        .draw(ctx);

        Text.create()
        .text("Next trains at " + pids.station().getName())
        .color(0xFFFFFF)
        .font("jsblock:arimo_regular")
        .pos(5, 20.5)
        .scale(0.4)
        .draw(ctx);

        for (let i = 0; i < 5; i++) {
            let arrival = pids.arrivals().get(i);

            let routeTextColor = getContrastColor(arrival.routeColor());

            if (!pids.getCustomMessage(i)) {
                Texture.create("arrival_first Circle Colored")
                .texture("jsblock:textures/rectangle.png")
                .pos(3.75, 26.25 + (i * 9.75))
                .size(66.4, 8.75)
                .color(arrival.routeColor())
                .draw(ctx);

                Text.create("Arrival line")
                .text(TextUtil.getNonExtraParts(arrival.routeName()) + " to")
                .color(routeTextColor)
                .font("jsblock:arimo_regular")
                .pos(5, 26.5 + (i * 9.75))
                .scale(0.3)
                .draw(ctx);
            }

            Text.create("Arrival destination")
            .text(getCustomOrDefault(pids, i, TextUtil.cycleString(arrival.destination())))
            .color(pids.getCustomMessage(i) ? 0xFFFFFF : routeTextColor)
            .font("jsblock:arimo_bold")
            .pos(5, 29.75 + (i * 9.75))
            .scale(0.6)
            .stretchXY()
            .size(62, 100)
            .draw(ctx);
            
            if (!pids.getCustomMessage(i)) {
                if (arrival.realtime()) {
                    Texture.create("Real-time icon")
                    .texture("jsblock:textures/cta_realtime.png")
                    .pos(64.5, 29 + (i * 9.75))
                    .size(4, 4)
                    .color(routeTextColor)
                    .draw(ctx);
                } else {
                    Texture.create("Scheduled icon")
                    .texture("jsblock:textures/cta_scheduled.png")
                    .pos(64.5, 29 + (i * 9.75))
                    .size(4, 4)
                    .color(routeTextColor)
                    .draw(ctx);
                }

                if (TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime()))) {
                    Text.create("Arrival ETA")
                    .text(TextUtil.getNonCjkParts(PIDSUtil.getETAText(arrival.arrivalTime())))
                    .color(routeTextColor)
                    .font("jsblock:arimo_bold")
                    .pos(63.75, 28 + (i * 9.75))
                    .scale(0.6)
                    .rightAlign()
                    .draw(ctx);
                } else {
                    Text.create("Arrival ETA")
                    .text("Due")
                    .color(routeTextColor)
                    .font("jsblock:arimo_bold")
                    .pos(63.75, 28 + (i * 9.75))
                    .scale(0.6)
                    .rightAlign()
                    .draw(ctx);
                }
            }
        }

        let dateObj = new Date();
        let hours = dateObj.getHours();
        let ampm = "am";
        if (hours > 12) {
            hours -= 12;
            ampm = "pm";
        }
        if (hours == 0) {
            hours = 12;
        }
        let minutes = dateObj.getMinutes().toString().padStart(2, "0");

        let clockString = `${hours}:${minutes}${ampm}`;

        Text.create("Clock")
        .text(clockString)
        .color(0xFFFFFF)
        .font("jsblock:arimo_semibold")
        .pos(131, 3)
        .rightAlign()
        .scale(0.6)
        .draw(ctx);
    } else {
        Text.create()
        .text("This PIDS type is not supported")
        .color(0xFFFFFF)
        .pos(5, 5)
        .scale(0.8)
        .draw(ctx);
    }
}

function dispose(ctx, state, pids) {}