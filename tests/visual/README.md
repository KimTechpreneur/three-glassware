# Visual tests

`npm run test:visual` draws every case in `cases.ts` in headless Chrome and compares it with the picture in `pictures/`. Add a name after the command to run some of them, for example `npm run test:visual -- beaker`.

A new case is one line in `cases.ts`.

It also looks closely at a few things, on white, grey and dark pages. These checks are in `looks.ts`:

- Water in a burette at eye level reads within 0.05 mL, by the edge that stands out most, and the rim above it is a clear line
- The surface of a liquid at eye level is one line without dots
- No liquid shows along the mouth of a tipped beaker
- Small numbers stand out by at least 3 to 1 from the liquid colours in the list there. Green on grey is still short of that, with 2.9 to 1

## When a picture fails

Look in `failed/`. There is the new picture, and a copy with the changed pixels in red.

If the change is wrong, fix the code. If you meant it, run `npm run test:visual -- --update`, look at the new pictures, and commit them with the change that caused them.

Chrome draws in software here, so the graphics card does not matter. The kit draws its own letters, so fonts do not matter either. The stored pictures are made on Windows, and CI checks them there.

Set `CHROME_PATH` if Chrome is not in its usual place.
