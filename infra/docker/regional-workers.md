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

## Checking that it works

- The worker logs `Worker started for region="us" queue="checks_us"` on boot.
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
