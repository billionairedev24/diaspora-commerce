variable "environment" {
  description = <<-EOT
    dev | uat | prod. Every host comes from the map infra/cloudflare/hosts.json (see main.tf): prod is <zone> and <role>.<zone>,
    any other env is <suffix>.<zone> and <role>-<suffix>.<zone> (Cloudflare's free certificate covers the apex and one label only).
  EOT
  type        = string
  validation {
    condition     = contains(["dev", "uat", "prod"], var.environment)
    error_message = "environment must be dev, uat or prod."
  }
}

variable "account_id" {
  description = "Cloudflare account id (32 hex). The tfvars carry a placeholder: pass the real id with -var account_id=... or TF_VAR_account_id plus no account_id in the tfvars."
  type        = string
  validation {
    # A wrong id makes tofu plan to delete and recreate every account-level resource (tunnel, R2 buckets, Turnstile, Access).
    condition     = can(regex("^[0-9a-f]{32}$", var.account_id))
    error_message = "account_id must be the real 32-character Cloudflare account id, not the REPLACE_WITH_CLOUDFLARE_ACCOUNT_ID placeholder: add -var account_id=<id> after -var-file."
  }
}

variable "zone_name" {
  description = "Zone override. Empty (default) = the zone of the environment in infra/cloudflare/hosts.json."
  type        = string
  default     = ""
}

variable "manage_zone" {
  description = "Own the zone-wide objects (settings, WAF, rate limits, AOP, cert packs). true in exactly one environment (prod)."
  type        = bool
  default     = false
}

variable "origin_mode" {
  description = <<-EOT
    How the api and auth hosts reach the cluster (OVH uat/prod: always tunnel, there is no load balancer):
      ingress - proxied DNS record to the cluster ingress load balancer (origin_target), Authenticated Origin Pulls
      tunnel  - Cloudflare Tunnel (cloudflared in-cluster); no public load balancer at all
  EOT
  type        = string
  default     = "tunnel"
  validation {
    condition     = contains(["ingress", "tunnel"], var.origin_mode)
    error_message = "origin_mode must be ingress or tunnel."
  }
}

variable "origin_target" {
  description = "origin_mode = ingress: load balancer hostname (CNAME) or IPv4 (A) of the cluster ingress."
  type        = string
  default     = ""
}

variable "argocd_enabled" {
  description = "Expose Argo CD at argocd-<env>.<zone> through the tunnel, behind Cloudflare Access (argocd.tf)."
  type        = bool
  default     = false
}

variable "argocd_service" {
  description = "In-cluster URL of argocd-server (plain http: run it with server.insecure=true)."
  type        = string
  default     = "http://argocd-server.argocd.svc.cluster.local:80"
}

variable "argocd_access_emails" {
  description = "Who Cloudflare Access lets through to Argo CD. Pass it outside git: TF_VAR_argocd_access_emails='[\"you@example.com\"]'."
  type        = list(string)
  default     = []
  sensitive   = true
}

variable "tunnel_service" {
  description = "origin_mode = tunnel: in-cluster URL cloudflared forwards to (the Envoy gateway)."
  type        = string
  default     = "http://envoy-gateway.ingress.svc.cluster.local:80"
}

variable "workers_routes_enabled" {
  description = "Attach Workers routes. Deploy the Worker scripts once (web workflow) before enabling."
  type        = bool
  default     = true
}

variable "admin_allowlist" {
  description = "IPs/CIDRs allowed to send non-GET requests to /admin paths and to reach the staff console (zone-wide, manage_zone run)."
  type        = list(string)
  default     = []
}

variable "auth_rate_limit" {
  description = "Requests per period per IP per colo for /v1/auth/* before blocking."
  type = object({
    requests = number
    period   = number
    timeout  = number
  })
  default = { requests = 20, period = 60, timeout = 600 }
}

variable "checkout_rate_limit" {
  description = "Requests per period per IP per colo for checkout paths before blocking."
  type = object({
    requests = number
    period   = number
    timeout  = number
  })
  default = { requests = 30, period = 60, timeout = 300 }
}

variable "hsts_enabled" {
  description = "Send Strict-Transport-Security from the edge (zone-wide Cloudflare setting, owned by the manage_zone run). Over HTTPS only."
  type        = bool
  default     = true
}

variable "hsts_max_age" {
  description = "HSTS max-age in seconds (1 year). Lower it (for example 300) for a first rollout, raise it back once every sub-domain serves HTTPS."
  type        = number
  default     = 31536000
}

variable "hsts_preload" {
  description = "Add the preload token to HSTS. Keep false until the apex is submitted at hstspreload.org (docs/runbooks/release-1-go-live.md); the list is hard to leave."
  type        = bool
  default     = false
}

variable "edge_response_header_environments" {
  description = "Environments whose hosts get the edge baseline Referrer-Policy (when the origin sends none). One zone-wide ruleset, owned by the manage_zone run; remove an environment to switch it off there."
  type        = list(string)
  default     = ["dev", "uat", "prod"]
  validation {
    condition     = alltrue([for e in var.edge_response_header_environments : contains(["dev", "uat", "prod"], e)])
    error_message = "edge_response_header_environments may only contain dev, uat, prod."
  }
}

variable "pages_projects_owner" {
  description = "This run creates the account-wide Cloudflare Pages projects (afrotransact-docs, afrotransact-storybook). Exactly one environment sets it (dev, the first one applied); every run attaches its own developers.<base> domain to the docs project."
  type        = bool
  default     = false
}

variable "developers_enabled" {
  description = "Attach developers.<host> (the docs portal on Cloudflare Pages) to this environment."
  type        = bool
  default     = true
}

variable "google_site_verification" {
  description = <<-EOT
    Google Search Console domain verification: the token AFTER "google-site-verification=" of the TXT record Search Console shows
    (docs/runbooks/seo-and-search-console.md). The owner pastes it into envs/prod.tfvars; it is a public DNS value, not a secret.
    Only the prod run creates the record (the apex of the zone); empty (default) = no record.
  EOT
  type        = string
  default     = ""
  validation {
    condition     = can(regex("^[A-Za-z0-9_-]{0,100}$", var.google_site_verification))
    error_message = "google_site_verification is the bare token (letters, digits, - and _), without the google-site-verification= prefix."
  }
}

variable "dns_record_tags" {
  description = "Tag the DNS records (env, managed-by). Needs a paid zone plan: on the Free plan Cloudflare refuses records with tags (error 9300, quota 0)."
  type        = bool
  default     = false
}
