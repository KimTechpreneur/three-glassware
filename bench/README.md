# Benchmark

`npm run bench` times 1, 10 and 50 vessels, calm and pouring, in headless Chrome, and prints a table. It takes about half a minute. Close other heavy programs first, and compare numbers from the same computer only.

- `script ms`: time the processor spends on a frame, which is the pours and `renderer.render`.
- `frame ms`: the same, plus waiting until the picture is drawn.
- `/6`: the processor slowed 6 times, to stand in for a cheap phone. The graphics chip is not slowed, so a real phone can be slower.
- `texture MB`: the printed marks, with mipmaps.

Set `CHROME_PATH` if Chrome is not in its usual place.
