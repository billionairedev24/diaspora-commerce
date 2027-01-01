package com.afrotransact.platform.web.time;

import java.time.ZoneId;

/** The business clock: a "day" in reports, date ranges and date search is a day in Central time. */
public final class BusinessTime {

    public static final ZoneId ZONE = ZoneId.of("America/Chicago");

    private BusinessTime() {
    }
}
