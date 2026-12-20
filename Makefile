# AfroTransact v2 — developer entry points. `make` or `make help` lists the targets.
SHELL := /usr/bin/env bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help

COMPOSE      := docker compose -f infra/local/docker-compose.yml
# The `name:` at the top of infra/local/docker-compose.yml: its volumes are afrotransact_<volume> (afrotransact_postgres-data ...).
COMPOSE_PROJECT := afrotransact
HELM         ?= $(shell command -v helm 2>/dev/null || echo $(HOME)/go/bin/helm)
KUBECONFORM  ?= $(shell command -v kubeconform 2>/dev/null || echo $(HOME)/go/bin/kubeconform)
GOLANGCI     ?= $(shell command -v golangci-lint 2>/dev/null || echo $(HOME)/go/bin/golangci-lint)
# Same versions as CI (.github/workflows/_go-service.yml): golangci-lint must be built with the repo's Go toolchain.
GO_TOOLCHAIN       := go1.27.5
GOLANGCI_VERSION   := v2.14.0
GO_MODULES   := $(sort $(wildcard go/services/*/go.mod) go/apps/*/go.mod go/pkg/go.mod)
HELM_CHARTS  := $(sort $(dir $(wildcard java/services/*/deploy/helm/Chart.yaml go/services/*/deploy/helm/Chart.yaml java/apps/*/deploy/helm/Chart.yaml go/apps/*/deploy/helm/Chart.yaml)))
ENVS         := dev uat prod
SERVICE      ?=
ENV          ?= dev
TOFU         ?= $(shell command -v tofu 2>/dev/null || echo $(HOME)/go/bin/tofu)
CONFTEST     ?= $(shell command -v conftest 2>/dev/null || echo $(HOME)/go/bin/conftest)

.PHONY: supply-chain-check help db-reset upup-infra down logs ps reset apps-up apps-down mobile docs-up secrets-check stripe-setup \
        java-verify go-verify verify tools dev-up dev-down dev-status dev-logs dev-restart web dev-links repair-orgs reindex-search \
        taxonomy-check category-tax-verify helm-lint gitops-render rules dashboards observability-check \
        env-check render tf-check security coverage smoke-carriers perf-k6 perf-k6-smoke perf-k6-profile perf-jmeter perf-ab perf-hey perf-wrk \
        web-dev web-build backlog tax-gate-sweep seed seed-test seed-check smoke smoke-test mobile-lan lan-env mobile-adb-reverse mobile-android-device \
        mobile-ios-device mobile-apk mobile-brand mobile-hero db-release-1 release-1-check go-monolith go-monolith-run go-monolith-image \
        status restart preflight core-db core-build core-run local-test

help: ## List targets
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z0-9_-]+:.*?## / {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ------------------------------------------------------------------------------------------------ local stack
up: ## Start EVERYTHING locally with ONE command and print all links. Release 1 (STACK=monolith, default): preflight, infra, the `core` database, afrotransact-core :8120 (old ports 8100-8115 too), afrotransact-go :8200, web apps, docs portal, mobile apps, demo data. STACK=services starts the 16+10 standalone services instead. Web apps are production builds (DEV=1 for Next dev servers, REBUILD=1 to rebuild everything), MOBILE_HOST=lan serves it on your Wi-Fi address for a phone, OBS=0 leaves out Grafana/Prometheus/Loki/Tempo, DRYRUN=1 prints the plan, SERVICES="geo identity" starts only the deployables holding them
	PROD=$(PROD) DEV=$(DEV) REBUILD=$(REBUILD) tools/dev/local.sh up $(SERVICES)

preflight: ## Check what make up needs (JDK 25, Go toolchain, Docker, free ports 8120 8100-8115 8200) with one actionable message per problem; starts nothing
	tools/dev/local.sh preflight $(SERVICES)

status: dev-status ## Health of core, afrotransact-go, the web apps and the infrastructure make up started

restart: dev-restart ## Rebuild and restart one process: make restart SERVICE=core | afrotransact-go (an old service name restarts the deployable that holds it)

local-test: ## Bash tests of tools/dev/local.sh (service mapping, preflight, core database provisioning with stubbed psql/docker, DRYRUN); no Docker needed
	bash tools/dev/test/test-local.sh

