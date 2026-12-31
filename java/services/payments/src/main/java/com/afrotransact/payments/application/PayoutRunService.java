package com.afrotransact.payments.application;

/** The scheduled side of automatic payouts. No caller: these run as the system, from the payments jobs only. */
public interface PayoutRunService {

    /** Starts the run whose time has come, if any; returns how many payouts were sent. */
    int runDue();

    /** Finishes runs cut short and sends payouts the job made but could not send. */
    int recover();

    /** Closes in-transit payouts whose paid or failed message never arrived. */
    int refreshInTransit();
}
