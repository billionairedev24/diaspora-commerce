"""The seeder must never write demo data to production or UAT, whatever the environment says."""
from __future__ import annotations

import unittest

import seed
from tests import helpers  # noqa: F401  (puts tools/seed on sys.path)


class TargetGuard(unittest.TestCase):
    def test_a_plain_local_stack_is_allowed(self) -> None:
        self.assertIsNone(seed.target_problem({}))
        self.assertIsNone(seed.target_problem({"APP_ENV": "local", "CATALOG_URL": "http://localhost:8101",
                                               "AUTH_ISSUER_URL": "http://127.0.0.1:8100"}))
        self.assertIsNone(seed.target_problem({"APP_ENV": "dev", "MEDIA_URL": "http://host.docker.internal:8200"}))

    def test_production_and_uat_names_are_refused_in_any_spelling(self) -> None:
        for name in ("APP_ENV", "ENVIRONMENT", "DEPLOY_ENV", "SPRING_PROFILES_ACTIVE", "ENV"):
            for value in ("prod", "PROD", " Production ", "uat", "staging", "trial", "Trial", "local,prod", "prod, uat"):
                with self.subTest(name=name, value=value):
                    self.assertIsNotNone(seed.target_problem({name: value}))

    def test_production_hosts_are_refused_even_with_the_remote_flag(self) -> None:
        for url in ("https://api.afrotransact.com", "https://auth.afrotransact.com", "https://afrotransact.com",
                    "https://afrotransact.com/x", "https://api-uat.afrotransact.com", "https://catalog.afrotransact.com:443",
                    "https://API.AFROTRANSACT.COM.", "https://user:pw@api.afrotransact.com"):
            with self.subTest(url=url):
                problem = seed.target_problem({"CATALOG_URL": url, "SEED_ALLOW_REMOTE": "1"})
                self.assertIsNotNone(problem)
                self.assertIn("production", problem)

    def test_a_lookalike_cannot_pass_for_localhost(self) -> None:
        for url in ("https://localhost.attacker.example", "https://api.afrotransact.com/localhost",
                    "https://x.example/?h=127.0.0.1", "http://127.0.0.1.nip.io"):
            with self.subTest(url=url):
                self.assertIsNotNone(seed.target_problem({"SELLER_URL": url}))

    def test_other_remote_hosts_need_the_explicit_flag(self) -> None:
        env = {"CATALOG_URL": "https://api-dev.afrotransact.com", "ORDERS_URL": "https://auth-dev.afrotransact.com"}
        self.assertIn("SEED_ALLOW_REMOTE", seed.target_problem(env))
        self.assertIsNone(seed.target_problem({**env, "SEED_ALLOW_REMOTE": "1"}))
        # the trial runs the prod profile: demo data is refused even with the flag
        self.assertIsNotNone(seed.target_problem({"CATALOG_URL": "https://api-test.afrotransact.com", "SEED_ALLOW_REMOTE": "1"}))
        self.assertIn("SEED_ALLOW_REMOTE", seed.target_problem({"CATALOG_URL": "https://staging.example.org"}))

    def test_an_unreadable_url_stops_the_run(self) -> None:
        self.assertIn("not a valid URL", seed.target_problem({"CATALOG_URL": "http://"}))

    def test_guard_exits_before_any_step_runs(self) -> None:
        import os
        from unittest import mock

        with mock.patch.dict(os.environ, {"APP_ENV": "prod"}, clear=False):
            with self.assertRaises(SystemExit) as ctx:
                seed.guard_not_production()
        self.assertIn("refusing", str(ctx.exception))

    def test_uat_needs_both_the_target_and_the_confirmation(self) -> None:
        url = {"CATALOG_URL": "http://localhost:8120/modules/catalog", "AUTH_ISSUER_URL": "https://auth-uat.afrotransact.com"}
        self.assertIsNotNone(seed.target_problem(url))
        self.assertIn("SEED_CONFIRM", seed.target_problem({**url, "SEED_TARGET": "uat"}))
        self.assertIn("SEED_CONFIRM", seed.target_problem({**url, "SEED_TARGET": "uat", "SEED_CONFIRM": "yes"}))
        ok = {**url, "SEED_TARGET": "UAT", "SEED_CONFIRM": seed.UAT_CONFIRM, "APP_ENV": "uat", "SEED_ALLOW_REMOTE": "1"}
        self.assertIsNone(seed.target_problem(ok))

    def test_the_uat_opt_in_never_opens_production_or_the_trial(self) -> None:
        opt = {"SEED_TARGET": "uat", "SEED_CONFIRM": seed.UAT_CONFIRM, "SEED_ALLOW_REMOTE": "1"}
        for env in ({"APP_ENV": "prod"}, {"ENVIRONMENT": "uat,prod"}, {"ENV": "trial"},
                    {"CATALOG_URL": "https://api.afrotransact.com"}, {"AUTH_ISSUER_URL": "https://auth.afrotransact.com"},
                    {"CATALOG_URL": "https://api-test.afrotransact.com"}, {"CATALOG_URL": "https://afrotransact.com"},
                    {"CATALOG_URL": "https://uat.afrotransact.com.attacker.example"}):
            with self.subTest(env=env):
                self.assertIsNotNone(seed.target_problem({**opt, **env}))
        for target in ("prod", "production", "trial"):
            with self.subTest(target=target):
                self.assertIsNotNone(seed.target_problem({"SEED_TARGET": target, "SEED_CONFIRM": seed.UAT_CONFIRM}))

    def test_uat_runs_only_the_catalogue_steps(self) -> None:
        import os
        from unittest import mock

        opt = {"SEED_TARGET": "uat", "SEED_CONFIRM": seed.UAT_CONFIRM}
        for argv in (["--only", "ops"], ["--only", "users"], ["--only", "products,preorders"], ["--if-empty"]):
            with self.subTest(argv=argv), mock.patch.dict(os.environ, opt, clear=False):
                with self.assertRaises(SystemExit) as ctx:
                    seed.main(argv)
                self.assertEqual(ctx.exception.code, 2)
        self.assertNotIn("ops", seed.UAT_STEPS)
        self.assertNotIn("users", seed.UAT_STEPS)

    def test_a_failed_token_stops_a_uat_run(self) -> None:
        from unittest import mock

        from seedlib.auth import TokenProvider

        tp = TokenProvider({"SEED_TARGET": "uat", "SEED_CLIENT_ID": "uat-seeder", "SEED_CLIENT_SECRET": "x",
                            "AUTH_TOKEN_URL": "http://127.0.0.1:9/oauth2/token"}, log=lambda m: None)
        with mock.patch.object(TokenProvider, "_fetch", side_effect=ValueError("token endpoint answered 403")):
            with self.assertRaises(SystemExit) as ctx:
                tp()
        self.assertIn("stopping", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
