/** Everything about the game that a rules committee can change. The engine hard-codes none of it. */
export interface Rules {
  periods: number;
  periodSeconds: number;
  overtimeSeconds: number;
  shotClock: number;
  /** Shot clock after an offensive rebound or a non-shooting defensive foul, if less remains. */
  shotClockReset: number;
  foulLimit: number;
  /** Team foul in a period from which a non-shooting foul earns a one-and-one. null = never. */
  oneAndOneAt: number | null;
  /** Team foul in a period from which a non-shooting foul earns two free throws. */
  doubleBonusAt: number;
  /** Team fouls carry from the last regulation period into overtime. */
  foulsCarryToOvertime: boolean;
  /** First stoppage below each of these marks is a media timeout. */
  mediaTimeoutsAt: readonly number[];
}

/** NCAA men's rules: two 20-minute halves, one-and-one at 7 team fouls, two shots at 10. */
export const MENS_RULES: Rules = {
  periods: 2,
  periodSeconds: 20 * 60,
  overtimeSeconds: 5 * 60,
  shotClock: 30,
  shotClockReset: 20,
  foulLimit: 5,
  oneAndOneAt: 7,
  doubleBonusAt: 10,
  foulsCarryToOvertime: true,
  mediaTimeoutsAt: [16 * 60, 12 * 60, 8 * 60, 4 * 60],
};
