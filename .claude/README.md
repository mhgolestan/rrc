# .claude

## Getting Started

1. Create a new skill:

   ```bash
    waza new skill my-skill
   ```

2. Edit your skill:
   - Update `skills/my-skill/SKILL.md` with your skill definition
   - Customize eval tasks in `evals/my-skill/tasks/`
   - Add test fixtures to `evals/my-skill/fixtures/`

3. Run evaluations:

   ```bash
   waza run                    # run all evals
   waza run my-skill           # run one skill's evals
   ```

4. Check compliance:

   ```bash
   waza check                  # check all skills
   waza dev my-skill           # improve with real-time scoring
   ```

5. Open a pull request for automatic **offline configuration inventory**.
   CI installs checksum-verified standalone Waza 0.42.9 (not the azd extension)
   and prints the installed version. It runs preflight without starting an agent,
   model, or grader subprocess. Invalid configuration fails; unresolved runtime
   prerequisites warn and are not verified readiness. No eval files means an
   explicit not-run notice, not a successful evaluation. No result artifact is
   produced by the offline job. Commit the evaluation root's `.gitkeep`
   if no other tracked file preserves the directory; unignore or force-add it
   if needed.

## Intentional agent-backed CI

Review the evaluation, executor, model, tools, graders, and dependencies first.
Use a supported Copilot token with model access. CI passes **WAZA_COPILOT_TOKEN**
as **COPILOT_GITHUB_TOKEN**, not the workflow's default GitHub token.
Local login state does not authenticate a hosted runner.

**Credential and artifact warning:** Program graders and other eval code
inherit COPILOT_GITHUB_TOKEN. Their output can appear in results.json and
uploaded artifacts retained for 30 days. Waza does not redact secrets from these
outputs or artifacts. GitHub log masking does not protect artifacts.

Store WAZA_COPILOT_TOKEN only in a protected waza-agent environment. In the
destination repository, create this environment and select only the default
branch for deployment, require reviewers, then verify those settings before
adding WAZA_COPILOT_TOKEN. Where independent approval is required, prevent
self-review and disable admin bypass where available. GitHub auto-creates an
unknown referenced environment with no protection rules or secrets. The workflow's
if/ref condition is not the protection boundary: a modified branch workflow
can remove it.

Protection availability depends on the repository's visibility and GitHub plan.
Required reviewers are unavailable for private repositories on GitHub Free,
Pro, or Team. Do not enable the credentialed job if the recommended branch
restrictions or required reviewers cannot be configured.

Do not define a same-named repository or organization secret. If the environment
secret is missing, GitHub can silently use that broader-scoped secret.

On the repository's default branch, manually dispatch the generated workflow,
set **run-agent** to true, and choose **eval-path**. It defaults to offline-only;
the generated workflow skips the agent job for pull requests and non-default branches. Intentional
execution can incur usage and runs reviewed code with that credential. Fixture
isolation is not sandboxing. The executor in your eval is preserved, never
silently replaced with mock; the agent-evidence gate rejects mock or unknown
result executors and requires copilot-sdk.

The live job requires a fresh results.json, disables cached results, validates
the shared result contract, and uploads diagnostics even for completed failing
grading. Missing credentials/model access, task/runtime errors, missing or
malformed artifacts, and failed verdicts cannot pass as successful evaluations.
JUnit publication is not configured here. Existing workflows are never
overwritten by re-running init. Update the release pin deliberately only after
verifying published standalone assets and the shared installer/result scripts;
offline inventory is neither release approval nor external-consumer evidence.
