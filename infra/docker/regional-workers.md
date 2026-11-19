# Regional workers

A "region" is simply a worker process running somewhere. One VPS per region,
each consuming only its own queue — there is no VPN, no proxy and no routing
trickery: where the worker runs is where the check is made from.

```
scheduler ──► exchange "checks" (direct) ──┬─► checks_eu   ──► worker (VPS in the EU)
   one job per monitor × region            ├─► checks_us   ──► worker (VPS in the US)
                                           └─► checks_asia ──► worker (VPS in Asia)
                                                                  │
                                 each result is tagged with its own region and
                                 POSTed back to the API, which keeps a separate
                                 streak per monitor × region and only opens an
                                 incident once enough regions agree.
```

## Bringing a new region up

1. **Pick the region key.** It must be one of the `MonitorRegion` enum values in
   `packages/database/src/entities/enums.ts` — today `eu`, `ua`, `us`, `asia`.
   The value is the RabbitMQ routing key (`checks_<region>`), the `region`
   column on every check, and what the dashboard shows. A value outside the
   enum is never routed anything and is rejected when a result comes back.
   Adding a brand-new region means extending that enum plus a migration for the
   `monitors_regions_enum`, `monitor_region_states_region_enum`,
   `incidents_affected_regions_enum` and `checks_region_enum` types.
2. **Provision a VPS in that location** and install Docker.
3. **Point it at the central RabbitMQ.** The worker needs no database access —
   it only consumes jobs and publishes results.
4. **Run it:**

   ```bash
   scp -r infra/docker/docker-compose.worker.yml user@vps:~/
   ssh user@vps
   WORKER_REGION=us RABBITMQ_URL=amqps://user:pass@rabbit.example.com:5671 \
     docker compose -f docker-compose.worker.yml up -d
   ```

   Or without Docker: `WORKER_REGION=us yarn start:worker` on a checkout.

### Environment

| Variable                          | Example                                | Notes                                                              |
| --------------------------------- | -------------------------------------- | ------------------------------------------------------------------ |
| `WORKER_REGION`                   | `us`                                   | **Must** match a `MonitorRegion` enum value exactly (lower case).   |
| `RABBITMQ_URL`                    | `amqps://user:pass@host:5671`          | The central broker, reachable from the VPS.                        |
| `RABBITMQ_CHECKS_EXCHANGE`        | `checks`                               | Same value as the scheduler's.                                     |
| `RABBITMQ_CHECK_RESULTS_EXCHANGE` | `check_results`                        | Same value as the API's.                                           |

The worker asserts its own queue (`checks_<region>`) and dead-letter queue on
startup, so nothing needs to be created in RabbitMQ by hand. A job published
for a region with no worker simply sits in its durable queue until one appears.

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

- The worker logs `Worker started for region="us" queue="checks_us"` on boot.
- `docker compose -f docker-compose.worker.yml exec worker ping -c 2 1.1.1.1`
  answers from inside the container — the quickest proof that ICMP works there.
- RabbitMQ's management UI (`:15672`) shows `checks_us` with a consumer.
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
