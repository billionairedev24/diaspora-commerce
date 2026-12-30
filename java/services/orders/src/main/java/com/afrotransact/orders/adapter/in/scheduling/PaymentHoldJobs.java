package com.afrotransact.orders.adapter.in.scheduling;

import com.afrotransact.orders.application.PaymentHoldService;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Looks at card holds that are due, every few minutes. Off until switched on: it cancels orders. */
@Component
@ConditionalOnProperty(prefix = "at.orders.payment-hold", name = "enabled", havingValue = "true")
class PaymentHoldJobs {

    private final PaymentHoldService holds;

    PaymentHoldJobs(PaymentHoldService holds) {
        this.holds = holds;
    }

    @Scheduled(fixedDelayString = "${at.orders.jobs.payment-hold-interval:5m}")
    void run() {
        holds.runDue();
    }
}
