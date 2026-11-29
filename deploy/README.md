# Unraid Community Applications

The repository ships a Docker template at [`my-family.xml`](my-family.xml) and the required repository profile at [`../ca_profile.xml`](../ca_profile.xml).

- Repository: `https://github.com/wranglatang/My-Family-Planner`
- Raw template: `https://raw.githubusercontent.com/wranglatang/My-Family-Planner/main/deploy/my-family.xml`
- Image: `ghcr.io/wranglatang/my-family-planner:latest`
- Web UI: host port `3080` mapped to container port `3001`
- Appdata: `/mnt/user/appdata/my-family` mapped to `/data`
- Container identity: UID `99`, GID `100`, matching Unraid's `nobody:users`

The appdata directory must be writable by 99:100. It contains family data and the private calendar connection. Existing local/Docker data is not moved automatically: stop the old container and copy the complete data directory, including any SQLite journal files, to the intended appdata location before switching installations. Adjust ownership of that specific directory if needed.

The CA template disables example data for a fresh installation. Set Example content to true before the first launch if you want the sample board. An existing database is never reseeded.

## Public CA listing

1. Publish a successful versioned image using the GitHub Actions release workflow.
2. Make the GHCR package public and verify an unauthenticated pull.
3. Visit https://ca.unraid.net/submit and submit the public repository URL above.
4. Run the portal's Validate and Scan steps. Review its results and complete the required maintainer/account details and submission review.
5. Address moderator feedback. A published GitHub repository and container are not, by themselves, a CA listing.

The repository includes a root MIT license, nonempty `ca_profile.xml`, a v2 Docker XML template, support links, and an icon. GitHub Issues is the support destination; no Unraid forum thread has been invented. This is marked as an early first-draft application in the overview and release notes.

CA submission requirements and review are controlled by Unraid. Use the [current submission help](https://ca.unraid.net/submit/help) and [XML format guidance](https://ca.unraid.net/submit/help/repository-xml). Passing the local validator does not replace the portal's scan or moderator approval.

## Updates

The template follows `latest`, so future successful releases are available through Unraid's normal update controls. See [releases and rollback](../docs/RELEASING.md). Keep the appdata mapping unchanged. Only edit the XML when installation fields change; routine app releases do not require changing the template's image tag.
