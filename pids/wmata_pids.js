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