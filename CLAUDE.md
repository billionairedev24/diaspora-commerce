# diaspora-commerce — engineering conventions

AfroTransact v2: a multi-market marketplace (products + services) for diaspora shoppers,
with a first-party retail business (AfroTransact Retail), seller/provider back offices,
a staff console, a customer mobile app and a driver app.

The design source of truth is `design/` (Claude Design handoff). Read `design/chats/` for intent
and `design/AfroTransact Architecture.dc.html` for the architecture. The backlog lives in
`docs/backlog/backlog.csv` (Jira import format) — set a story's `Status` to `Done` when its
acceptance criteria are met and verified.

## One product, three branches

`main`, `develop` and `release-1` are **functionally identical**: same features, behaviour, contracts, data model, UI, copy and tests. The only
difference is architecture: `main` and `develop` run every service as its own deployable (microservices), `release-1` runs the same modules as two
deployables (`afrotransact-core` for Java, `afrotransact-go` for Go) and is what goes to production. A functional change is not done until its
equivalent is on every line; never let one line gain a feature, fix, migration, route, permission or setting the others lack. On `release-1` the
checks are `tools/release/parity.py` (`docs/engineering/release-1-parity.md`); `release-1-sync` brings `main` and `develop` in, and
`tools/release/port-back.sh` takes `release-1`-only functional changes back to `main` and `develop`.

## Toolchain (pinned)

| Area | Version |
|---|---|
| Java | 25 (toolchain + `maven.compiler.release=25`) |
| Spring Boot | 4.1.1 (`spring-boot.version` in `java/platform-parent/pom.xml`; bump to 4.1.4 when GA) |
| Spring AI | 2.0.1 (AI gateway + MCP server, OpenRouter via OpenAI-compatible API) |
| Build (Java) | Maven 3.9 with `./mvnw` |
| Go | 1.27.5 toolchain (`go 1.27.1` directive + `toolchain go1.27.5` in every `go.mod` and `go/go.work`; Dockerfiles `golang:1.27.5`, CI `GO_VERSION`) |
| Node | 22 LTS, pnpm 10 |
| Next.js | 16, React 19, TanStack Query 5 / Table, Zod 4, Tailwind 4 |
| TypeScript | 7.0.2 everywhere (`tsc`, Next.js). Tools that need the compiler's JS API (typescript-eslint, openapi-typescript) run on the TS 6 API through the root `typescript` alias `@typescript/typescript6`; both are pinned in the root `package.json` |
| Mobile | Expo / React Native |
| Search | Meilisearch 1.12 (default) or Elasticsearch 9: `SEARCH_PROVIDER`, `docs/engineering/search-providers.md` |
| Data | PostgreSQL 17 (one database per service), Redis/Valkey 8, Kafka (KRaft), Temporal |

## Repository layout

```
contracts/      openapi/<service>.yaml (OpenAPI 3.1), asyncapi/events.yaml — contract first
java/           Maven reactor: platform-parent/, libs/, services/<name>/
go/             go.work: pkg/ (shared module) + services/<name>/ (one module per service)
web/            pnpm: apps/{storefront,seller-center,staff-console}, packages/{tokens,ui,api-client}
mobile/         apps/{customer,driver} (Expo)
docs/           portal/ (Docusaurus), adr/, runbooks/, backlog/backlog.csv
infra/          local/ (docker compose), helm/ (library chart + per-service charts),
                argocd/, tofu/{modules/{aws,gcp,azure},envs/{dev,uat,prod}}, cloudflare/,
                observability/
design/         the Claude Design prototypes (read-only reference)
```

## Non-negotiable code rules (enforced in CI)

### Java
- **Interface + implementation for everything with behaviour.** Use cases are `public interface XxxService`
  with a package-private `XxxServiceImpl`. Ports (outbound) are interfaces in `port/`; adapters implement them.
- **No wildcard imports, no inline fully-qualified names** in code bodies. Checkstyle `AvoidStarImport`,
  `AvoidStaticImport` (except JUnit/AssertJ/Mockito/Hamcrest in tests) and a custom regexp check fail the build.
- Hexagonal packages per service: `com.afrotransact.<svc>.{domain,application,port,adapter.{in.web,out.persistence,...},config}`.
  `domain` imports no Spring/Jakarta. ArchUnit test `ArchitectureTest` in every service verifies it.
