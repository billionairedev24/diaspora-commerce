# Argo CD on its own host (argocd-<env>.<zone>, prod argocd.<zone>) through the environment's Cloudflare Tunnel, so the
# owner can open the UI and run the CLI without kubectl port-forward. Never public: a Cloudflare Access application
# lets in only the listed emails (one-time PIN to the address, or the account's identity provider), and Argo CD's own
# login still applies behind it. The tunnel forwards plain http to argocd-server (Cloudflare terminates TLS), so the
# server runs with server.insecure=true (docs/runbooks/argocd-access.md).

resource "cloudflare_dns_record" "argocd" {
  count   = var.argocd_enabled && var.origin_mode == "tunnel" ? 1 : 0
  zone_id = local.zone_id
  name    = local.hosts["argocd"]
  type    = "CNAME"
  content = "${cloudflare_zero_trust_tunnel_cloudflared.this[0].id}.cfargotunnel.com"
  proxied = true
  ttl     = 1
  comment = "argocd (${var.environment}) -> Cloudflare Tunnel afrotransact-${var.environment}, behind Cloudflare Access"
  tags    = local.tags
}

resource "cloudflare_zero_trust_access_policy" "argocd" {
  count      = var.argocd_enabled ? 1 : 0
  account_id = var.account_id
  name       = "afrotransact-${var.environment}-argocd-operators"
  decision   = "allow"
  include    = [for e in var.argocd_access_emails : { email = { email = e } }]
  lifecycle {
    precondition {
      condition     = length(var.argocd_access_emails) > 0
      error_message = "argocd_enabled needs at least one address in argocd_access_emails (Argo CD is never exposed without Cloudflare Access)."
    }
  }
}

resource "cloudflare_zero_trust_access_application" "argocd" {
  count                     = var.argocd_enabled ? 1 : 0
  account_id                = var.account_id
  name                      = "Argo CD (${var.environment})"
  domain                    = local.hosts["argocd"]
  type                      = "self_hosted"
  session_duration          = "12h"
  app_launcher_visible      = true
  auto_redirect_to_identity = false
  policies                  = [{ id = cloudflare_zero_trust_access_policy.argocd[0].id, precedence = 1 }]
}
