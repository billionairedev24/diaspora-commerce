import unittest

import v1_orders_to_v2 as m

STORE, HOUSE = "cf16a2cb-0000-4000-8000-000000000001", "00000000-0000-0000-0000-00000000a710"
SELLERS = {STORE: {"orgId": "org_manupa", "name": "Manupa Stores", "pickupLocationId": "pp-manupa"},
           HOUSE: {"orgId": "org_afrotransact_retail", "name": "AfroTransact", "fulfilment": "RETAIL_1P"}}
BUYER = "6a9d85b6-0000-4000-8000-000000000001"


def order(**kw):
    base = {"id": "0e000000-0000-4000-8000-000000000001", "buyer_id": BUYER, "order_number": "QFJB771", "status": "confirmed",
            "subtotal_cents": 2000, "tax_cents": 165, "shipping_cost_cents": 599, "total_cents": 2564, "currency": "usd",
            "discount_cents": 200, "shipping_discount_cents": 0, "store_credit_applied_cents": 0, "recipient_name": "Ada Obi",
            "ship_line1": "1500 Marilla St", "ship_city": "Dallas", "ship_state_region": "tx", "ship_postal_code": "75201",
            "ship_country_code": "US", "ship_phone": "+12145550123", "placed_at": "2026-06-01T10:00:00+00:00",
            "created_at": "2026-06-01T10:00:00+00:00", "updated_at": "2026-06-02T10:00:00+00:00",
            "shipments": [{"id": "5b000000-0000-4000-8000-000000000001", "store_id": STORE, "shipping_cost_cents": 599,
                           "fulfillment_status": "delivered", "delivery_method": "ship", "tracking_number": "TRK1",
                           "delivered_at": "2026-06-03T10:00:00+00:00", "created_at": "2026-06-01T10:00:00+00:00",
                           "items": [{"id": "1e000000-0000-4000-8000-000000000001", "variant_id": "va000000-0000-4000-8000-000000000001",
                                      "product_title": "Jollof Seasoning", "variant_name": "Large", "image_url": "https://img/x.jpg",
                                      "quantity": 2, "unit_price_cents": 1000}]}],
            "payments": [{"id": "9a000000-0000-4000-8000-000000000001", "provider_payment_id": "pi_failed", "status": "requires_payment_method",
                          "amount_cents": 2564, "created_at": "2026-06-01T09:59:00+00:00", "refunds": []},
                         {"id": "9a000000-0000-4000-8000-000000000002", "provider_payment_id": "pi_123", "status": "succeeded",
                          "amount_cents": 2564, "created_at": "2026-06-01T10:00:00+00:00", "completed_at": "2026-06-01T10:00:05+00:00",
                          "refunds": [{"id": "4f000000-0000-4000-8000-000000000001", "amount_cents": 500, "stripe_refund_id": "re_1",
                                       "status": "succeeded", "reason": "damaged", "created_at": "2026-06-04T10:00:00+00:00",
                                       "succeeded_at": "2026-06-04T10:01:00+00:00"}]}]}
    base.update(kw)
    return base


def convert(row, taken=frozenset()):
    return m.convert(row, SELLERS, {BUYER}, set(taken))


