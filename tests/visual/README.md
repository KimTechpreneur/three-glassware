# Visual tests

`npm run test:visual` draws every case in `cases.ts` in headless Chrome and compares it with the picture in `pictures/`. Add a name after the command to run some of them, for example `npm run test:visual -- beaker`.

A new case is one line in `cases.ts`.

It also draws water in a burette at eye level, on a white page and on a dark one. The edge that stands out most has to be within 0.05 mL of the real reading.

## When a picture fails

Look in `failed/`. There is the new picture, and a copy with the changed pixels in red.

If the change is wrong, fix the code. If you meant it, run `npm run test:visual -- --update`, look at the new pictures, and commit them with the change that caused them.

Chrome draws in software here, so the graphics card does not matter. Fonts do, because the glass is printed with the system font. The stored pictures are made on Windows, and CI checks them on Windows. On another system, expect differences in the printed marks.

Set `CHROME_PATH` if Chrome is not in its usual place.
