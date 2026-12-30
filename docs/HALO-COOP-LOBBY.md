# Halo Survivor Private Co-op Lobby — Issue 22

The actual private same-origin service uses one distinct Google identity per
player. HTTP Create and Join reserve a room/seat, but do not prove that an
authenticated WebSocket hello or virtual peer channel has completed.
A reservation awaiting transport is explicitly Reconnecting and cannot mark
Ready. The directory atomically rejects a native Ready=true request from an
offline seat; existing foreign-origin, account-scope, build and run fences stay
in place. No Production feature flag or save data is changed.

The host and guests can see the authoritative lobby roster, while the local
connection requires an authenticated relay. Start remains host-only and needs
every member online and Ready, plus the existing peer and committed-run checks.
Transient HTTP/auth/network errors do not imply room closure. Only an exact
current, pre-run room read with no-room (404) or not-member (403) retires the
obsolete local reservation, stops its socket retries and returns to Create/Join.
A host refresh in the same tab can recover its exact still-valid invitation
from session storage bound to that verified room and account; a different
account/room cannot reuse it. No invitation code or identity enters diagnostics.

Copy diagnostics reports lobby phase, roster count, connected count, Ready count,
local relay state and whether the last membership observation is current. The
players count represents lobby members before actual gameplay, and game players
once playing. A successful HTTP status with a connecting relay is not a
successful session. The old diagnostics counted gameplay objects only, so zero
players while in a lobby was not proof that Join failed.

## Reproduce and verify locally

- Node 22.23.1 or the deployment's pinned Node 24; install server dependencies
  with `npm ci --prefix server --ignore-scripts --no-audit --no-fund`.
- `node --test tests/halo-coop-backend.test.mjs tests/halo-private-coop-credit.test.mjs`.
- Using the established local Playwright Chromium fixture, run
  `node tests/halo-coop-lobby-reliability-browser.mjs` and the full existing
  `node tests/halo-native-coop-browser.mjs` with PLAYWRIGHT_MODULE,
  CHROMIUM_PATH and a private SCREENSHOT_DIR.
- The real HTTP/WS fixture denies only upgrade requests, proves truthful
  Connecting/Ready denial and eventual authenticated recovery, same-tab host
  code after refresh, distinct guest readiness and real socket interruption,
  then actual host lease expiry and local recovery. No clock or database
  manipulation. The existing full native suite exercises real two-account
  host/join/start, keyboard/touch play, reconnection and separate save credit.
- On deployed Canary, use two distinct Google test accounts, host then share
  the code to the other device, confirm both connected, both Ready, Start
  available for host only, and actual run. Do not use the same Google account
  as two players. Actual external Google credentials and the owner's saves
  are never accessed by automated tests.

Source scope: private lobby/diagnostic flow and native readiness guard. No
unreviewed runtime or Production release; no claim of real external Google
identity test unless explicitly verified separately.

PM revision 2: the actual Ready, Mode select and Start Run control boxes share
the same height and top edge. Native viewport geometry assertions cover
Full, both tablet orientations and landscape phone; phone portrait retains
the existing rotation gate. Relay/readiness behavior is unchanged.

PM revision 3: native same-origin WebSocket state cadence was 4 Hz (not the
WebRTC direct mode suggested by the old diagnostics). An 8 Hz healthy native
relay with unchanged slow/congested fallback, existing socket high-water
checks and a conservative 40-frame/1 MiB rolling whole-state reservation
leaves the reliable gameplay fact channel and small keep messages untouched.
Calibrated source-clock timing and a modest extra guest-only interpolation
margin affect replica presentation only; local input and simulation sampling
remain unchanged. Copy Diagnostics reports transport, recent completed draw
cadence and guest applied-state cadence locally, with no account/room data.

Run `node tests/halo-native-guest-motion-browser.mjs` with the same isolated
Chromium fixture as above. It profiles actual host/guest motion, applies a
bounded synthetic state/ping delay, and checks real state progress through
a duplicate-state burst without closing the control connection. It does not
claim the owner's real device frame rate.