up-infra: ## Start only the full Docker infrastructure incl. observability (Grafana, Prometheus, Loki, Tempo; ~12 GB). Search engine: Meilisearch by default; SEARCH_PROVIDER=elasticsearch (env or .local/secrets.env) adds Elasticsearch, its exporter and Kibana instead
	@sp="$${SEARCH_PROVIDER:-$$(grep -s '^SEARCH_PROVIDER=' .local/secrets.env | tail -1 | cut -d= -f2)}"; sp="$${sp:-meilisearch}"; \
	if [ "$$sp" = elasticsearch ]; then \
	  echo "==> search engine: Elasticsearch"; $(COMPOSE) rm -sf meilisearch >/dev/null 2>&1 || true; $(COMPOSE) up -d; \
	else \
	  echo "==> search engine: Meilisearch"; \
	  $(COMPOSE) rm -sf elasticsearch elasticsearch-init elasticsearch-exporter kibana >/dev/null 2>&1 || true; \
	  $(COMPOSE) up -d $$($(COMPOSE) config --services | grep -v -E '^(elasticsearch|elasticsearch-init|elasticsearch-exporter|kibana)$$'); \
	fi
	@infra/local/wait-healthy.sh 600
	@echo "Grafana http://localhost:3200 · Kafka UI http://localhost:8090 · Search http://localhost:7700 (Meilisearch) or Kibana http://localhost:5601 (Elasticsearch) · Temporal http://localhost:8088 · Mailpit http://localhost:8025 · MinIO http://localhost:9001"

down: ## Stop everything make up started: core, afrotransact-go (or the old services), web apps, docs, mobile, infrastructure (keeps data; make reset wipes it)
	tools/dev/local.sh down
	$(COMPOSE) --profile apps down

logs: ## Follow logs: SERVICE=core | afrotransact-go | web-storefront | ... follows .local/logs/<name>.log (an old service name maps to core / afrotransact-go); no SERVICE or a container name follows the Docker containers
	@if [ -n "$(SERVICE)" ] && { [ -f .local/logs/$(SERVICE).log ] || [ "$(SERVICE)" = core ] || [ "$(SERVICE)" = afrotransact-go ]; }; then \
	  tools/dev/local.sh logs $(SERVICE); \
	else $(COMPOSE) --profile apps logs -f --tail=200 $(SERVICE); fi

ps: ## Show local stack containers and health
	$(COMPOSE) --profile apps ps -a

db-reset: ## DELETE every local database on YOUR Postgres (asks you to type wipe), recreate them empty, remove old jars and seed state; then make reset (Docker volumes), make up, make seed
	tools/dev/local.sh db-reset

reset: ## Stop the local stack and delete all its Docker volumes (databases, topics, indices, metrics), then check no afrotransact_* volume is left. Also run: rm -rf .local/bin .local/seed (docs/engineering/local-development.md, "Start fresh locally")
	tools/dev/local.sh down
	$(COMPOSE) --profile apps down -v --remove-orphans
	@# COMPOSE_PROJECT_NAME in your shell beats the `name:` of the compose file: remove the canonical project too.
	docker compose -p $(COMPOSE_PROJECT) -f infra/local/docker-compose.yml --profile apps down -v --remove-orphans
	@left="$$(docker volume ls --format '{{.Name}}' | grep -E '^$(COMPOSE_PROJECT)_' || true)"; \
	if [ -n "$$left" ]; then \
	  echo "$$left" | xargs docker volume rm >/dev/null 2>&1 || true; \
	  left="$$(docker volume ls --format '{{.Name}}' | grep -E '^$(COMPOSE_PROJECT)_' || true)"; \
	fi; \
	if [ -n "$$left" ]; then \
	  echo "reset: these volumes are still there (a container outside the project uses them?):" >&2; echo "$$left" >&2; \
	  echo "       stop that container, then: docker volume rm $$(echo $$left | tr '\n' ' ')" >&2; exit 1; \
	fi; \
	echo "reset: ok, 'docker volume ls | grep $(COMPOSE_PROJECT)' finds nothing ($(COMPOSE_PROJECT)_postgres-data is gone)"

