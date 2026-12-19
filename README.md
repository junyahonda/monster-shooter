# Monster Shooter

A first-person monster-catching arena set in Wildspark Reserve. Weaken wild monsters with elemental ammo, catch them with capture spheres, and link them to your blaster. Pyrokit and Aquafin are your starting crew. Catch two more to fill your gun; after that, choose which slot to replace, or release the new catch to keep your party.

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
| Right click / E | Throw a capture sphere |
| 1–4 / Scroll | Switch your active slot |
| Q | Use your active ability |
| Escape / P | Pause |
| M | Mute / unmute sound |

Click **Resume expedition** to return from pause. The start and pause menus include SFX volume and mouse sensitivity; those settings and mute are saved in the browser.

If pointer lock is unavailable, drag the arena or use the arrow keys to aim; click without dragging or press F to fire. Hover the crosshair near a weakened monster and read the catch chance over its head. Spheres regenerate over time and defeated monsters refund one.

## Build and deploy

`npm run check` runs the type check, gameplay rule tests and production build. Run `npm run preview` to play the built version locally.

The Pages workflow verifies PRs and deploys `dist` on pushes to `main`. Set GitHub Pages **Source** to **GitHub Actions** and set the repository’s custom domain to `monster-shooter.junyahonda.com`. The built site includes `public/CNAME`; the domain also requires a DNS CNAME targeting `junyahonda.github.io`.
