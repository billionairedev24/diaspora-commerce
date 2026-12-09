# Argo CD on a subdomain (argocd-uat.afrotransact.com)

Argo CD is reached at `https://argocd-<env>.afrotransact.com` (prod: `argocd.afrotransact.com`) through the environment's
Cloudflare Tunnel, so no `kubectl port-forward` is needed. It is never public: a Cloudflare Access application lets in only
the emails in `argocd_access_emails` (a one-time PIN is emailed to them), and Argo CD's own login still applies behind it.
Defined in `infra/cloudflare/argocd.tf`; enabled for uat in `infra/cloudflare/envs/uat.tfvars` (`argocd_enabled = true`).

## One-time setup (uat)

1. Cloudflare (from `infra/cloudflare`, with `CLOUDFLARE_API_TOKEN` set as for every apply; the token needs
   Access: Apps and Policies edit, plus the DNS and Tunnel rights it already has). The allowed emails stay out of git:

   ```sh
   export TF_VAR_argocd_access_emails='["you@yourdomain.com"]'
   tofu plan -var-file=envs/uat.tfvars
   tofu apply -var-file=envs/uat.tfvars
   ```

   The plan adds one DNS record, one tunnel route, one Access policy and one Access application; nothing else changes.

2. Argo CD serves plain http behind the tunnel (Cloudflare terminates TLS), and needs to know its public URL:

   ```sh
   kubectl -n argocd patch configmap argocd-cmd-params-cm --type merge -p '{"data":{"server.insecure":"true"}}'
   kubectl -n argocd patch configmap argocd-cm --type merge -p '{"data":{"url":"https://argocd-uat.afrotransact.com"}}'
   kubectl -n argocd rollout restart deployment argocd-server
   ```

3. Open https://argocd-uat.afrotransact.com, enter your email, type the PIN Cloudflare sends, then sign in to Argo CD.

## CLI

Install `cloudflared` once (`brew install cloudflared`), sign in to Access, then use the CLI over gRPC-web with the Access
token (zsh):

```sh
cloudflared access login https://argocd-uat.afrotransact.com
alias argocd-uat='argocd --grpc-web --server argocd-uat.afrotransact.com --header "cf-access-token: $(cloudflared access token -app=https://argocd-uat.afrotransact.com)"'
argocd-uat login argocd-uat.afrotransact.com
argocd-uat app sync afrotransact-go-uat
```

Put the alias in `~/.zshrc` to keep it. When Argo CD says the token is expired, run `argocd-uat login argocd-uat.afrotransact.com`
again; when Cloudflare asks again (after 12 hours), run `cloudflared access login https://argocd-uat.afrotransact.com`.

## Turning it off

Set `argocd_enabled = false` in the env's tfvars and apply: the record, route and Access app are removed. Port-forward
(`kubectl -n argocd port-forward svc/argocd-server 8080:443`) keeps working either way.
