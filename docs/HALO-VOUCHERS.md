# Holo Voucher compatibility (0.3.24-alpha)

The UI exposes one Holo Voucher balance. Existing saves and network reward ledgers keep their established fields: one `tickets.t1` contributes one Voucher, and one `tickets.t10` contributes ten. The balance is computed, not copied or incremented by a migration, so reloading a legacy save cannot duplicate value.

A draw can consume existing single units, then break just enough ten-pull units; unused change returns to the single-unit field. Payment and all draw results are applied to an isolated draft before publishing to the existing save object. A ten-draw continues to use the original ten-draw guarantee. A hundred-draw (where already available) is ten ten-draws committed together, not one hundred separate single draws.

Original earning probabilities, source-specific run cap counts (80 single and five ten-pull tokens), daily gift, grants, and network schemas stay unchanged. For example, a legacy 5 + 1 ten balance displays 15, a 10-draw leaves 5, and a single draw leaves 14 before other independently earned rewards. Ten single draws do not grant a ten-draw guarantee. Persistent Data Chips remain the existing separate supply-credit balance; mission-local gold is unchanged. No conversion between currencies.

Older clients can still interpret the legacy fields at their historical separate spending rules. New and old clients use the same account revision and cross-tab protections; a stale copy cannot recreate value on the server. The old upstream server-paid draw modes that are not offered by this self-hosted release are not enabled or assigned a new payment protocol.
