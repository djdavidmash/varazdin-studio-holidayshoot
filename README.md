# Studio Varaždin · božićno fotografiranje

Landing page for Studio Varaždin's Christmas studio sessions (Advent 2026). Plain HTML/CSS/JS with no build step, hosted on Netlify. Bookings come in through Netlify Forms.

## Structure

```
site/
  index.html        page markup (Croatian)
  uvjeti/           Uvjeti rezervacije (booking terms)
  privatnost/       Obavijest o privatnosti (privacy notice)
  css/style.css     styles + both colour schemes (CSS variables)
  js/termini.js     available days and times  ← edit this to change the calendar
  js/main.js        booking form logic + colour toggle
  img/              photos, velvet texture, share image (og.jpg)
  fonts/            self-hosted Manrope + Playfair Display (latin-ext subset)
netlify.toml        publish dir and cache headers
```

## Common edits

- **Free days/times:** `site/js/termini.js`. Past days, and slots starting within 2 hours, hide themselves.
- **Prices / package names:** the tiles in `site/index.html` plus `PACKAGES` in `site/js/main.js`.
- **Max people (8):** `MAX_PEOPLE` in `site/js/main.js` and the note text in `index.html`.
- **Colours:** the two `--…` variable blocks at the top of `site/css/style.css`.
- **Snow:** drawn on a canvas behind the content, only over sections marked `data-snow` (hero and scenes). Sections with class `panel` sit above it.
- **Scene photos:** each scene card (`figure[data-slides]` in `index.html`) holds its photos as `<img class="slide">`; the first one has `is-on`. Add or remove an `<img class="slide">` and keep the number of `<i>` in its `.dots` the same. Photos change every 5.5 s, one card at a time, only while the card is on screen; tapping a card shows the next photo. Timing: `HOLD` and `GAP` in `site/js/main.js`.

## Colour toggle (development only)

The bar at the bottom of the page switches between **bordo** and **zelena**. You can also link straight to a scheme with `?boja=zelena`.
Once the client picks one, delete the `.devbar` block in `index.html`, the colour-toggle part of `main.js`, the inline `?boja` script in `<head>`, and set `data-theme` on `<html>`.

## Bookings (Netlify Forms)

Form name: `rezervacija`. Each submission includes package, scene, date, time, people, pet, price, name, phone and email. The email subject reads e.g. "Rezervacija: Subota, 19. prosinca u 13:00 · Zeleni kutak · Ana Horvat".
Submissions are listed under Netlify → Forms. Turn on email notifications there under *Form notifications*.

## Before go-live

- [ ] Remove `<meta name="robots" content="noindex, nofollow">` from `index.html`, `uvjeti/` and `privatnost/`
- [ ] Have the terms and privacy notice reviewed (drafted from standard practice: free cancellation up to 24 h, data kept 12 months)
- [ ] Remove the colour toggle (see above)
- [ ] Connect real availability; `termini.js` is static, so two people can pick the same slot
- [ ] Send customers an automatic confirmation email (Netlify Forms only notifies the studio)
- [ ] EN / DE / SL versions (the language buttons are placeholders for now)
- [ ] Point the domain (e.g. varazdin.studio) at Netlify and update `og:url` / `og:image` in `index.html`
