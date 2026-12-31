package com.afrotransact.orders.adapter.in.scheduling;

import com.afrotransact.orders.application.OrderStatsService;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Keeps the dashboard's hourly totals current. */
@Component
@ConditionalOnProperty(prefix = "at.orders.jobs", name = "enabled", havingValue = "true", matchIfMissing = true)
class OrderStatsJobs {

    private final OrderStatsService stats;

    OrderStatsJobs(OrderStatsService stats) {
        this.stats = stats;
    }

    @Scheduled(fixedDelayString = "${at.orders.jobs.stats-interval:30s}")
    void run() {
        stats.refresh();
    }
}
