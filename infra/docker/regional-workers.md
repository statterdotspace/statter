# Regional workers

A "region" is simply a worker process running somewhere. One VPS per region,
each an HTTP service the scheduler pushes jobs to — there is no VPN, no proxy
and no routing trickery: where the worker runs is where the check is made from.

```
scheduler ──► POST /internal/checks ──┬─► worker (VPS in Stockholm) region "stockholm"
   one job per monitor × region,      ├─► worker (VPS in New York)  region "new-york"
   batched per region                 └─► worker (VPS in Singapore) region "singapore"
                                                                  │
                                 each worker runs the check, tags the result
                                 with its own region and POSTs it to the API's
                                 /checks/internal endpoint, which keeps a
                                 separate streak per monitor × region and only
                                 opens an incident once enough regions agree.
```

Both hops are plain REST behind the shared `INTERNAL_API_KEY` header
(`x-internal-api-key`). There is no message broker: delivery is **at-most-once**.
A worker that is down or unreachable loses that minute's jobs for its region —
the scheduler logs how many and dispatches the monitor again as soon as its
interval elapses. A dispatch that timed out is retried once, and the worker
drops the repeat by `jobId` so the monitor is not checked twice. A result, by
contrast, is retried six times over about half a minute, because the check
behind it has already been performed and an API restart should not throw it
away.

## Bringing a new region up

1. **Pick the region key.** It must be the `id` of a data center in the
   `MONITOR_REGIONS` registry, `packages/utils/src/lib/regions.ts` — today
   `stockholm`, `london`, `new-york`, `toronto`, `singapore` (lower-case,
   kebab-case). The value is the key in the scheduler's `WORKER_ENDPOINTS` map,
   the `region` column on every check, and — as its city name — what the
   dashboard shows. A worker refuses a job whose region is not its own, a worker
   started with an id outside the registry stops at boot, and a result for an
   unknown region is rejected.

   Adding a brand-new city is one entry in `MONITOR_REGIONS` (id, city, country,
   flag, continent), plus one line in `STATTER_REGIONS` in
   `scripts/lib/selfhosted-common.sh` for the installer (a test fails if the two
   lists drift). The database columns are plain `varchar`, so there is no
   migration; rebuild `@statter/utils` and redeploy.
2. **Provision a VPS in that location** and install Docker.
3. **Give it a reachable address.** The worker needs no database and no broker:
   it listens on `WORKER_PORT` for the scheduler and calls the API back over
   HTTPS. Keep that port off the public internet — a private network, a
   firewall rule for the scheduler's address, or a TLS-terminating proxy in
   front of it.
4. **Run it:**

   ```bash
   scp -r infra/docker/docker-compose.worker.yml user@vps:~/
   ssh user@vps
   WORKER_REGION=new-york WORKER_PORT=4100 \
     WORKER_API_BASE_URL=https://api.statter.space/api \
     INTERNAL_API_KEY=<same value as the API's> \
     docker compose -f docker-compose.worker.yml up -d
   ```

   Or without Docker: `WORKER_REGION=new-york yarn start:worker` on a checkout.

5. **Point the scheduler at it.** Add the region to `WORKER_ENDPOINTS` and
   restart the scheduler:

   ```
   WORKER_ENDPOINTS=stockholm=http://10.0.0.4:4100,new-york=https://ny-probe.statter.space
   ```

   A region missing from that list is never dispatched to; the scheduler warns
   once per region and counts the dropped jobs in its tick log.

### Environment

#### Worker (one per region)

| Variable                   | Example                           | Notes                                                             |
| -------------------------- | --------------------------------- | ----------------------------------------------------------------- |
| `WORKER_REGION`            | `new-york`                        | **Must** be an id from `MONITOR_REGIONS` exactly (lower case); the worker refuses to start otherwise. Defaults to `stockholm`. |
| `WORKER_PORT`              | `4100`                            | Port the scheduler dispatches to. Defaults to `4100`.              |
| `WORKER_API_BASE_URL`      | `https://api.statter.space/api`   | API root **including** the `/api` prefix.                          |
| `INTERNAL_API_KEY`         | `…`                               | Shared secret; the same value the API and scheduler use.           |
| `WORKER_CONCURRENCY`       | `10`                              | Checks run in parallel. Defaults to `10`.                          |
| `WORKER_ALLOW_PRIVATE_TARGETS` | `false`                       | Lets database checks reach private/loopback IPs. Keep `false` on public workers (SSRF). |

#### Scheduler

