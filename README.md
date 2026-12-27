# Monster Shooter

A first-person monster-catching arena set in Wildspark Reserve. Focus on shooting: every defeated wild monster has a chance to join your blaster automatically. Pyrokit and Aquafin start at level 1. A duplicate catch levels up the monster you already have and boosts its shot and ability damage by 20% of base damage per level gained. If you catch a new species when all four slots are full, choose which monster to replace or release the new catch.

Common monsters have a 60% catch chance. Rare Novaray (35%) brings twin plasma pulses and a Gravity Well that pulls enemies in. Legendary Solarion (22%) fires piercing sunlances and sets enemies ablaze with Solar Flare. Both have stronger attacks and more health than common ranged monsters.

There are 11 monsters to catch, including Terraclaw (splashing boulders), Galefinch (quick wind blades), Umbravex (seeking bolts that repair your suit), and Aetherwing (piercing prism bolts).

Your active monster cycles through occupied slots every five seconds of play. Pausing or choosing a replacement stops the timer until play resumes, and manually selecting a slot restarts it.

## Expedition

Fight through ten zones, from the Glimmerfields to Solar Crown. Pass through the giant trees of Whispering Canopy, the broken columns of Sunken Ruins, the jagged Obsidian Wastes, and the floating Astral Spire. Each zone has two waves with different monster mixes, formations, and scenery. Defeat Apex Solarion in the final wave to secure the reserve.

Clear both waves, then select **Enter [next zone]** to continue with the same score, captures, and crew. Each new zone repairs up to 35 suit integrity, raises the suit's maximum by 8, and shortens the time between shots by another 4% of the original firing interval. Your best score and furthest level are saved in the browser, but each new run starts at level 1.

## Endless Mode

Choose **Endless Mode** on the start screen to loop through all ten arenas. Waves grow larger and faster, rarer monsters appear more often, and an Apex joins every third zone. Clearing a zone automatically carries your crew and score to the next arena. The firing interval bottoms out at 45% of its starting value, and the browser keeps a separate best score and highest level.

## Play locally

Requires Node.js 22 or later and a desktop browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the displayed URL and choose **Expedition** or **Endless Mode**.

| Input | Action |
| --- | --- |
| WASD / Space | Move / Jump |
| Mouse | Aim |
| Left click / F | Fire |
| 1–4 / Scroll | Switch your active slot |
| Q | Use your active ability |
| Escape / P | Pause |
| M | Mute / unmute sound |

Click **Resume expedition** or **Resume Endless Mode** to return from pause. The start and pause menus include SFX volume and mouse sensitivity; those settings and mute are saved in the browser.

If pointer lock is unavailable, drag the arena or use the arrow keys to aim; click without dragging or press F to fire.

## Build and deploy

`npm run check` runs the type check, gameplay rule tests and production build. Run `npm run preview` to play the built version locally.

The Pages workflow verifies PRs and deploys `dist` on pushes to `main`. Set GitHub Pages **Source** to **GitHub Actions** and set the repository’s custom domain to `monster-shooter.junyahonda.com`. The built site includes `public/CNAME`; the domain also requires a DNS CNAME targeting `junyahonda.github.io`.
