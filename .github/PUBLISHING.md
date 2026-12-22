# Publishing to npm

Only the owner can do these steps. Releases after the first setup are published by `workflows/publish.yml` with provenance, and no token is stored anywhere.

## Once

npm lets you name a trusted publisher only for a package that exists. So a small placeholder goes first.

1. Create an account on npmjs.com if needed, and turn on two factor sign in.
2. In an empty folder, make a `package.json` holding `{ "name": "three-glassware", "version": "0.0.0" }`. Run `npm login`, then `npm publish`.
3. On npmjs.com open the package, then Settings, then Trusted Publisher, and choose GitHub Actions. Enter user `KimTechpreneur`, repository `three-glassware`, workflow `publish.yml` and environment `npm`. Allow `npm publish`, not only staged publishing.
4. In the same settings, under publishing access, require two factor sign in and disallow tokens.
5. On GitHub, in Settings, then Environments, create `npm` and add yourself as required reviewer.
6. In Settings, then Pages, set the source to GitHub Actions.
7. In Settings, then Code security, turn on private vulnerability reporting.

## Every release

1. Set the new version with `npm version <version> --no-git-tag-version`, commit, and push to `main`.
2. Wait for the Check workflow to pass.
3. On GitHub, create a release with the tag `v<version>` on that commit.
4. Approve the Publish run.
5. Check the package page. It should show the new version and its provenance.

After the first real release, run `npm deprecate three-glassware@0.0.0 "placeholder"`.