| Variable           | Example                                           | Notes                                        |
| ------------------ | ------------------------------------------------- | -------------------------------------------- |
| `WORKER_ENDPOINTS` | `stockholm=http://10.0.0.4:4100,new-york=https://ny-probe:443` | Comma-separated `region=baseUrl` pairs.      |
| `INTERNAL_API_KEY` | `…`                                               | Sent as `x-internal-api-key` to each worker. |
| `MONITOR_SECRETS_KEY` | `…` (`openssl rand -base64 32`)                | Same value as the API's; opens database monitor passwords before dispatch. |

Timeouts, retry counts and the backlog ceiling are constants next to the code
that uses them (`check-dispatch.service.ts`, `check-runner.service.ts`,
`result-reporter.service.ts`), not environment variables: they decide what the
product does rather than how one deployment is tuned. The only per-deployment
knob is `WORKER_CONCURRENCY`, which depends on the VPS.

Nothing has to be created by hand anywhere: the worker exposes
`POST /internal/checks` on boot and the scheduler starts using it as soon as
`WORKER_ENDPOINTS` lists it.

## ICMP ping monitors

A `ping` monitor is a real ICMP echo request, not a TCP connect dressed up as
one. Node has no ICMP and raw sockets need privileges, so the worker runs the
system `ping(8)` binary and reads its statistics block (both the iputils and
the BSD dialect). Two things must hold on every VPS, or ping checks fail — and
they fail loudly, with the reason in the check's error message, rather than
quietly measuring something else:

1. **The `ping` binary must exist.** `Dockerfile.worker` installs
   `iputils-ping`; a worker run outside Docker needs it on the host
   (`apt-get install iputils-ping`, already present on macOS). Without it,
   checks report *"ICMP ping unavailable on this worker: the `ping` binary is
   not installed in this image"*.
2. **The container must be allowed to open an ICMP socket.** Debian's `ping`
   carries the `cap_net_raw=ep` file capability, which works for the
   unprivileged `node` user as long as `NET_RAW` is in the container's
   capability set. Docker grants it by default and
   `docker-compose.worker.yml` states it explicitly (`cap_add: NET_RAW`). With
   `--cap-drop=ALL` (or a Kubernetes `securityContext` that drops it), the
   binary cannot even be exec'd — the spawn fails with `EPERM` — and checks
   report *"this container may not execute `ping` — it needs the NET_RAW
   capability"*. Where the socket is refused later instead, the check says
   *"ICMP ping not permitted on this worker"* and quotes ping's own line.

   Where the capability truly cannot be granted, Linux's unprivileged ICMP
   datagram sockets are the alternative: allow the container's group range
   with `sysctls: { net.ipv4.ping_group_range: "0 2147483647" }` (Docker's own
   default) and use a `ping` build without file capabilities, so it falls back
   to `SOCK_DGRAM`.

Also worth knowing:

- Some clouds and transit providers rate-limit or drop ICMP outright. A host
  that is `down` from one region and `up` from everywhere else is often
  filtering, not failing — which is exactly what the region consensus below is
  for.
- Packet loss is graded: 100% loss is `down`, loss above the monitor's
  tolerance is `degraded`, and a reply slower than the latency budget (or the
  degraded threshold) is `degraded` too. The reported latency is the **average**
  RTT of the run.
- That tolerance defaults to 25%, so a four-packet run survives one lost reply
  — ICMP is best-effort and a single dropped packet says nothing about the host.
  A `degraded` check never declares a region down either; only `failure_threshold`
  consecutive hard failures do, and then enough regions have to agree.

## Checking that it works

- The worker logs `Worker for region="new-york" is listening on :4100` on boot.
- `curl http://<vps>:4100/health` answers
  `{"status":"ok","region":"new-york"}` — liveness and the region it answers for,
  nothing else.
- `docker compose -f docker-compose.worker.yml exec worker ping -c 2 1.1.1.1`
  answers from inside the container — the quickest proof that ICMP works there.
- The scheduler logs `Dispatching over HTTP to N region(s): …` on boot and a
  per-tick line with `accepted` / `rejected` / `dropped` counts.
- In the dashboard, add the region to a monitor and watch the **Regions** card
  on its page: each region reports its own last check and its own streak.

## How many regions must agree

Each region keeps its own failure streak (`monitor_region_states`) and only
votes "down" after that monitor's `failure_threshold`. An incident opens once
enough regions vote down, and resolves once too few do (a region stops voting
down after `recovery_threshold` successes).

How many is "enough" comes from **Settings → Alerting → Failure confirmation**,
clamped to the number of regions the monitor actually has. Left on
*Automatic*, a monitor with one region opens an incident on its own, and a
monitor with two or more needs two regions to agree.

Multi-region monitoring (more than one region on a monitor) is a Business-plan
feature; every plan monitors from one region.
