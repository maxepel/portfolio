# Portfolio

A static portfolio page for four projects: Content Finder, Canvas Widget,
Questboard (Node Maps), and Disneyland Papercraft. Each one has something you
can try on the page.

**Live page:** https://maxepel.github.io/portfolio/

The site is everything in [`demos/`](demos/), with [`demos/index.html`](demos/index.html)
as the entry. [`.github/workflows/pages.yml`](.github/workflows/pages.yml) deploys
it to GitHub Pages on every push to `main`.

## Disneyland Papercraft 1.0.9 download

The game is built with Godot 4.7 from a separate repository and published as
release files here:

- [Windows](https://github.com/maxepel/portfolio/releases/download/disney-v1.0.9/Disneyland-Papercraft-Setup.exe)
- [Mac](https://github.com/maxepel/portfolio/releases/download/disney-v1.0.9/Disneyland-Papercraft-Mac.zip)

Version 1.0.9 fixes the photo score cards (they settle back to size after a
shot and every score lines up), makes a Pirates crew member who runs out of dice
fade out completely, completes a navigation waypoint when the guest walks past
its mark, and advances Sunny's castle-photo line with E. It includes everything
from 1.0.8 and earlier releases.

No Godot install needed. The Windows installer asks where to put the game (the Desktop by default) and places one file there.

## Run locally

```bash
npx http-server demos -p 8137 -c-1
```

Then open http://localhost:8137.

## Credits

Third-party fonts, models, audio, and libraries are credited in the `CREDITS`
and `LICENSE` files next to them in `demos/`.
