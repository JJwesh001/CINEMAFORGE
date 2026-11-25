# CINEMAFORGE MiniMax H3 preview setup

This integration is deployed only from `feature/minimax-api-integration` to the Cloudflare Pages preview branch `minimax-preview`. It does not deploy to the production branch `main`.

## Automated checks and deployment

Every push to `feature/minimax-api-integration` runs JavaScript syntax checks and verifies that paid generation remains disabled. Only after those checks pass does GitHub Actions deploy the repository with Wrangler to the `minimax-preview` branch.

After adding or changing Cloudflare Preview runtime secrets, redeploy this preview branch so the new deployment receives the updated environment. A deployment made outside this GitHub Actions workflow may omit the Pages Functions; use the automated Wrangler deployment for this integration.

## One-time GitHub deployment credentials

The repository owner must add these GitHub Actions repository secrets:

- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID.
- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token with **Account / Cloudflare Pages / Edit** permission.

Add them in GitHub: repository **Settings → Secrets and variables → Actions → New repository secret**.

Do not add the MiniMax API key to GitHub. It belongs only in Cloudflare Pages runtime secrets.

## Preview-only MiniMax secret

After the first preview deployment exists, open the CINEMAFORGE Pages project in Cloudflare and add these values under the **Preview** environment's Variables and Secrets:

- Secret `MINIMAX_API_KEY`: the existing MiniMax API key.
- Variable `MINIMAX_GENERATION_ENABLED`: `false`.

Do not change the Production environment or the Production branch. The preview status endpoint should then report that the key is configured while generation remains disabled.

Preview deployments may be protected by the project's Cloudflare Access policy. The person testing the preview must be allowed by that policy.

## Paid generation

The API endpoint rejects generation unless `MINIMAX_GENERATION_ENABLED` is exactly `true`. Keep it set to `false` until the owner explicitly approves paid testing and confirms the MiniMax account has a funded balance. Do not use a real generation request as a deployment health check.

## Endpoints

- `GET /api/status`: reports whether the preview has the MiniMax secret and whether generation is enabled. It never returns the secret.
- `POST /api/generate`: submits an H3 task only when generation has explicitly been enabled.
- `GET /api/generate?task_id=...`: checks the status of an existing task.

The MiniMax key is read only from the Cloudflare Pages Function environment and is never sent to the browser.

<!-- Preview-only redeploy trigger: push this commit to refresh the Cloudflare Preview runtime bindings. -->
