/** A value that glides to its goal without overshooting. */
export class Spring {
  value: number;
  goal: number;
  private speed = 0;
  private readonly pull: number;

  /** `pull` is how fast it closes in: 4 is slow and heavy, 16 is quick. */
  constructor(value: number, pull: number) {
    this.value = this.goal = value;
    this.pull = pull;
  }

  jump(value: number) {
    this.value = this.goal = value;
    this.speed = 0;
  }

  /** Moves on by `seconds` and says whether it is still gliding. */
  step(seconds: number) {
    const off = this.value - this.goal;
    if (Math.abs(off) + Math.abs(this.speed) < 1e-5) {
      this.jump(this.goal);
      return false;
    }
    const change = this.speed + this.pull * off, fade = Math.exp(-this.pull * seconds);
    this.value = this.goal + (off + change * seconds) * fade;
    this.speed = (this.speed - this.pull * change * seconds) * fade;
    return true;
  }
}