apps-up: ## Build and start the containerised services too (compose profile "apps"; SERVICE=<name> for one)
	$(COMPOSE) --profile apps up -d --build $(SERVICE)

apps-down: ## Stop only the containerised services
	$(COMPOSE) --profile apps stop catalog search log-shipper

# ------------------------------------------------------------------------------------------------ build / test
core-db: ## Release 1: create the single `core` database with one schema + role per Java module (idempotent; make up does it; uses the SAME Postgres as make up: yours on :5432 or the Docker one, PG_SUPERUSER/PGPASSWORD, PG_EXTERNAL=0|1)
	bash tools/release/core-db.sh

WITH_JDK25 = jh="$${JAVA_HOME:-}"; \
	java_major() { m=$$("$$1/bin/java" -version 2>&1 | awk -F'"' '/version/ {split($$2, v, "."); print v[1]; exit}'); case "$$m" in ''|*[!0-9]*) echo 0 ;; *) echo "$$m" ;; esac; }; \
	if [ -z "$$jh" ] || [ ! -x "$$jh/bin/java" ] || [ "$$(java_major "$$jh")" -lt 25 ]; then \
		if [ -x /usr/libexec/java_home ] && cand=$$(/usr/libexec/java_home -v 25+ 2>/dev/null) && [ -x "$$cand/bin/java" ] && [ "$$(java_major "$$cand")" -ge 25 ]; then \
			jh="$$cand"; \
		else \
			for cand in /opt/homebrew/opt/openjdk@25 /usr/local/opt/openjdk@25 /usr/lib/jvm/java-25-openjdk* /usr/lib/jvm/*25* "$$HOME"/.sdkman/candidates/java/25*; do \
				if [ -x "$$cand/bin/java" ] && [ "$$(java_major "$$cand")" -ge 25 ]; then jh="$$cand"; break; fi; \
			done; \
		fi; \
	fi; \
	if [ -n "$$jh" ]; then export JAVA_HOME="$$jh" PATH="$$jh/bin:$$PATH"; fi

core-build: ## Release 1: build afrotransact-core (every Java module in one jar; CORE_MVN_ARGS=-DnoAi leaves ai-gateway and mcp-server out)
	@$(WITH_JDK25); cd java && ./mvnw -B -q -pl apps/core -am -DskipTests $(CORE_MVN_ARGS) package

core-run: ## Release 1, advanced: run afrotransact-core in the foreground against the running infra (make up-infra first; provisions the database, builds when stale, REBUILD=1) on :8120, old ports 8100-8115 too. make up does all of this (docs/runbooks/release-1-local.md)
	bash tools/release/core-run.sh

java-verify: ## Java: checkstyle + unit + ArchUnit + Testcontainers ITs for the whole reactor
	@$(WITH_JDK25); cd java && ./mvnw -B verify

tools: ## Install golangci-lint $(GOLANGCI_VERSION) built with $(GO_TOOLCHAIN) (the version CI uses) into ~/go/bin
	GOTOOLCHAIN=$(GO_TOOLCHAIN) go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_VERSION)
	@$(HOME)/go/bin/golangci-lint version

go-verify: ## Go: vet, test and golangci-lint for go/pkg and every go/services/* module
	@set -e; lint=1; \
	if [ ! -x "$(GOLANGCI)" ]; then lint=0; echo "golangci-lint not found (PATH or ~/go/bin): lint skipped — run 'make tools'"; \
	elif ! "$(GOLANGCI)" version 2>/dev/null | grep -q "built with $(GO_TOOLCHAIN)"; then lint=0; \
	  echo "$(GOLANGCI) is not built with $(GO_TOOLCHAIN) ($$("$(GOLANGCI)" version 2>/dev/null | head -1)): lint skipped — run 'make tools'"; fi; \
	for mod in $(GO_MODULES); do \
	  dir=$$(dirname $$mod); echo "==> $$dir"; \
	  ( cd $$dir && go vet ./... && go test ./... ); \
	  if [ $$lint = 1 ]; then ( cd $$dir && "$(GOLANGCI)" run --config $(CURDIR)/go/.golangci.yml ./... ); fi; \
	done

go-monolith: ## Release 1: build the single Go deployable go/bin/afrotransact-go (all Go modules in one process, ADR 0011)
	mkdir -p go/bin && cd go/apps/afrotransact-go && go build -ldflags="-s -w" -o $(CURDIR)/go/bin/afrotransact-go ./cmd/afrotransact-go

go-monolith-run: go-monolith ## Release 1, advanced: run afrotransact-go by hand on :8250 (make up serves it on :8200; env names: docs/runbooks/release-1-local.md; every module also builds alone from go/services/<svc>/cmd)
	APP_ENV=$${APP_ENV:-local} go/bin/afrotransact-go

go-monolith-image: ## Release 1: build the afrotransact-go container image (go/Dockerfile.afrotransact-go, context go/)
	docker build -f go/Dockerfile.afrotransact-go -t afrotransact-go:dev go

verify: java-verify go-verify helm-lint ## Everything CI runs for back-end + deploy

.PHONY: template-gallery
template-gallery: ## Notifications: render every seeded template into build/template-gallery/index.html (Docker, or ARGS=--dsn=…)
	cd go/services/notifications && GOWORK=off go run ./cmd/template-gallery --out $(CURDIR)/build/template-gallery/index.html $(ARGS)

# ------------------------------------------------------------------------------------------------ deploy
helm-lint: ## Helm: dependency build + lint + template every chart for every env (+ platform-values) + kubeconform
	@set -e; for chart in $(HELM_CHARTS); do \
	  echo "==> $$chart"; \
	  $(HELM) dependency build $$chart >/dev/null; \
	  for env in $(ENVS); do \
	    $(HELM) lint $$chart -f $$chart/values-$$env.yaml -f infra/argocd/envs/$$env/platform-values.yaml >/dev/null; \
	    $(HELM) template x $$chart -n afrotransact-$$env -f $$chart/values.yaml -f $$chart/values-$$env.yaml \
	      -f infra/argocd/envs/$$env/platform-values.yaml \
	      | $(KUBECONFORM) -strict -summary -ignore-missing-schemas -kubernetes-version 1.33.0 | sed "s/^/   [$$env] /"; \
	  done; \
	done
	@$(MAKE) --no-print-directory launch-set-check gitops-render observability-check

launch-set-check: ## Argo CD: list the Applications each env produces (release-1: the two deployables, their modules, the per-service Applications scaled to 0); fail if uat/prod differ from the 21-service launch set or release-1.yaml and cutover.services disagree
	python3 infra/argocd/scripts/check_launch_set.py

db-release-1: ## Local: create core / go with one schema + role per module on the running compose Postgres (idempotent; a fresh volume does it by itself), then verify
	$(COMPOSE) exec -T -e PASSWORD_MODE=name -e ROLE_SUFFIX= -e CONN_LIMITS=false -e EXTRA_CORE_MODULES=retail:3,delivery_runs:3 -e PGUSER=postgres -e PGPASSWORD=postgres postgres bash /release-1/release-1-bootstrap.sh

release-1-check: ## Release 1 delivery files, offline: workflows generated, launch set vs cutover, pools vs SQL, route-diff tests, chart env sync, UPSTREAM wiring (no old ports or per-service hosts in uat/prod, edge exposure), PARITY of the monolith with the per-service world, shellcheck, action pins
	python3 tools/ci/gen_workflows.py --check
	python3 tools/ci/check_action_pins.py
	python3 infra/argocd/scripts/check_launch_set.py
	python3 tools/release/check_delivery.py
	python3 tools/release/test_route_diff.py
	python3 tools/release/test_image_verdict.py
	python3 tools/release/chart_env_sync.py
	python3 tools/release/test_upstreams.py
	python3 tools/release/upstreams.py
	python3 tools/release/test_parity.py
	python3 tools/release/test_reverse_parity.py
	python3 tools/release/test_capacity.py
	python3 tools/release/check_capacity.py
	python3 tools/release/test_merge_backlog.py
	tools/release/uat-env.sh drift
	bash tools/release/test_uat_env.sh
	bash tools/release/test_sync.sh
	python3 tools/release/parity.py
	shellcheck -S warning infra/ops/postgres/release-1-bootstrap.sh infra/local/postgres/20-release-1.sh tools/ci/core_ci_db.sh \
	  tools/release/core-db.sh tools/release/core-run.sh tools/dev/test/test-local.sh
	bash tools/dev/test/test-local.sh
	bash tools/ovh/test/secrets-multiline.test.sh

gitops-render: ## Argo CD: emulate the ApplicationSets per env, render each app and kubeconform it (incl. CRDs)
	python3 infra/argocd/scripts/render_apps.py

rules: ## Regenerate SLO rule files + PrometheusRule CRs from infra/observability/rules
	python3 infra/observability/scripts/generate_rules.py

dashboards: ## Regenerate Grafana dashboards (JSON + Kubernetes ConfigMaps)
	python3 infra/observability/scripts/generate_dashboards.py

observability-check: ## Check generated rules are fresh, promtool-check rules, validate dashboards JSON
	python3 infra/observability/scripts/generate_rules.py --check
	python3 infra/observability/scripts/check_monolith_series.py
	@for f in infra/observability/grafana/dashboards/*.json; do python3 -m json.tool $$f >/dev/null || { echo "invalid JSON: $$f"; exit 1; }; done
	@if command -v promtool >/dev/null; then promtool check rules infra/observability/rules/*.yaml; \
	elif command -v docker >/dev/null; then docker run --rm --entrypoint /bin/sh -v $(CURDIR)/infra/observability:/obs:ro prom/prometheus:v3.6.0 -c 'promtool check rules /obs/rules/*.yaml'; \
	else echo "promtool not available — rule syntax check skipped"; fi

# ------------------------------------------------------------------------------------------------ environments (S188)
env-check: ## Environment guards: no hard-coded hosts, profiles + docs pages + trace sampling + sizing per env
	python3 tools/ci/check_env_urls.py
	python3 tools/ci/env_hosts.py check
	python3 tools/ci/check_env_config.py
	python3 tools/ci/check_security_off.py
	python3 tools/ci/check_webhook_routes.py

render: ## Render one service as Argo CD would for an env: make render SERVICE=cart ENV=uat
	@[ -n "$(SERVICE)" ] || { echo "usage: make render SERVICE=<service> [ENV=dev|uat|prod]"; exit 2; }
	@chart=""; for d in java/services/$(SERVICE)/deploy/helm go/services/$(SERVICE)/deploy/helm; do \
	  [ -d "$$d" ] && chart="$$d"; done; \
	[ -n "$$chart" ] || { echo "no chart for $(SERVICE)"; exit 2; }; \
	$(HELM) dependency build $$chart >/dev/null && \
	$(HELM) template $(SERVICE) $$chart -n afrotransact-$(ENV) -f $$chart/values.yaml -f $$chart/values-$(ENV).yaml \
	  -f infra/argocd/envs/$(ENV)/platform-values.yaml

# ------------------------------------------------------------------------------------------------ infra / security
tf-check: ## OpenTofu: fmt, module interface drift, conftest policy unit tests (validate needs providers: see infra/tofu/README.md)
	$(TOFU) fmt -check -recursive infra/tofu infra/cloudflare
	bash infra/tofu/scripts/sync-interface.sh --check
	$(CONFTEST) verify --policy infra/policy/tofu

supply-chain-check: ## Go toolchain pins agree, third-party actions SHA-pinned, security ignores not expired (also CI job `supply-chain`)
	python3 tools/ci/check_go_pins.py
	python3 tools/ci/check_action_pins.py
	python3 tools/security/check_ignores.py

security: supply-chain-check ## Local security scans that work offline-first: pins/ignores, gitleaks, Semgrep rules, govulncheck, Trivy (if installed)
	@if command -v gitleaks >/dev/null || [ -x $(HOME)/go/bin/gitleaks ]; then \
	  $$(command -v gitleaks || echo $(HOME)/go/bin/gitleaks) dir . --config .gitleaks.toml --redact --no-banner; \
	else echo "gitleaks not installed - skipped"; fi
	@if command -v semgrep >/dev/null; then tools/security/run_semgrep.sh; else echo "semgrep not installed - skipped"; fi
	@if command -v govulncheck >/dev/null || [ -x $(HOME)/go/bin/govulncheck ]; then tools/security/govulncheck.sh; \
	else echo "govulncheck not installed - skipped"; fi
	@if command -v trivy >/dev/null; then trivy fs --config trivy.yaml --severity CRITICAL,HIGH . && \
	  trivy config --config trivy.yaml --severity CRITICAL,HIGH infra; else echo "trivy not installed - skipped"; fi

coverage: ## Coverage summary + gate (SERVICE=<name> for one; Go modules are tested first with -short)
	tools/quality/coverage_report.sh --run-go $(if $(SERVICE),--service $(SERVICE),)

smoke-carriers: ## Carrier sandbox smoke against a running carrier-gateway (CARRIER_GATEWAY_URL, default localhost:8200/modules/carrier-gateway: afrotransact-go)
	tools/smoke/carriers.sh

SCENARIO ?= smoke

perf-k6: ## k6 load test (SCENARIO=smoke|gateway-readonly|search; K6_VUS, K6_DURATION, see tools/perf/README.md)
	tools/perf/run-k6.sh $(SCENARIO)

perf-k6-smoke: ## k6 quick health smoke (~15s, 5 VUs)
	tools/perf/run-k6.sh smoke

perf-k6-profile: ## k6 shopper journey under a load profile (PROFILE=smoke|load|stress|spike|soak|breakpoint; K6_VUS = peak users)
	K6_PROFILE=$(PROFILE) tools/perf/run-k6.sh journey

perf-jmeter: ## Apache JMeter shopper journey (JM_THREADS, JM_RAMP, JM_DURATION; report in tools/perf/results)
	tools/perf/run-jmeter.sh

perf-ab: ## Apache Bench on gateway home + search (PERF_AB_REQUESTS, PERF_AB_CONCURRENCY)
	tools/perf/run-ab.sh

perf-hey: ## hey load generator on gateway + search
	tools/perf/run-hey.sh

perf-wrk: ## wrk on gateway healthz + search (WRK_THREADS, WRK_CONNECTIONS, WRK_DURATION)
	tools/perf/run-wrk.sh

# ------------------------------------------------------------------------------------------------ web / misc
dev-up: ## Same as make up (everything: infra, core, afrotransact-go, the 3 web apps, docs portal and the 2 Expo apps, then all links; STACK=services for the old per-service processes; SERVICES=… subset, PROD=1, WEB=0, DOCS=0, STORYBOOK=0, MOBILE=0)
	PROD=$(PROD) DEV=$(DEV) REBUILD=$(REBUILD) tools/dev/local.sh up $(SERVICES)

stripe-setup: ## Check your Stripe TEST account: keys, Connect and the seller account settings (plans are synced by the seller service)
	python3 tools/dev/stripe_setup.py

secrets-check: ## Which secrets/provider keys each app needs and which you set in .local/secrets.env (masked; fails only on required-but-missing)
	python3 tools/dev/secrets_check.py $(if $(SERVICE),--app $(SERVICE),) $(if $(SECRETS_FILE),--file $(SECRETS_FILE),)

dev-down: ## Stop what dev-up started (keeps data)
	tools/dev/local.sh down

dev-status: ## Health of core, afrotransact-go (or the services), web apps and infra started by make up
	tools/dev/local.sh status

dev-logs: ## Follow one process's log: make dev-logs SERVICE=core (afrotransact-go, web-storefront, ...; an old service name maps to core / afrotransact-go)
	tools/dev/local.sh logs $(SERVICE)

web: ## Restart ONLY the web apps (storefront, seller center, staff console): rebuilds if web/ changed (REBUILD=1 forces, DEV=1 dev servers); APPS="storefront" for one
	tools/dev/local.sh web $(APPS)

dev-restart: ## Rebuild and restart one process: make dev-restart SERVICE=core | afrotransact-go (an old service name restarts the deployable that holds it; STACK=services restarts the single service)
	tools/dev/local.sh restart $(SERVICE)

repair-orgs: ## Identity re-syncs every approved seller/provider organisation (status, owners) from the seller service now
	tools/dev/local.sh repair-orgs

reindex-search: ## Rebuild the product search index from catalog, offers and inventory (after switching SEARCH_PROVIDER, make reset, or expired topics; idempotent): make reindex-search [ARGS="--dry-run"]
	tools/dev/local.sh reindex $(ARGS)

mobile: ## Only the Expo apps against the running stack: customer :8081, driver :8082 (MOBILE_MOCKS=1 for in-app mocks; a phone needs the stack in LAN mode: make mobile-lan)
	tools/dev/local.sh mobile

mobile-lan: ## LAN mode: everything (sign-in included) on this Mac's Wi-Fi address for a phone on the same network; prints exp:// links + QR codes (MOBILE_HOST=<ip> to pick the address)
	MOBILE_HOST=$${MOBILE_HOST:-lan} PROD=$(PROD) DEV=$(DEV) REBUILD=$(REBUILD) tools/dev/local.sh up $(SERVICES)

lan-env: ## Print the addresses the stack would advertise for MOBILE_HOST (dry run): make lan-env MOBILE_HOST=lan
	tools/dev/local.sh lan-env

mobile-adb-reverse: ## Android phone/emulator over USB in localhost mode: adb reverse the stack's ports
	tools/dev/local.sh adb-reverse

mobile-android-device: ## Build + install the development build on a USB Android phone: make mobile-android-device APP=customer|driver
	tools/dev/local.sh device android $(or $(APP),customer)

mobile-apk: ## Standalone Android app (no Metro, no cable) talking to this Mac's stack over Wi-Fi; run the stack with make mobile-lan: make mobile-apk APP=customer|driver
	tools/dev/local.sh apk $(or $(APP),customer)

mobile-ios-device: ## Build + install the development build on a USB iPhone (Xcode, signing team): make mobile-ios-device APP=customer|driver
	tools/dev/local.sh device ios $(or $(APP),customer)

mobile-brand: ## Regenerate the apps' launcher icons, splash mark and favicon from design/assets/logo-mark.svg
	pnpm --filter @afrotransact/customer-app brand
	pnpm --filter @afrotransact/driver-app brand

mobile-hero: ## Download free-licensed welcome photos (+ a driver clip) from Pexels (PEXELS_API_KEY; ARGS="--dry-run" / "--remove")
	python3 tools/seed/mobile_hero.py $(ARGS)

docs-up: ## Only the developer portal (Docusaurus :3100) and Storybook (:6006), next free port when taken
	tools/dev/local.sh docs

dev-links: ## Print every local URL (apps, docs portal, MCP, mobile, API docs, infra) of what dev-up started
	tools/dev/local.sh links

seed: ## Demo data via the services' APIs: sellers, products with real photos, offers, stock, home content, pre-orders (ARGS="--only products")
	tools/dev/local.sh seed $(ARGS)

seed-test: ## Unit tests of the demo-data seeder (tools/seed/tests, Python stdlib unittest)
	python3 -m unittest discover -s tools/seed/tests -t tools/seed

seed-check: ## Offline, read-only: every demo product against the catalog's recorded schemas and publish gate (tools/seed/testdata)
	python3 tools/seed/gen_testdata.py --check
	python3 tools/seed/seed_check.py $(ARGS)

migrate-v1-up: ## Old AfroTransact (v1, V1_DIR=~/workspace/afrot/refined) beside v2 for the users migration: PostgreSQL :5433 and Keycloak :8180. FULL=1 starts the whole v1 backend (then its web app on :3001)
	tools/migrate/v1-local.sh $(if $(FULL),full,up)

migrate-v1-down: ## Stop the local v1 stack (keeps its data)
	tools/migrate/v1-local.sh down

migrate-rehearse: ## v1 -> v2 migration on this machine: seed v1 test users and order history; import users (addresses verified with Google), orders with payments and refunds, reviews; each twice, verified; sign in to v2 as each (ARGS=--no-seed for a restored UAT copy). Needs make migrate-v1-up and make up
	tools/migrate/rehearse.sh $(ARGS)

migrate-console: ## The v1 -> v2 migration in your browser (127.0.0.1 only, Go: tools/migrate): connect each database on its own (details in memory only, never stored), then Users, Sellers, Orders, Reviews with preview, typed confirmation, verify, undo. For local, UAT and prod
	cd tools/migrate && go run ./cmd/migrate

migrate-clean: ## Remove the rehearsal's test users and MIGT- orders (with payments, refunds, reviews) from local v1 and v2, so a run moves only real v1 data
	tools/migrate/clean.sh

migrate-undo: ## Also remove from local v2 everything the v1 imports wrote (accounts, addresses, orders, payments, reviews); v1 untouched
	tools/migrate/clean.sh --imported

migrate-test: ## Unit tests of the v1 -> v2 migration program (tools/migrate, Go; no stack needed)
	cd tools/migrate && go test ./...

smoke: ## Proof the running stack works: one PASS/FAIL line per check (health, catalogue, photos, search, cart, tax, checkout, apps, orders, metrics). STACK=services too; SMOKE_CHECKOUT=0 skips the checkout
	tools/smoke/release1.sh

smoke-test: ## The smoke script against a fake stack (no stack needed)
	python3 -m unittest discover -s tools/smoke -p 'test_release1.py'

web-dev: ## Web apps on mock data (no back end needed): storefront :3000, seller center :3010, staff console :3002
	@command -v pnpm >/dev/null || { echo "pnpm not installed (corepack enable)"; exit 1; }
	pnpm --parallel --filter storefront --filter seller-center --filter staff-console run dev:mocks

web-build: ## Build the web apps (pnpm -C web build); skipped if web/ or pnpm is missing
	@if ! command -v pnpm >/dev/null; then echo "pnpm not installed — skipped"; \
	elif [ -f web/package.json ]; then pnpm -C web build; \
	elif [ -d web/apps ]; then pnpm -r --filter "./web/apps/**" build; \
	else echo "web/ not present — skipped"; fi

CATALOG_URL ?= http://localhost:8101
tax-gate-sweep: ## (core serves :8101) Repair now: close every live listing tax-returns does not resolve, reopen resolved ones (catalog POST /v1/tax-gate/sweep; local security is off, else set TOKEN=<staff token with tax:classify-admin>)
	@curl -fsS -X POST $(if $(TOKEN),-H "Authorization: Bearer $(TOKEN)") "$(CATALOG_URL)/v1/tax-gate/sweep" | python3 -m json.tool

backlog: ## List backlog stories and their status
	python3 tools/backlog/mark.py --list

CATALOG_IT ?= 1
category-tax-verify: ## End-to-end category tax matrix (74 categories, 105 rows: gate, resolve, Texas quote, order snapshot); writes docs/engineering/category-tax-verification.md. CATALOG_IT=0 skips catalog's Docker IT
	$(MAKE) taxonomy-check
	cd java && ./mvnw -B -pl services/tax-returns test -Dtest='DecisionCasesTest,CategoryTaxMatrixTest' -Dsurefire.failIfNoSpecifiedTests=false
	cd java && ./mvnw -B -pl services/orders test -Dtest=CategoryTaxMatrixTest -Dsurefire.failIfNoSpecifiedTests=false
	cd java && ./mvnw -B -pl services/catalog test -Dtest=LocalDatasetTaxResolverGoldenTest -Dsurefire.failIfNoSpecifiedTests=false
	@if [ "$(CATALOG_IT)" = "1" ]; then cd java && ./mvnw -B -pl services/catalog verify -Dit.test=CategoryTaxMatrixIT -Dtest=LocalDatasetTaxResolverGoldenTest -Dsurefire.failIfNoSpecifiedTests=false; else echo "CATALOG_IT=0: using the catalog matrix result of an earlier run"; fi
	python3 tools/taxonomy/verification_report.py

taxonomy-check: ## Category tax map: regenerate-check, validate (13/73/105) and run the reference evaluator tests; the catalog schema resource and the catalog baseline initial data (V1_1)
	python3 tools/seed/catalog_taxonomy.py --check
	python3 tools/taxonomy/gen_catalog_baseline.py --check
	python3 tools/taxonomy/build_map.py --check
	python3 tools/taxonomy/decision_cases.py --check
	python3 -I -m unittest discover -s tools/taxonomy/tests