class ConvertTest(unittest.TestCase):
    def test_a_delivered_paid_order_moves_whole(self):
        o = convert(order())
        self.assertEqual((o.number, o.status, o.currency, o.total_minor, o.discount_minor), ("QFJB771", "COMPLETED", "USD", 2564, 200))
        self.assertEqual(o.ship_to["state"], "TX")
        [s], [ln] = o.shipments, o.lines
        self.assertEqual((s.seller_org_id, s.fulfilment_type, s.delivery_method, s.status), ("org_manupa", "SELLER_FULFILLED", "SELLER_SHIPS", "DELIVERED"))
        self.assertEqual((ln.variant_atin, ln.title, ln.quantity, ln.unit_price_minor),
                         ("LEGACY-va000000-0000-4000-8000-000000000001", "Jollof Seasoning, Large", 2, 1000))
        p = o.payment
        self.assertEqual((p.id[-1], p.intent, p.status, p.captured_minor, p.refunded_minor), ("2", "pi_123", "CAPTURED", 2564, 500))

    def test_order_tax_and_discount_are_split_over_the_lines_and_add_up_exactly(self):
        row = order(subtotal_cents=3000, tax_cents=248, discount_cents=101, total_cents=3746)
        row["payments"][1]["amount_cents"] = 3746
        row["shipments"][0]["items"].append({"id": "1e000000-0000-4000-8000-000000000002", "variant_id": None, "product_title": "Shea",
                                             "quantity": 1, "unit_price_cents": 1000})
        o = convert(row)
        self.assertEqual([ln.tax_minor for ln in o.lines], [165, 83])  # 248 by value 2000:1000, the odd cent to the larger fraction
        self.assertEqual(sum(ln.discount_minor for ln in o.lines), 101)
        self.assertEqual((sum(ln.tax_minor for ln in o.lines), o.tax_minor), (248, 248))
        sql = "\n".join(m.order_statements([o]))
        self.assertIn(", 248, 101, 3746,", sql)
        self.assertIn("null, 'Jollof Seasoning, Large', 'https://img/x.jpg', 2, 1000, 165, 67,", sql)

    def test_a_shipment_discount_stays_on_its_own_lines(self):
        row = order(discount_cents=200)
        row["shipments"][0]["discount_cents"] = 200
        self.assertEqual([ln.discount_minor for ln in convert(row).lines], [200])

    def test_split_always_sums_to_the_total(self):
        for total, weights in ((100, [1, 1, 1]), (7, [5, 0, 5]), (0, [3, 4]), (1, [0, 0])):
            self.assertEqual(sum(m.split(total, weights)), total)

    def test_store_credit_stays_on_the_payment(self):
        row = order(store_credit_applied_cents=1000)
        row["payments"][1]["amount_cents"] = 1564
        p = convert(row).payment
        self.assertEqual((p.amount_minor, p.credit_minor, p.captured_minor), (2564, 1000, 2564))
        self.assertIn(", 1000) on conflict", "\n".join(m.payment_statements([convert(row)], "fee-1")))

    def test_long_v1_numbers_lose_the_ord_prefix(self):
        self.assertEqual(m.v2_number("ORD-1782427962304-3D515D"), "1782427962304-3D515D")
        self.assertIsNone(m.v2_number("ORD-17824279623040000-3D515DXX"))

    def test_status_follows_the_shipments(self):
        pend = order()
        pend["shipments"][0].update(fulfillment_status="pending", delivered_at=None)
        self.assertEqual(convert(pend).status, "PLACED")
        pickup = order()
        pickup["shipments"][0].update(fulfillment_status="picked_up", delivery_method="pickup")
        s = convert(pickup).shipments[0]
        self.assertEqual((s.status, s.delivery_method, s.pickup_location_id), ("DELIVERED", "PICKUP", "pp-manupa"))
        house = order()
        house["shipments"][0].update(store_id=HOUSE, fulfillment_status="out_for_delivery")
        s = convert(house).shipments[0]
        self.assertEqual((s.fulfilment_type, s.delivery_method, convert(house).status), ("RETAIL_1P", "AFROTRANSACT_DELIVERY", "IN_PROGRESS"))

    def test_what_cannot_move_is_skipped_with_its_reason(self):
        unpaid = order(payments=[order()["payments"][0]])
        cases = {
            "never paid": unpaid,
            "not in v2": order(buyer_id="someone-else"),
            "guest order": order(buyer_id=None, guest_email="g@example.com"),
            "has no v2 organisation": order(shipments=[dict(order()["shipments"][0], store_id="unknown")]),
            "has no v2 equivalent": order(shipments=[dict(order()["shipments"][0], fulfillment_status="teleported")]),
            "totals do not add up": order(total_cents=9999),
            "set pickupLocationId": order(shipments=[dict(order()["shipments"][0], store_id=HOUSE, delivery_method="pickup",
                                                          pickup_location={"name": "AfroTransact Pickup", "line1": "109 West 7th Street"})]),
        }
        for want, row in cases.items():
            r = convert(row)
            self.assertIsInstance(r, m.Skipped, want)
            self.assertIn(want, r.reason)
        self.assertIn("already used", convert(order(), taken={"QFJB771"}).reason)


if __name__ == "__main__":
    unittest.main()
