# Status page edge proxy

Serves status pages on customer-owned domains and manages their TLS
certificates.

## How a custom domain becomes live

1. An operator saves a domain in **Status pages → Domain**. The API stores it as
   `pending` and generates a verification token.
2. The dashboard shows two DNS records to create:
   - `CNAME <domain> → <STATUS_PAGE_EDGE_HOSTNAME>` — routes visitors here.
   - `TXT _statter-challenge.<domain> = <token>` — proves domain ownership.
3. `StatusPageDomainService` resolves both records — on demand when the operator
   presses *Check DNS now*, and on a cron every 10 minutes while the domain is
   still pending. When both match, the domain becomes `active`.
4. A visitor hits the proxy on that hostname. Caddy asks
   `GET /api/internal/status-pages/allowed-domain?domain=<host>`; the API
   answers 200 only for a verified domain on a published page, and Caddy then
   issues and renews the certificate automatically.
5. The request is proxied to the Next app, whose middleware maps the `Host`
   header back to the page's slug and renders `/status/<slug>`.

Certificates are never handled by the API — it only decides *which* hostnames
are allowed to have one.

## Environment

### API (`apps/api/.env`)

| Variable | Purpose |
| --- | --- |
| `STATUS_PAGE_PUBLIC_BASE_URL` | Origin serving `/status/<slug>`, used in emails and RSS links. |
| `STATUS_PAGE_EDGE_HOSTNAME` | CNAME target given to customers (this proxy). |
| `STATUS_PAGE_CHALLENGE_PREFIX` | Subdomain carrying the ownership TXT record. Defaults to `_statter-challenge`. |
| `STATUS_PAGE_DOMAIN_VERIFICATION_BATCH_SIZE` | Domains re-checked per cron tick. Defaults to 20. |
| `INTERNAL_API_KEY` | Shared secret the proxy sends on the `allowed-domain` probe. |
| `PADDLE_PRICE_ID_PREMIUM` / `_BUSINESS` / `_ENTERPRISE` | Paddle price ids per plan. |

### Web (`apps/web/.env`)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_HOSTNAMES` | Comma-separated hostnames the app answers on itself. Anything else is treated as a custom status page domain. Defaults to `localhost,statter.space`. |

## Local development

Custom domains need real DNS, so they cannot be verified locally. Status pages
are still fully usable at `http://localhost:3000/status/<slug>` — only the
domain tab depends on this proxy.
