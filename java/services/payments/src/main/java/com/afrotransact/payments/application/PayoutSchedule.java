package com.afrotransact.payments.application;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import com.afrotransact.payments.domain.PaymentsRuleViolation;
import org.springframework.scheduling.support.CronExpression;

/** The payout schedule: a six-field cron expression in a time zone, at most once a day. */
final class PayoutSchedule {

    private PayoutSchedule() {
    }

    static Instant next(String cron, String zone, Instant after) {
        ZonedDateTime next = CronExpression.parse(cron).next(after.atZone(ZoneId.of(zone)));
        return next == null ? Instant.MAX : next.toInstant();
    }

    static List<Instant> upcoming(String cron, String zone, Instant from, int count) {
        List<Instant> times = new ArrayList<>();
        Instant at = from;
        while (times.size() < count) {
            at = next(cron, zone, at);
            if (at.equals(Instant.MAX)) {
                break;
            }
            times.add(at);
        }
        return times;
    }

    /** How many times it runs in the 366 days after {@code from}: what "more often" means. */
    static int perYear(String cron, String zone, Instant from) {
        Instant end = from.plusSeconds(366L * 86_400);
        return (int) upcoming(cron, zone, from, 400).stream().filter(t -> t.isBefore(end)).count();
    }

    static void validate(String cron, String zone, Instant from) {
        try {
            String[] fields = cron.trim().split("\\s+");
            // Seconds and minutes and hours are single numbers, so it can never run more than once a day.
            boolean once = fields.length == 6 && fields[0].matches("\\d+") && fields[1].matches("\\d+")
                    && fields[2].matches("\\d+");
            if (!once || upcoming(cron, zone, from, 1).isEmpty()) {
                throw invalid();
            }
        } catch (IllegalArgumentException | DateTimeException e) {
            throw invalid();
        }
    }

    private static PaymentsRuleViolation invalid() {
        return new PaymentsRuleViolation("payments.invalid-schedule", "Use six cron fields with one second, minute "
                + "and hour (at most once a day), for example 0 0 9 * * MON, and a time zone such as America/Chicago",
                Map.of("cron", "Invalid"));
    }
}
