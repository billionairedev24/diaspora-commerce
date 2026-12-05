import unittest

import v1_reviews_to_v2 as m

STORE = "cf16a2cb-0000-4000-8000-000000000001"
SELLERS = {STORE: {"orgId": "org_manupa", "name": "Manupa Stores"}}
CATALOG = {"org_manupa": [{"id": "pp000000-0000-4000-8000-000000000001", "atin": "ATBASMATI1", "title": "Basmati Rice", "org": "org_manupa"},
                          {"id": "pp000000-0000-4000-8000-000000000002", "atin": "ATPLANTN01", "title": "Plantain Chips", "org": "org_manupa"},
                          {"id": "pp000000-0000-4000-8000-000000000003", "atin": "ATPLANTN02", "title": "Plantain chips!", "org": "org_manupa"}]}
CUSTOMER = "6a9d85b6-0000-4000-8000-000000000001"


def review(**kw):
    base = {"id": "rv000000-0000-4000-8000-000000000001", "product_id": "v1p-1", "user_id": CUSTOMER, "rating": 5,
            "title": "Tastes like home", "body": "Well packed.", "created_at": "2026-06-05T10:00:00+00:00",
            "seller_reply": "Thank you!", "seller_reply_at": "2026-06-06T10:00:00+00:00", "product_title": "  basmati RICE ",
            "store_id": STORE, "orders": ["0e000000-0000-4000-8000-000000000001"]}
    base.update(kw)
    return base


PEOPLE = {CUSTOMER: {"first": "Kemi", "last": "shopper"}}
ORDERS = {"0e000000-0000-4000-8000-000000000001": {"id": "0e000000-0000-4000-8000-000000000001", "number": "QFJB771"}}


class ReviewTest(unittest.TestCase):
    def test_matches_by_seller_and_title_ignoring_case_spacing_and_punctuation(self):
        pmap = m.build_map([review()], SELLERS, CATALOG, {})
        self.assertEqual((pmap["v1p-1"]["match"], pmap["v1p-1"]["atin"]), ("title", "ATBASMATI1"))

    def test_two_v2_products_with_the_same_title_need_a_person(self):
        pmap = m.build_map([review(product_title="Plantain Chips")], SELLERS, CATALOG, {})
        self.assertTrue(pmap["v1p-1"]["match"].startswith("ambiguous"))
        self.assertEqual(len(pmap["v1p-1"]["candidates"]), 2)
        hand = m.build_map([review(product_title="Plantain Chips")], SELLERS, CATALOG, {"v1p-1": {"productId": "pp000000-0000-4000-8000-000000000003"}})
        self.assertEqual((hand["v1p-1"]["match"], hand["v1p-1"]["atin"]), ("by hand", "ATPLANTN02"))

    def test_a_matched_review_lands_published_with_the_reply_and_rebuilds_the_rating(self):
        pmap = m.build_map([review()], SELLERS, CATALOG, {})
        v = m.convert(review(), pmap, PEOPLE, ORDERS, {"org_manupa": "Manupa Stores"}, set())
        self.assertEqual((v.reviewer_name, v.order_number, v.reply_by, v.atin), ("Kemi S.", "QFJB771", "Manupa Stores", "ATBASMATI1"))
        sql = "\n".join(m.statements([v]))
        self.assertIn("'PUBLISHED'", sql)
        self.assertIn("on conflict do nothing", sql)
        self.assertIn("insert into product_rating", sql)
        self.assertIn("round(sum(rating)::numeric / count(*), 2)", sql)

    def test_what_cannot_land_waits_with_its_reason(self):
        pmap = m.build_map([review(), review(product_id="v1p-2", product_title="Gone")], SELLERS, CATALOG, {})
        waits = {
            "not matched": m.convert(review(product_id="v1p-2"), pmap, PEOPLE, ORDERS, {}, set()),
            "not in v2": m.convert(review(user_id="nobody"), pmap, PEOPLE, ORDERS, {}, set()),
            "no imported order": m.convert(review(orders=["other"]), pmap, PEOPLE, ORDERS, {}, set()),
            "already reviewed": m.convert(review(), pmap, PEOPLE, ORDERS, {}, {("pp000000-0000-4000-8000-000000000001", CUSTOMER)}),
        }
        for want, w in waits.items():
            self.assertIsInstance(w, m.Waiting, want)
            self.assertIn(want, w.reason)


if __name__ == "__main__":
    unittest.main()
