import { useState, type ReactNode } from "react";
import { Footer } from "@/components/footer.tsx";
import { MenuIcon } from "@/components/icons.tsx";
import { LiquidPicker } from "@/components/liquid-picker.tsx";
import { Nav } from "@/components/nav.tsx";
import { Playground, pour } from "@/components/playground.tsx";
import { SceneChooser } from "@/components/scene-chooser.tsx";
import { Shelf, ShelfItem } from "@/components/shelf-item.tsx";
import { Split } from "@/components/split.tsx";
import { ThemeSwitch } from "@/components/theme-switch.tsx";
import { Answer } from "@/components/ui/accordion.tsx";
import { Button } from "@/components/ui/button.tsx";
import { CommandLine } from "@/components/ui/command-line.tsx";
import { Figure } from "@/components/ui/figure.tsx";
import { Kbd } from "@/components/ui/kbd.tsx";
import { ScaleSlider } from "@/components/ui/scale-slider.tsx";
import { Segmented } from "@/components/ui/segmented.tsx";
import { Sheet } from "@/components/ui/sheet.tsx";
import { Slider } from "@/components/ui/slider.tsx";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tabs.tsx";
import { View } from "@/components/view.tsx";
import { addScene, INSTALL } from "@/content/commands.ts";
import { ITEMS } from "@/content/items.ts";
import { ANSWERS } from "@/content/limits.tsx";
import { useLiquidColour } from "@/lib/use-liquid-colour.ts";
import type { Pouring } from "@/stage/acts/pouring.ts";

const COLOURS = [["Page", "bg-page"], ["Raised", "bg-raised"], ["Line", "bg-line"], ["Soft ink", "bg-soft"], ["Ink", "bg-ink"], ["Liquid", "bg-liquid"], ["Liquid text", "bg-liquid-text"]];

const Part = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="grid gap-8 border-t border-line py-16">
    <div>
      <h2 className="text-title font-semibold">{title}</h2>
      {note && <p className="mt-3 max-w-[44rem] text-soft">{note}</p>}
    </div>
    {children}
  </section>
);

const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-4">{children}</div>;

function Scene({ theme }: { theme?: "light" | "dark" }) {
  const [act, setAct] = useState<Pouring>();
  useLiquidColour(act, theme);
  return <View act={pour} hands onAct={setAct} still="pouring" label="A beaker and a conical flask." className="absolute inset-0" />;
}

async function pink() {
  const act = await (await import("@/stage/acts/titration.ts")).Titration.make();
  act.base = 26;
  return act;
}

/** Every component of the site in its states. */
export function Kit() {
  const [tilt, setTilt] = useState(50), [line, setLine] = useState(0.5), [share, setShare] = useState(30), [choice, setChoice] = useState("softbox");
  return (
    <>
      <Nav />
      <main id="page" className="page pt-32">
        <h1 className="text-display font-semibold">Components</h1>
        <p className="mt-6 mb-20 max-w-[36rem] text-lead text-soft">Every part of this site in its states. All live glass on this page shares one canvas.</p>

        <Part title="Colour and type" note="Pink means liquid. Everything else is ink.">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-7">
            {COLOURS.map(([name, colour]) => (
              <p key={name} className="text-small"><span className={`mb-2 block h-16 rounded-m border border-line ${colour}`} />{name}</p>
            ))}
          </div>
          <Row><ThemeSwitch /><LiquidPicker /></Row>
          <div className="grid gap-5">
            <p className="text-ending font-medium">50.00</p>
            <p className="text-display font-semibold">First headline</p>
            <p className="text-title font-semibold">Second headline</p>
            <p className="text-number font-medium">135.9</p>
            <p className="text-heading font-semibold">Third headline</p>
            <p className="max-w-[36rem] text-lead">Lead. Set a volume in mL and the liquid finds its height.</p>
            <p className="max-w-[36rem]">Text. Tip the glass and it pours. Open a tap a little and it drips.</p>
            <p className="max-w-[36rem] text-small text-soft">Small. The tube is 61 cm tall.</p>
            <code className="text-code">beaker.volume = 150</code>
          </div>
        </Part>

        <Part title="Buttons">
          <Row>
            <Button>Start with the guide</Button><Button kind="line">View on GitHub</Button><Button kind="bare">Copy a link</Button>
            <Button disabled>Not now</Button><Button kind="line" disabled>Not now</Button>
          </Row>
          <Row><Button size="s">Fill it again</Button><Button size="s" kind="line">Fill it again</Button><Button size="s" kind="bare">Fill it again</Button></Row>
        </Part>

        <Part title="Commands" note="Long ones wrap after a slash and are never cut off.">
          <CommandLine command={INSTALL} label="Copy the install command" />
          <CommandLine command={addScene("pouring-beaker", "npm")} label="Copy the command" className="max-w-[26rem]" />
        </Part>

        <Part title="Controls">
          <div className="grid gap-10 lg:grid-cols-2">
            <ScaleSlider label="Tilt" value={tilt} max={120} step={1} line={5} linesPerNumber={3} format={(value) => `${value}°`} onChange={setTilt} note={{ at: 39, text: "pours from 39°" }} />
            <div className="grid content-start gap-2">
              <Slider label="Volume" value={share} max={200} step={1} format={(value) => `${value} mL`} onChange={setShare} />
              <Slider label="Empty" value={0} max={200} step={1} format={(value) => `${value} mL`} onChange={() => {}} />
            </div>
          </div>
          <Row>
            <Segmented label="Reflections" value={choice} onChange={setChoice} choices={{ window: "Window", softbox: "Softbox", room: "Room" }} />
            <Figure caption="mL in the beaker">135.9</Figure>
            <Kbd>Ctrl K</Kbd>
            <Sheet title="A panel" trigger={<Button kind="line" size="icon" aria-label="Open the panel"><MenuIcon /></Button>}><p className="text-soft">It comes in from the side.</p></Sheet>
          </Row>
          <Tabs defaultValue="one">
            <TabList><Tab value="one">Three.js</Tab><Tab value="two">React</Tab><Tab value="three" disabled>Later</Tab></TabList>
            <TabPanel value="one" className="pt-4 text-soft">One line slides to the chosen tab.</TabPanel>
            <TabPanel value="two" className="pt-4 text-soft">The arrow keys work too.</TabPanel>
          </Tabs>
        </Part>

        <Part title="Playground" note="Drag the scale or use the arrow keys. The code follows."><Playground /></Part>

        <Part title="Shelf" note="At rest an item is half full. It fills to its top mark when you point at it or reach it with the keyboard.">
          <Shelf>{ITEMS.map((item) => <ShelfItem key={item.slug} item={item} />)}</Shelf>
        </Part>

        <Part title="Light and dark" note="One scene drawn twice, once in each studio."><Split share={line} onShare={setLine} className="h-120">{(theme) => <Scene theme={theme} />}</Split></Part>

        <Part title="End point" note="The titration after 26 mL. This picture also stands in for it in browsers without WebGL.">
          <View act={pink} still="past-end-point" label="A burette over a flask with pink liquid." className="h-120" />
        </Part>

        <Part title="Scenes"><SceneChooser /></Part>

        <Part title="Questions">
          <div className="lg:ml-[50%]">{ANSWERS.map(({ question, answer }, i) => <Answer key={question} question={question} open={!i}>{answer}</Answer>)}</div>
        </Part>
      </main>
      <Footer />
    </>
  );
}
