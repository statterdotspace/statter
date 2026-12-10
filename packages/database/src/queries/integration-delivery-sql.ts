export interface ClaimIntegrationDeliveriesSql {
  sql: string;
  params: [number, number, number];
}

export const buildClaimIntegrationDeliveriesSql = (
  limit: number,
  lockSeconds: number,
  perConnection: number
): ClaimIntegrationDeliveriesSql => ({
  sql: `
    UPDATE integration_deliveries
    SET status = 'in_flight',
        attempts = attempts + 1,
        locked_until = now() + make_interval(secs => $2::int),
        updated_at = now()
    WHERE id IN (
      SELECT d.id
      FROM integration_deliveries d
      WHERE d.id IN (
        SELECT ranked.id
        FROM (
          SELECT
            due.id,
            ROW_NUMBER() OVER (
              PARTITION BY due.connection_id
              ORDER BY due.next_attempt_at ASC, due.created_at ASC
            ) AS position
          FROM integration_deliveries due
          INNER JOIN integration_connections c ON c.id = due.connection_id
          WHERE c.status = 'active'
            AND (
              (due.status = 'pending' AND due.next_attempt_at <= now())
              OR (due.status = 'in_flight' AND due.locked_until < now())
            )
        ) ranked
        WHERE ranked.position <= $3
      )
        AND (
          (d.status = 'pending' AND d.next_attempt_at <= now())
          OR (d.status = 'in_flight' AND d.locked_until < now())
        )
      ORDER BY d.next_attempt_at ASC, d.created_at ASC
      LIMIT $1
      FOR UPDATE OF d SKIP LOCKED
    )
    RETURNING id
  `,
  params: [limit, lockSeconds, perConnection],
});

export interface ReviveIntegrationDeliveryParams {
  workspaceId: string;
  connectionId: string;
  targetId: string | null;
  incidentId: string;
  variant: string;
  dedupeKey: string;
  payload: unknown;
}

export const buildReviveIntegrationDeliverySql = (params: ReviveIntegrationDeliveryParams) => ({
  sql: `
    INSERT INTO integration_deliveries
      (workspace_id, connection_id, target_id, incident_id, variant, dedupe_key, payload)
    VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
    ON CONFLICT (dedupe_key) DO UPDATE
    SET status = 'pending',
        attempts = 0,
        next_attempt_at = now(),
        locked_until = NULL,
        last_error = NULL,
        last_status_code = NULL,
        external_ref = NULL,
        completed_at = NULL,
        connection_id = EXCLUDED.connection_id,
        payload = EXCLUDED.payload,
        updated_at = now()
    WHERE integration_deliveries.status IN ('dead', 'succeeded')
  `,
  params: [
    params.workspaceId,
    params.connectionId,
    params.targetId,
    params.incidentId,
    params.variant,
    params.dedupeKey,
    JSON.stringify(params.payload),
  ],
});
