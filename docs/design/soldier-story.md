# The soldier's own story

Approved by the owner on 27 December 2026 ("add em all"). It runs through the whole campaign and adds about 12 to 15 minutes. Everyday speech, full sentences, no unexplained terms, no health bars, as creepy as possible, bosses not easy.

## Who

The player is **Sergeant Reyes** (they/them; Base says "Sergeant" or "Reyes"). Four soldiers went in on Wednesday night to fetch the same people from Marrow Court. They stopped answering after two hours. Base only tells Reyes so when the first of them is found.

- **Private Cruz**: dead at the checkpoint on 28th Street, sitting against a sandbag. Helmet, dog tags.
- **Private Manalo**: the one with the long rifle. Dead on the balcony of the hotel, where they covered the others.
- **Corporal Dizon**: alive. Hiding across 9th Avenue from the hotel. Hurt in the leg, and later bitten or not depending on nothing: Dizon is only wounded.
- **Bautista**: Reyes's friend since training, and the biggest of them. Carried everybody's gear. Held the clinic gate so that Dizon could crawl away, and turned in full armour.

## Order of play

| Step | New? | What happens |
|---|---|---|
| `drop` | | At the checkpoint: Cruz's body, tags, recorder 1. Base: "There was a team before you." |
| `card` | | The card in the hotel, as now. Recorder 2 in the doctors' room. |
| `cover` | **new** | Dizon calls on the short radio from across the avenue. Up the hotel stairs to the balcony, where Manalo lies beside the long rifle. Cover Dizon's run to the clinic. |
| `breaker` | | As now. Recorder 3 in the switch room. |
| `ward` | | In the clinic Dizon lies in ward 1. Talk, and one choice (below). Then the card reader. The first two pushes as now. |
| `bautista` | **new** | At the third push the gate jams at two thirds, and Bautista comes out of ward 4. The gate goes on once he is down. His tags. |
| `valve`, `court` … | | As now. |
| `gate` → `orders` | **new, depot** | With the fuse in, the radio in the control room comes back: it is Base. One choice (below). |
| `signal`, `hulk`, `ferry` | changed | What was chosen comes back. |
| `done` | changed | The last shot is the tags. |

## Choices, kept in `game.said`

**Dizon** (`corporal:medkit`, `corporal:ammo`, `corporal:stay`; exactly one)
- *Medkit or two bandages* → Dizon lives. Tells Reyes that the armour is only strapped at the back. During `hulk` the pilot makes one pass because Dizon talked them into it, and Dizon is on the radio at the end.
- *Take the ammo* (45 rifle rounds, a grenade) → Dizon says it is fine. At the depot the radio plays what Dizon sent afterwards, alone in the clinic.
- *Stay* → Reyes sits with Dizon to the end. Dizon tells about Bautista and the straps, and gives the tags and a letter. Nothing else is gained.

**Base's order** (`base:yes`, `base:no`)
- "One helicopter, one seat. Leave them at the depot and come out alone."
- *Yes* → nobody is told. At `ferry` the helicopter waits at the end of the dock for 45 seconds. Getting in ends the game alone. Not getting in breaks the promise, and Base says so.
- *No* → Base shuts the radio off. Nothing comes, unless Dizon lives.

## The last shot

The tags of everybody Reyes found, laid out in a row on the deck in the first sun: Cruz, Manalo, Bautista, and Dizon's if Dizon died. Fewer if they were left lying. With the helicopter ending they lie on the empty seat beside Reyes. The end text has one line for the squad and one for the order.

## Contracts between the parts

- `src/monsters/armor.ts`: `ZType` `'armor'`. `g.spawnZombie('armor', x, z)`. State names of its own. From the front, bullets and blades spark off and do nothing except stagger after 6 hits in 2 s; its back (more than 110 degrees off its facing) takes full damage and double on the straps; grenades and fire bottles always hurt and turn it round. Shield bash, slow heavy walk, a short charge that ends stuck in whatever it hits (its back open for 1.8 s). Not instantly killable by takedown. Drops nothing.
- `src/cover.ts`: `class Cover { on; begin(); update(dt); near(); done; complete(); }`, step `cover`. While `on`, the player is held on the balcony like in `ride` (no walking), looks and shoots the long rifle through a scope. Losing Dizon restarts the mission, not the run.
- `src/squad.ts`: everything else.
