# Releasing and updating My Family

Repository: https://github.com/wranglatang/My-Family-Planner

Image: `ghcr.io/wranglatang/my-family-planner`

## What runs automatically

- Every push to `main` and every pull request: install locked dependencies, run tests, build the UI, audit dependencies, validate CA metadata and version consistency, build the Docker image, and test startup, household-token authentication, and saved-data persistence across container recreation.
- Container checks also run with a restricted Unraid-style appdata directory owned by UID 99 / GID 100.
- Every version tag such as `v0.1.1`: wait for checks on that exact commit, rebuild and test the release candidate, publish it to GHCR, then create a GitHub release with notes and the install XML/Compose files.
- Dependabot proposes weekly npm, Docker base-tag, and GitHub Actions updates. Review and merge them; changes do not publish themselves.

Only the release job has package publishing permission. It uses GitHub's short-lived built-in token, so no registry password or personal access token needs to be saved in this repository.

## Publish the next version

Work on a branch, open a pull request, and merge the checked changes into `main`. Then, from a clean and current local `main`:

```sh
git switch main
git pull --ff-only
npm run release -- patch
```

Choose `patch` for bug fixes, `minor` for features, or `major` for breaking changes. This updates both package files, makes a release commit and an annotated version tag, and pushes them together. The tag workflow waits up to ten minutes for that release commit's checks before publishing. While the app is at 0.x, describe breaking changes clearly even when choosing a minor version.

Watch **Actions → Publish container**. A successful run produces:

- `ghcr.io/wranglatang/my-family-planner:0.1.1` (example fixed version)
- `ghcr.io/wranglatang/my-family-planner:latest` (the moving update channel)
- A GitHub release with generated change notes, the exact image digest, and the install files.

The app footer, `/api/health`, and the `appVersion` field of `/api/board` report the package version built into that image. API schema version `apiVersion: 1` is separate from app releases.

You can also manage versions manually:

```sh
npm version patch -m 'chore(release): %s'
git push --atomic origin main --follow-tags
```

Do not move or reuse a published version tag. The workflow refuses to intentionally overwrite a numbered image or promote an older tag over a newer release. `latest` advances only after the candidate's container tests pass. Preserve old images for rollback.

## Initial release and CA setup

Version `0.1.0` was published successfully, the image is public, and CA auto-approved the repository on 29 November 2026. These one-time setup steps are recorded below for reference; do not recreate the initial tag or submit the repository again.

The initial tag was created after checks on `main` passed:

```sh
git tag -a v0.1.0 -m 'My Family 0.1.0'
git push origin v0.1.0
```

GitHub initially creates GHCR packages as private, even when the source repository is public. For a new fork or image namespace, after its first successful push, open the [package settings](https://github.com/users/wranglatang/packages/container/my-family-planner/settings) and select **Public**. Confirm the image can be downloaded without logging in before submitting it to CA.

## Recovery

- If the atomic push fails, the local commit/tag remain. Fix the push problem and retry `git push --atomic origin HEAD:main refs/tags/vYOUR_VERSION`; do not bump again.
- If tests fail, fix the problem in a new commit and release a new version. Do not move an already-published tag.
- If publishing fails before any numbered image is pushed, rerun the job or use **Actions → Publish container → Run workflow**, supplying the existing tag.
- If the numbered image was already pushed, the workflow deliberately refuses to replace it. Inspect the run and registry first. If needed, promote that already-tested image to `latest` and create the GitHub release manually, or publish a new patch version. Do not delete images to bypass the guard.
- Failed GitHub release creation does not mean the image failed to publish; check the publication step before retrying.

## Update on Unraid

Install using the CA template or the image's `latest` tag. When a new release is published, use Unraid's Docker **Check for Updates** and **Update** controls. Publishing does not force your server to update; automatic updating is a separate Unraid configuration.

Keep the `/data` appdata mapping unchanged. Before an update, stop the container and back up that directory, including the database and any SQLite journal files.

With Compose:

```sh
docker compose pull
docker compose up -d
```

To pin a particular release, set `MY_FAMILY_VERSION=0.1.0` in a local `.env` file. To return to normal updates, set it to `latest` or remove the variable.

## Rollback

Stop the container and make a current backup. In the Unraid template change the repository to an earlier numbered image, for example `ghcr.io/wranglatang/my-family-planner:0.1.0`, and apply. With Compose use `MY_FAMILY_VERSION` as above.

An older application may not understand a newer database after a future schema change. Read release notes and restore the matching pre-update backup if a migration prevents downgrade. Never remove appdata to update the application.

## Base-image maintenance

The Docker build uses `node:24-alpine` and pulls it freshly in CI and publishing. A new Node/Alpine patch does not change an already-published image. Make a new application patch release to distribute base-image fixes, even if the application code is unchanged.
