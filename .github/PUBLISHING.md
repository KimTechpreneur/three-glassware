# Publishing to npm

Only the owner can do these steps. Version 0.1.0 went to npm by hand. All later ones are published by `workflows/publish.yml` with provenance, and no token is stored anywhere.

## Once

1. On npmjs.com open the package, then Settings, then Trusted Publisher, and choose GitHub Actions. Enter user `KimTechpreneur`, repository `three-glassware`, workflow `publish.yml` and environment `npm`. Allow `npm publish`, not only staged publishing.
2. In the same settings, under publishing access, require two factor sign in and disallow tokens.

## Every release

1. Set the new version with `npm version <version> --no-git-tag-version`, commit, and push to `main`.
2. Wait for the Check workflow to pass.
3. On GitHub, create a release with the tag `v<version>` on that commit.
4. Approve the Publish run.
5. Check the package page. It should show the new version and its provenance.
