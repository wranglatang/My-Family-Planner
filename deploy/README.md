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

## CA listing status

The repository was submitted to Unraid Community Applications and **auto-approved on 29 November 2026**. The portal scan found one valid Docker application, no template warnings, and a publicly pullable image. The listing becomes searchable after a Community Applications catalogue build includes it. There is no need to submit this repository again.

Search for **my-family** in Unraid’s Apps tab. If the catalogue has not caught up, [install directly from the public image](../README.md#install-directly).

The template and repository profile use the [512px PNG icon](../public/icons/my-family-512-v1.png), generated from the editable [SVG](../public/icons/my-family-v1.svg). Versioned icon filenames avoid stale cached artwork when an icon is replaced. Existing container templates may retain their old icon URL until refreshed or edited.

The repository includes a root MIT license, nonempty `ca_profile.xml`, a v2 Docker XML template, support links and app artwork. GitHub Issues is the support destination.

For future template changes, follow the [current submission help](https://ca.unraid.net/submit/help) and [XML format guidance](https://ca.unraid.net/submit/help/repository-xml). A local XML check does not replace CA’s validation of repository changes.

## Updates

The template follows `latest`, so future successful releases are available through Unraid's normal update controls. See [releases and rollback](../docs/RELEASING.md). Keep the appdata mapping unchanged. Only edit the XML when installation fields change; routine app releases do not require changing the template's image tag.
