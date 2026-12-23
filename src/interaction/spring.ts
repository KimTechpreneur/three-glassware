/** A number that follows a target with weight. From rest it speeds up, slows down and never swings past. */
export class Spring {
  value: number;
  speed = 0;

  constructor(value: number) {
    this.value = value;
  }

  /** Moves on by `seconds`. About `4 / rate` seconds close most of the gap. */
  toward(target: number, rate: number, seconds: number) {
    const gap = this.value - target, pull = (this.speed + rate * gap) * seconds, fade = Math.exp(-rate * seconds);
    this.speed = (this.speed - rate * pull) * fade;
    this.value = target + (gap + pull) * fade;
  }

  stopAt(value: number) {
    this.value = value;
    this.speed = 0;
  }
}
