import { Group, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Scene, Timer, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { COLOURS, stations, type Station } from "./stations.ts";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>("view"), slider = find<HTMLInputElement>("slider");
const reading = find("reading"), sliderName = find("slider-name");

const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = NeutralToneMapping;
renderer.setClearColor("#ffffff");
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.01, 10), controls = new OrbitControls(camera, canvas);
scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.02).texture;
scene.environmentIntensity = 0.6;
Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 0.12, maxDistance: 3, maxPolarAngle: 1.55 });

const groups = new Map(stations.map((station) => [station, new Group().add(...station.objects)]));
scene.add(...groups.values());

let shown: Station;

function button(parent: HTMLElement, name: string, act: () => void) {
  const element = Object.assign(document.createElement("button"), { type: "button", onclick: act });
  parent.append(element);
  return { element, name };
}

const tabs = stations.map((station) => button(find("stations"), station.name, () => show(station)));
for (const { element, name } of tabs) element.textContent = name;

const swatches = Object.entries(COLOURS).map(([name, colour]) => button(find("colours"), name, () => {
  shown.source.color.set(colour);
  press(swatches, name);
}));
for (const { element, name } of swatches) {
  element.ariaLabel = element.title = name;
  element.style.setProperty("--colour", COLOURS[name as keyof typeof COLOURS]);
}

function press(buttons: typeof tabs, name?: string) {
  for (const { element, name: own } of buttons) element.ariaPressed = String(own === name);
}

function frame() {
  const { width, height, centre } = shown.frame, half = Math.tan((camera.fov * Math.PI) / 360);
  const distance = Math.max(height, width / camera.aspect) / (2 * half);
  controls.target.set(...centre, 0);
  camera.position.set(0.12, 0.22, 1).setLength(distance).add(controls.target);
}

function reset() {
  shown.reset();
  slider.value = String(shown.slider.start);
  shown.slider.set(shown.slider.start);
  const colour = `#${shown.source.color.getHexString()}`;
  press(swatches, Object.keys(COLOURS).find((name) => COLOURS[name as keyof typeof COLOURS] === colour));
}

function show(station: Station) {
  shown = station;
  for (const [own, group] of groups) group.visible = own === station;
  press(tabs, station.name);
  sliderName.textContent = station.slider.name;
  reset();
  frame();
}

slider.oninput = () => shown.slider.set(slider.valueAsNumber);
find("refill").onclick = reset;

new ResizeObserver(() => {
  const { clientWidth, clientHeight } = canvas;
  renderer.setSize(clientWidth, clientHeight, false);
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  frame();
}).observe(canvas);

show(stations[0]);

const timer = new Timer();
renderer.setAnimationLoop((time) => {
  timer.update(time);
  shown.update?.(timer.getDelta());
  reading.textContent = shown.reading();
  controls.update();
  renderer.render(scene, camera);
});
