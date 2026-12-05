---
description: Security review of the current diff (authorization, workspace isolation, secrets)
agent: security
---
Review the security of these changes:

!`git diff --stat && git diff && git diff --staged`

Confirm in particular that:
- every new route has the full guard chain and is narrowed by `workspaceId`;
- internal routes are behind `InternalApiKeyGuard`;
- new environment variables were added to `.env.example` without real values.

Extra context: $ARGUMENTS
