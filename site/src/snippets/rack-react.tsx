declare const TUBES: number;
// ---cut---
import {
  Held, TestTube, TestTubeRack,
} from "three-glassware/react";

const places = [...Array(TUBES).keys()];

export function Rack() {
  return (
    <TestTubeRack>
      {places.map((place) => (
        <Held key={place} at={place}>
          <TestTube
            defaultVolume={3 * (place + 1)}
            color="COLOUR"
          />
        </Held>
      ))}
    </TestTubeRack>
  );
}
