# BLACKOUT
First-person browser horror for one to six players. Each round draws one main creature and one or two lesser threats. Find the matching tools, bind and capture the creatures in that round, then escape through the gate at the end of the front courtyard. All survivors arrive outside, facing the mansion. The host browser runs the game simulation. Public and invite-only rooms use WebRTC with an HTTP relay fallback for game state.

## Contents
- `app/index.html`: game UI, menus and HUD.
- `app/game.js`: game logic, host networking, and rendering.
- `app/characters.js` / `app/creature-realism.js`: procedural articulated survivor and monster meshes; material/lighting shaders and sprite cache.
- `app/mansion.js`: deterministic three-floor map, collision, and compatibility art.
- `app/mansion-renderer.js`: WebGL 2 mansion, lighting, and surface materials. Browsers without WebGL 2 use the Canvas 2D renderer.
- `app/haunting.js`: creature behavior, tool placement, and capture events.
- `app/game-audio.js` and `app/sound/`: positional audio, in-round Mimic recording, and [CC0 source credits](app/sound/SOURCES.md).
- `worker/index.js`, `drizzle/`: lobby/signaling API and schema.
- `dist/`: deployable Worker build.
- `tests/`: focused regression checks.

## Running the local copy
Install Node.js 22.13+ (24 LTS recommended) if it isn't already available. Open **Start Blackout.cmd** or run `node scripts/local-server.mjs` in the project folder. Open http://127.0.0.1:8791/. This uses ephemeral local SQLite data and is intentionally loopback-only, so it does **not** create an internet-accessible room. Run two browser tabs locally to test host/join. The hosted site is the internet multiplayer build.

## Creature guide and items

Open Creatures to inspect the five main creatures and any lesser threats you have seen or captured in this browser. Compare models lets you rotate and zoom two creatures together. Select an inventory slot or pick up a small object, then press Q to drop it or G to throw it forward.

## Build and test
Run `node scripts/build.mjs` to assemble the Worker and migrations, then `node scripts/validate-artifact.mjs` and `node --test tests/*.test.mjs`. The deployable build runs on the Sites Worker host. No deployment credentials are included.

Use WASD to move, the mouse to look, and Shift to sprint and C to toggle crouching. Press E to open and close nearby unlocked doors, windows, cupboards, wardrobes, drawers and crates, or take a tool. Walk directly onto any staircase to climb or descend between floors; no interaction button or teleport is needed. Closed passage doors block movement; an occupied opening cannot close. The host synchronizes these states. Face the matching creature and press E to bind it. Move closer and press E again before it breaks free. Press I for your 5×5 inventory and P for the pause menu, adjustable field of view (70–110°, default 90°), controls, microphone settings, and Leave Game. Solo play pauses while these screens are open. In co-op, the round continues. On touch, use the stick, swipe to look, tap Crouch to toggle, and tap Use. On a controller, use both sticks and the western face button to interact.

Break line of sight before pressing E to hide under a bed, in a wardrobe, or behind a curtain. Crouch and move underneath a two-drawer desk to hide without a button prompt. You can look around while hidden. Deep shade conceals you at a distance. Searching creatures can spot you up close, especially when you stand. The Crawler and Ember see into shadows, and sound can draw any creature toward you. Creatures search around your last known location for five to ten seconds and stay inside the mansion. Main creatures are just slower than a sprint and eliminate you on a second hit. Lesser creatures are slower and only knock you down.

Proximity voice is optional and requires a direct peer connection. Loud speech can reveal your position. Creatures react to microphone volume even with Mimic capture off. Mimic capture is a separate opt-in and samples short sections of your own microphone only in rounds with a Mimic. The host keeps the latest clip in memory for the round, and turning capture off or muting clears that clip. Clips travel over the direct game connection and are excluded from the HTTP relay and room database.

Unlit corners have deep visible shadow pockets; the HUD displays a crossed-out eye for hidden, an open eye for exposed, and an alert eye when a creature can see you. Night-vision creatures and noise remain threats. Players emit no light. Use the mansion’s fixtures, windows and flashes of lightning to navigate.

Each active creature has three matching consumable defensive charms scattered across the three floors. Face the creature and use E (or the interaction control) when a defense is offered. Effects temporarily daze, repel or disrupt pursuit. Correct capture tools take priority when in range; repellents never bind or capture. Ward salt remains a universal single-use emergency item.

There is one tiled bathroom per floor. Hide behind a bathtub curtain after breaking sight. Opening a medicine cabinet reveals one randomized matching defensive item on its shelf; closing it hides the remaining item and re-opening cannot duplicate it. Carpet has softer footsteps, wood and tile retain their surface-specific footsteps. Exterior windows appear in singles or pairs separated by solid wall sections; room corners are kept clear.

### Survivor mesh attribution
- Adult head and neck topology adapted from the MakeHuman Community core `base.obj` (CC0, September 2020), [source](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj), [license](https://static.makehumancommunity.org/about/license.html). Only cropped head/neck geometry was used, decimated for three levels of detail. All faces are morphed and shaded in Blackout, with original procedural clothing, hair and locomotion; no external image textures or runtime download dependency.

- The six continuous clothed rigs use MakeHuman Community CC0 base body, adult shape targets, default rig and skin weights, system clothing, shoe proxies, and system diffuse skin/fabric textures. [MakeHuman system assets and licenses](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Adult meshes and authored UVs are locally fitted and decimated; skin maps are masked to the head, neck, hands, exposed arms and the cropped-top waist region only, and the compressed texture atlas is embedded. No runtime third-party requests.

The survivor outfit update separates authored shirt and trouser meshes, uses fitted trouser cuffs and actual shoe shells without the protruding sock proxies, and gives the adult female presets fitted crop tops with a textured midriff.

Vera and Sienna use tailored adult morphs and authored CC0 MakeHuman hair meshes (ponytail, two bobs, long hair and braid) with a compressed alpha-cutout strand atlas and near/far levels of detail.

The two adult female defaults now use opaque, fitted scoop-neck tanks, warm UV-local makeup, moderated thigh shaping, and wavy or lifted-bun versions of their CC0 strand-mapped hair.

The female adult torso revision uses explicitly CC0 adult MakeHuman shape targets from the [MakeHuman anatomical asset directory](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/breast), blended and fitted to the existing opaque garments.

## Public game and source checkout

Play the internet multiplayer build at [Blackout](https://blackout.arcanezinnia128.chatgpt.site/). The [GitHub Pages game](https://garlicghostgames.github.io/blackout/) runs the same browser client directly. It uses the hosted Worker only for lobby and signaling requests; WebRTC gameplay and proximity voice remain direct peer connections. The Worker accepts cross-origin requests from the exact GitHub Pages origin, with no cookies or credentials required. Run `npm run build:pages` to regenerate `docs/index.html` and its local sound assets before publishing to Pages.

After cloning the source repository, run `npm run build` once to generate the ignored `dist/` folder before launching the local development server with `Start Blackout.cmd`. Local backup archives and generated build output are intentionally excluded from Git.