- Constructor injection only. No `@Autowired` fields, no static singletons, no Lombok.
- A module never injects another module's DataSource or repository; cross-module calls use the published `api` package and run as an explicit caller principal.
- Records for DTOs/value objects. Errors are RFC 9457 `ProblemDetail`.
- Persistence: Spring Data JDBC or JPA + Flyway migrations (`db/migration`), optimistic locking with `@Version`.
- Every service exposes: `/v3/api-docs` (springdoc), Swagger UI `/swagger-ui.html`, Scalar `/docs`,
  Redoc `/redoc`, Actuator `/actuator/{health,prometheus,info}`, OTLP traces.
- Spring profiles: `local`, `dev`, `uat`, `prod` (`application-<env>.yml`). Secrets only via env vars.
- Tests: JUnit 5 + AssertJ; Testcontainers for adapters; ArchUnit for layering.

### Go
- Exported interface, unexported `xxxImpl` struct, constructor returns the interface, compile-time
  assertion `var _ Iface = (*xxxImpl)(nil)`.
- No dot imports, no blank imports outside `main`, imports grouped (std / third-party / internal) by goimports.
- Layout per service: `cmd/<svc>/main.go` (explicit wiring), `internal/{domain,app,port,adapter/...,config}`.
- `golangci-lint` config at `go/.golangci.yml`. Errors wrapped with `%w`. `context.Context` first arg.
- Every service: `/healthz`, `/readyz`, `/metrics` (Prometheus), `/openapi.yaml`, `/docs` (Scalar), `/redoc`.
- Config via env vars with `APP_ENV` in {local, dev, uat, prod}; defaults in `config/<env>.yaml`.

### TypeScript
- Strict TS, no `any`, ESLint import rules (no namespace imports of app code, ordered imports).
- Design tokens only (`@afrotransact/tokens`) — no raw hex colours in components.
- Data fetching via TanStack Query key factories; tables via TanStack Table (server-driven).
- No visible scrollbars anywhere (global CSS), white canvas, Inter (UI) and Fraunces (headings) set only in `web/packages/tokens/src/fonts.config.json`.

## Deployability
**Release 1 (this branch, ADR 0011).** Each **deployable** (`afrotransact-core`, `afrotransact-go`, each web app) is independently buildable, testable,
containerised and deployable to Kubernetes: its own Dockerfile, Helm chart, workflow (`.github/workflows/core.yml`, `afrotransact-go.yml`) and Argo CD
Application per environment. **Each module** inside a deployable keeps its own hexagonal packages, schema and role (one database per deployable,
`infra/ops/postgres`), Flyway history, Kafka consumer group and OpenAPI contract, is enabled by `at.modules.<name>.enabled`, may call another module only
through that module's `api` package (ArchUnit), and must still build and test on its own (`./mvnw -pl services/<name> -am verify`) until the owner approves
removing the standalone build. The per-service workflows trigger only on `main` and `develop`.
Target cloud (aws | gcp | azure | ovh) is a deploy-time variable only.

Every service keeps its Dockerfile, chart, workflow and ApplicationSet-generated Argo CD Application. An environment may deploy only
its **launch set**: the explicit list in `infra/argocd/launch-set` (uat and prod; dev runs everything). A service outside it has no
Application and no pods there. Production is OVH Managed Kubernetes (one node, one replica of everything, prod profile) with
PostgreSQL on Layerbase (ADR 0004, `docs/runbooks/release-1-go-live.md`); `make launch-set-check` lists what each environment deploys.
Release 1 adds `infra/argocd/launch-set/release-1.yaml` (the modules each environment runs inside a deployable, mirrored by `cutover.services` in
`infra/argocd/envs/<env>/platform-values.yaml`); build, deploy, per-batch cutover and rollback: `docs/runbooks/release-1-deploy.md`.

## Ports (local)
See `infra/local/PORTS.md` — every service has a fixed local port so the stack runs side by side.

## Commits and pull requests
No reference to Claude or any AI assistant in commit messages, trailers, branch names or pull request text. This
overrides any tool's default attribution lines.

## Tables, totals and large data

- The service that owns the data filters, searches, sorts and pages it, in its database. Never read every row and
  filter, sort or add up in code, and never cap a figure at "the first N" records.
- A table's search and sort parameters are `q` and `sort` (`column,asc|desc` separated by `;`). Only whitelisted
  columns reach SQL. Index the sorts people use.
- Dashboards read totals the database adds up (stored by the hour for large tables), not raw records.
- Check a new main-screen query with `explain analyze` on a few hundred thousand seeded rows before shipping it.
