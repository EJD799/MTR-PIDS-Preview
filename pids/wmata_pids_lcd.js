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