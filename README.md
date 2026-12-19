# Monster Shooter

A first-person monster-catching arena set in Wildspark Reserve. Focus on shooting: every defeated wild monster has a chance to join your blaster automatically. Pyrokit and Aquafin start at level 1. A duplicate catch levels up the monster you already have and boosts its shot and ability damage by 20% of base damage per level gained. If you catch a new species when all four slots are full, choose which monster to replace or release the new catch.

Common monsters have a 60% catch chance. Rare Novaray (35%) brings twin plasma pulses and a Gravity Well that pulls enemies in. Legendary Solarion (22%) fires piercing sunlances and sets enemies ablaze with Solar Flare. Both have stronger attacks and more health than common ranged monsters.

Your active monster cycles through occupied slots every five seconds of play. Pausing or choosing a replacement stops the timer until play resumes, and manually selecting a slot restarts it.

## Expedition

Fight through six zones, from the Glimmerfields to Solar Crown. Each zone has two waves with different monster mixes, formations, and scenery. Wild monsters get tougher and faster as you progress. Defeat Apex Solarion in the final wave to secure the reserve.

Clear both waves, then select **Enter [next zone]** to continue with the same score, captures, and crew. Each new zone repairs up to 35 suit integrity, raises the suit's maximum by 8, and shortens the time between shots by another 4% of the original firing interval. Your best score and furthest level are saved in the browser, but each new run starts at level 1.

## Play locally

Requires Node.js 22 or later and a desktop browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the displayed URL and select **Enter the reserve**.

| Input | Action |
| --- | --- |
| WASD / Space | Move / Jump |
| Mouse | Aim |
| Left click / F | Fire |
| 1–4 / Scroll | Switch your active slot |
| Q | Use your active ability |
| Escape / P | Pause |
| M | Mute / unmute sound |

Click **Resume expedition** to return from pause. The start and pause menus include SFX volume and mouse sensitivity; those settings and mute are saved in the browser.

If pointer lock is unavailable, drag the arena or use the arrow keys to aim; click without dragging or press F to fire.

## Build and deploy

`npm run check` runs the type check, gameplay rule tests and production build. Run `npm run preview` to play the built version locally.

The Pages workflow verifies PRs and deploys `dist` on pushes to `main`. Set GitHub Pages **Source** to **GitHub Actions** and set the repository’s custom domain to `monster-shooter.junyahonda.com`. The built site includes `public/CNAME`; the domain also requires a DNS CNAME targeting `junyahonda.github.io`.
