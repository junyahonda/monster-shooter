# Monster Shooter

A first-person monster-catching arena set in Wildspark Reserve. Focus on shooting: every defeated wild monster has a chance to join your collection automatically without ever releasing any monster. Pyrokit and Aquafin start at level 1. Your strongest 5 collected monsters automatically fill your active blaster slots, while any additional species stay in your reserve and can climb into the top 5 as duplicate catches level them up (+20% base damage per level gained).

Common monsters have a 60% catch chance, Rare monsters 35%, and Legendary monsters 22%. There are 16 monsters to catch—including Venospore (acid globs), Ferrox (heavy slugs), Magmadon (explosive lava shells), Tempestus (storm bolts), and Voidmaw (singularity orbs)—plus 5 gun types you can switch anytime with **G** or **Right-Click**: Pulse Blaster, Scatter Cannon, Rail Rifle, Gatling Repeater, and Nova Launcher.

Your active monster cycles through occupied slots every five seconds of play. Pausing stops the timer until play resumes, and manually selecting a slot (`1–5` or scroll) restarts it.

## Combat and radar

- **Dash with Shift.** Burst in your movement direction, or straight ahead if standing still. The dash protects you from damage for a quarter second and recharges in 2.2 seconds. Track the cooldown beside suit integrity.
- **Aim for the head or upper core.** Direct hits to a monster's weak point deal 1.5× damage and show a gold **CRIT**.
- **Keep shooting for elemental reactions.** Compatible shots automatically use a status already on the target, so no manual swap is required. Fire or magma against a slowed target, or water or ice against a burning one, creates a **Vaporize** burst with area damage and knockback. Volt or storm against a burning target, or fire or magma against a shocked one, causes **Overload** and damages nearby monsters. Earth or steel **Shatters** slowed or rooted targets for heavy damage. Fire, magma, or solar shots trigger **Toxic Ignite** on venom-primed targets.
- **Check the corner radar** for arena bounds, maze walls, and your facing direction. Red dots are wild monsters, gold diamonds are shiny monsters, purple triangles are Apex monsters, and cyan rings mark Wildspark boon orbs.

## Expedition

Fight through ten zones, from the Glimmerfields to Solar Crown. Pass through the giant trees of Whispering Canopy, the broken columns of Sunken Ruins, the jagged Obsidian Wastes, and the floating Astral Spire. Each zone has two waves with different monster mixes, formations, and scenery, culminating in five Apex bosses across the expedition—Apex Tempestus, Apex Magmadon, Apex Voidmaw, Apex Aetherwing, and Apex Solarion.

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
| Shift | Dash |
| Mouse | Aim |
| Left click / F | Fire |
| G / Right click | Switch gun type |
| 1–5 / Scroll | Switch your active slot |
| Q | Use your active ability |
| Escape / P | Pause |
| M | Mute / unmute sound |

Click **Resume expedition** or **Resume Endless Mode** to return from pause. The start and pause menus include SFX volume and mouse sensitivity; those settings and mute are saved in the browser.

If pointer lock is unavailable, drag the arena or use the arrow keys to aim; click without dragging or press F to fire.

## Build and deploy

`npm run check` runs the type check, gameplay rule tests and production build. Run `npm run preview` to play the built version locally.

The Pages workflow verifies PRs and deploys `dist` on pushes to `main`. Set GitHub Pages **Source** to **GitHub Actions** and set the repository’s custom domain to `monster-shooter.junyahonda.com`. The built site includes `public/CNAME`; the domain also requires a DNS CNAME targeting `junyahonda.github.io`.
