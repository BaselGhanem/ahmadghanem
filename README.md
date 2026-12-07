# Ahmad Ghanem | إدارة الشغل
Arabic RTL responsive PWA for a small oil trading and transport business. No build step; GitHub Pages root on main. The public repository contains source code only, never live business data.

## Activation
1. Firebase project `ahmadghanem-78a4b`: keep Spark, enable Google Authentication, add `baselghanem.github.io` to authorized domains, create Firestore in production mode.
2. Deploy `firestore.rules` with Firebase CLI (or Firebase Console). Use privileged console/Admin SDK to create `access/registry` with exactly two fields: `primary` (string containing owner email) and `roles` (map whose literal key is the same verified Google email and value is `owner`). No public setup or permissive rules. Do not seed real data in GitHub.
3. Optionally leave `business/state` absent; first valid operation creates it. Do not manually modify balances after activation.
4. Enable GitHub Pages: Settings → Pages → Deploy from a branch → main → / (root). Open the published URL in a browser. Test demo first; demo is isolated and resets on reload.
5. Sign in with the authorized account, create master data, add second owner from settings when known. Five authorized application accounts including owners. Unauthorized Google accounts may be authenticated by Firebase but cannot read/write application data.
6. Test with Firebase Emulator or a separate test project before live financial use. Test direct Firestore access for anonymous/unregistered/view accounts; concurrent sales; offline queue replay; duplicate operation IDs; return/cancellation; account cap; owner protection; PDF print; mobile installation. Do not create fake financial entries in the live project.

## Design and constraints
- Integer fils, integer kilograms internally; manual per-ton cost at sale; purchase by ton or by barrel (actual total weight). Positive customer balance = owed to business, positive supplier balance = owed to supplier. Negative bank balances are permitted. Checks count as immediately settled in the selected account. Opening stock via quantity adjustment; initial cash/bank balances zero.
- Immutable operations with a state aggregate updated atomically in Firestore transactions. Reverse transaction instead of delete; changes to master data recorded as new ledger entries. Reversals use the date entered and do not rewrite earlier report periods.
- Offline movements saved locally in IndexedDB and validated again on reconnection. Master data requires internet. Pending movements are not final. Only use trusted devices, one tab per device for pending queue; cached data/queued movements reside on device. First login needs internet. Role revocation cannot invalidate data already cached offline.
- Rules enforce Google verified email, membership, read-only vs write vs owner, five seats, immutable operation documents, and state/operation linkage. They do NOT implement the entire financial engine on the server; trusted writer accounts can bypass client business validation via a modified client. Test and review before use. The state aggregate is constrained by Firestore's 1 MiB document limit and the ledger listener reads all operations; monitor usage and migrate to partitioned state if growth warrants. No Cloud Functions or paid services.
- PDF uses native browser printing / Save as PDF; sharing via WhatsApp is manual after saving. PWA installation depends on browser support; iOS uses Add to Home Screen.
- Firebase project activation, rules emulator test, browser and device end-to-end tests are still required.

## Retest before handling real money
- The pending queue saves a stable movement ID before sending. Acknowledged movements are removed from local storage only after that storage change succeeds. Account changes do not move drafts between users. A concurrent conflict is retried only when the latest authorized state has actually advanced.
- From the repository root with Node.js 22+ and Java 21+: `npm install --prefix tests`, then `tests/node_modules/.bin/firebase emulators:exec --only firestore --project demo-ahmadghanem "node tests/firestore.test.mjs"`. The suite refuses to run without the local emulator environment and uses only synthetic accounts. Test production sign-in separately without posting financial data.
- Leave this as a controlled pilot for trusted writers. Firestore authorizes writers and keeps movements atomic, but does not independently recompute balances and stock for arbitrary requests from an authorized writer.

Only Owners can read the private registry. The team document is the authoritative directory for Full Access and View accounts. Every Full Access member can add, update, and remove one ordinary account per change, but cannot read or modify the private registry, grant Owner, or add a private Owner email to the team. Owners can see both directories and promote or demote accounts atomically; the protected primary Owner cannot be changed. The five-account limit spans both documents. Existing mirrored non-owner roles in the private registry are ignored until the next Owner edit removes the mirror. Keep the existing `access/team` document and its `viewer` field when updating rules.

Customers and suppliers have separate pages. In a sale or purchase, the inline option creates a new party in the same transaction as the movement; failed movements do not leave partial party records.
