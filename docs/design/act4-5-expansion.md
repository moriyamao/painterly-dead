# The last night shift

Build against `abb86ae`. Each drawing shares its coordinates with the adjacent JSON. Read the dashed routes as clear centre lines through the additions. The slate rooms retain their existing fittings and encounters. North is up, except on the bus where the nose points right.

## 04 · Give Nena her route back

[Plan](depot-expansion.svg) · [Dimensions and dialogue](depot-expansion.json)

Keep Nena beside the bus. The pump is visible behind her. Through the new door beside it, six empty coaches face the same way. Bring the can back from the orange mat across the yard. A roof dips on the return journey. Nothing jumps down. The sheltered side passage gives a longer way around the buses.

Fill, pour and fetch the workshop fuse as before. Keeping the fuse close means the player can witness Ben turning. If he warned Carlo, keep Carlo clear. After fitting the fuse, follow the blue line out of control, through lost property and into dispatch for the gate key. Return through the seats or risk the blind doorway again. Unlock, defend for 64 seconds, board. Keep the bite at second 50.

## Between stops · The Bell Pull

[Cabin](bus-ride.svg) · [Attack timings, cast and script](bus-ride.json)

After the folding door shuts, give Ines ten seconds to tend to Mr. Okafor. Somebody rings for a stop. Nena knows the bell is disconnected. In the rear glass the player sees the yellow loop that struck it.

The first two attacks teach where to look. The next two pull the rail down over whichever end the soldier chose. Finally the face comes through the vent and the safest place to stand is away from the easiest shot. Each broken grip leaves visible damage. Let the player dodge, then cut the trapped hand with the knife or hit it with the old pipe. Allow a single deliberate shot to do the same job. No health bar. When the loop falls inside, let Joy ask for a stop Nena cannot give her.

## 05 · Follow the people who missed the boat

[Plan](harbour-expansion.svg) · [Dimensions and dialogue](harbour-expansion.json)

Leave the shed and goodbye intact. Give Ines room to finish before Theo suggests the fish pier. Walk along the raised hull to the orange dinghy. A loose hook knocks twice. It stops on the return. Find the key on the white market forklift, then cut through the terminal to the old dock gate. The cashier sent Nan away. Her folded shirt in the waiting room tells us she stayed. Leave the tower, Joy’s rescue, Undertow, rope and boarding on the original jetty.

## Build checks

- Replace four pickup positions in `chores.ts` and their hints there, in `story.ts` and in Nena’s `driver:gate` dialogue. Test early collection and old saves with each item already held. Keep the locker axe and original forklift.
- In `floors.ts` use GROUNDS order **x min, x max, z min, z max**. Depot uses [-7.6,43.6,-39.6,74.6], harbour [0,60,-36,79]. Retain offsets and floor boundaries. In `harbour-quay.ts` split both overlapping water boxes at the east edge. Mask non-walkable water and the voids between depot wings. Test both directions at every seam with followers.
- Prototype the stationary cabin first. Test both Carlo outcomes, both melee kits at zero ammo, a missed warning, pause, death and reload, and exactly one fresh harbour arrival. Check that nobody else takes damage and Joy’s later choice remains open. Recycle street panels, use painted light only and profile Medium at 720p before adding detail.
