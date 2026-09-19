# syntax=docker/dockerfile:1

# Edge proxy for customer status-page domains (on-demand TLS).
# Deployed as its own service; needs to own ports 80 and 443.
#
# Required runtime env (set them in Dokploy):
#   ACME_EMAIL               contact address for Let's Encrypt
#   STATTER_API_ORIGIN       e.g. https://api.statter.space
#   STATTER_WEB_ORIGIN       e.g. https://app.statter.space  (or http://status:4002)
#   WORKER_INTERNAL_API_KEY  same value the API validates in InternalApiKeyGuard
FROM caddy:2-alpine

COPY Caddyfile /etc/caddy/Caddyfile

# Persist issued certificates across restarts — mount a volume at /data in Dokploy,
# otherwise Caddy re-requests certs on every restart and hits Let's Encrypt limits.
VOLUME ["/data"]

EXPOSE 80 443

CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
