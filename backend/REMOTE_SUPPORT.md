# MeshCentral remote support links

The live MongoDB field is **`assets.meshNodeId`**, defined in
`src/modules/assets/asset.model.js`. Ticket `assetSnapshots` identify linked
assets; their historical node values are never used to choose the remote target.
Changing `meshNodeId` on an asset applies the next time Remote Support is opened
for any existing ticket linked to that asset.

In Compass, select the `assets` collection and filter:

```json
{ "assetTag": { "$in": ["AST-2026-0001", "AST-2026-0002"] } }
```

Check each document's `meshNodeId`. Store the raw NodeID, including every `$` and
`@` character. Legacy `node//` or `node/<domain>/` prefixes and once-encoded IDs
are normalized when building the link. Invalid IDs produce a clear error instead
of opening an untargeted remote session.

Set `MESHCENTRAL_URL` to the MeshCentral HTTPS base address. Generated URLs use:

```text
https://<meshcentral>/?viewmode=11&gotonode=<raw-node-id>&hide=15
```

The order is explicit; `$` and `@` are preserved without double encoding. The
iframe and Open in tab link both use the same returned URL without rebuilding it.
The URL does not include a token-login parameter, so it uses the browser's
MeshCentral sign-in session. If needed, sign in to MeshCentral in a tab first.
App-side role, ticket-access, linked-asset, and organization checks still apply.
The old `MESHCENTRAL_LOGIN_TOKEN_KEY`, `MESHCENTRAL_USER`, and
`MESHCENTRAL_TOKEN_TTL_MINUTES` settings are not needed for these direct links;
expiry is managed by MeshCentral, and `expiresInSeconds` is returned as `null`.
