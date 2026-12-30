package com.afrotransact.orders.adapter.out.persistence;

import java.sql.Types;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import com.afrotransact.orders.port.PaymentHoldRepository;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcPaymentHoldRepository implements PaymentHoldRepository {

    private final JdbcClient jdbc;

    JdbcPaymentHoldRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<String> due(Instant now, int limit) {
        return jdbc.sql("""
                select o.id from customer_order o
                left join order_payment_hold h on h.order_id = o.id
                where o.status in ('PLACED', 'IN_PROGRESS') and o.payment_id is not null
                  and (h.order_id is null or (not h.closed and h.next_check_at <= :now))
                  and exists (select 1 from shipment s where s.order_id = o.id and s.capture_id is null
                                  and s.status <> 'CANCELLED')
                order by h.next_check_at nulls first, o.placed_at
                limit :limit
                """)
                .param("now", Sql.ts(now)).param("limit", limit)
                .query((rs, n) -> rs.getString(1)).list();
    }

    @Override
    public Optional<Hold> find(String orderId) {
        return jdbc.sql("select deadline, warned_days from order_payment_hold where order_id = :o")
                .param("o", Sql.uuid(orderId))
                .query((rs, n) -> new Hold(orderId, rs.getTimestamp("deadline").toInstant(),
                        (Integer) rs.getObject("warned_days")))
                .optional();
    }

    @Override
    public void save(Hold hold, Instant nextCheckAt, boolean closed) {
        jdbc.sql("""
                insert into order_payment_hold (order_id, deadline, warned_days, next_check_at, closed)
                values (:o, :deadline, :warned, :next, :closed)
                on conflict (order_id) do update set deadline = excluded.deadline, warned_days = excluded.warned_days,
                    next_check_at = excluded.next_check_at, closed = excluded.closed
                """)
                .param("o", Sql.uuid(hold.orderId())).param("deadline", Sql.ts(hold.deadline()))
                .param("warned", hold.warnedDays(), Types.INTEGER).param("next", Sql.ts(nextCheckAt))
                .param("closed", closed).update();
    }
}
