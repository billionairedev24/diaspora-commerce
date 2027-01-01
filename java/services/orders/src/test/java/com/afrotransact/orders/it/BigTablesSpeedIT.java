package com.afrotransact.orders.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.function.Supplier;

import com.afrotransact.orders.port.OrderRepository;
import com.afrotransact.orders.port.TableQuery;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * The order tables must stay quick when there are many orders, and a query that stops using its index fails here, not on
 * a person's screen. The limit is generous on purpose: it catches a query that reads everything over and over, not a
 * slow build machine. A new table that grows gets its case here (see CLAUDE.md, tables).
 */
class BigTablesSpeedIT extends OrdersIntegrationTest {

    private static final int ORDERS = 100_000;
    private static final Duration LIMIT = Duration.ofMillis(1_500);
    private static final String MARK = "speed-test";

    private OrderRepository orders;
    private JdbcClient db;

    @BeforeEach
    void wire(@Autowired OrderRepository repository, @Autowired JdbcClient jdbc) {
        this.orders = repository;
        this.db = jdbc;
    }

    @Test
    void orderTablesAnswerQuicklyWithManyOrders() {
        seed();

        var queue = search(TableQuery.NONE);
        assertThat(timed("admin queue, first page", () -> orders.search(queue, 0, 50)).total())
                .isGreaterThanOrEqualTo(ORDERS);
        timed("admin queue, page 1000", () -> orders.search(queue, 50_000, 50));
        timed("admin queue, sorted by total", () -> orders.search(search(TableQuery.of(null, "totalMinor,desc")), 0, 50));
        assertThat(timed("admin search for one buyer", () -> orders.search(
                search(TableQuery.of("buyer 4242", null)), 0, 50)).items()).isNotEmpty();
        assertThat(timed("seller queue, first page", () -> orders.sellerShipments("org_speed_7", null,
                TableQuery.NONE, 0, 50)).total()).isEqualTo(ORDERS / 20);
        assertThat(timed("seller search", () -> orders.sellerShipments("org_speed_7", null,
                TableQuery.of("buyer 4247", null), 0, 50)).items()).isNotEmpty();
    }

    private static OrderRepository.Search search(TableQuery table) {
        return new OrderRepository.Search(null, null, null, null, null, null, null, table);
    }

    private static <T> T timed(String what, Supplier<T> query) {
        long from = System.nanoTime();
        T result = query.get();
        Duration took = Duration.ofNanos(System.nanoTime() - from);
        assertThat(took).as(what).isLessThan(LIMIT);
        return result;
    }

    private void seed() {
        db.sql("""
                insert into customer_order (id, number, customer_id, currency, status, items_minor, shipping_minor,
                    tax_minor, discount_minor, total_minor, ship_to, placed_at, created_at, updated_at)
                select gen_random_uuid(), 'SP-' || n, :mark, 'USD', 'PLACED', n, 0, 0, 0, n,
                    jsonb_build_object('fullName', 'Buyer ' || n, 'city', 'Houston', 'state', 'TX'),
                    now() - n * interval '1 minute', now() - n * interval '1 minute', now()
                from generate_series(1, :orders) n
                """).param("mark", MARK).param("orders", ORDERS).update();
        db.sql("""
                insert into shipment (id, order_id, seq, seller_org_id, seller_name, fulfilment_type, delivery_method,
                    preferences, status, shipping_minor, created_at, updated_at)
                select gen_random_uuid(), id, 1, 'org_speed_' || (items_minor % 20), 'Speed store', 'SELLER_FULFILLED',
                    'CARRIER', '{}'::jsonb, 'PLACED', 0, created_at, updated_at
                from customer_order where customer_id = :mark
                """).param("mark", MARK).update();
        db.sql("""
                insert into order_line (id, shipment_id, order_id, line_no, variant_atin, title, quantity,
                    unit_price_minor, tax_minor)
                select gen_random_uuid(), s.id, s.order_id, 1, 'ATSPEED001', 'Shea butter', 1, o.items_minor, 0
                from shipment s join customer_order o on o.id = s.order_id where o.customer_id = :mark
                """).param("mark", MARK).update();
        db.sql("analyze customer_order").update();
        db.sql("analyze shipment").update();
    }

    @AfterEach
    void cleanUp() {
        db.sql("delete from order_line where order_id in (select id from customer_order where customer_id = :mark)")
                .param("mark", MARK).update();
        db.sql("delete from shipment where order_id in (select id from customer_order where customer_id = :mark)")
                .param("mark", MARK).update();
        db.sql("delete from customer_order where customer_id = :mark").param("mark", MARK).update();
    }
}
