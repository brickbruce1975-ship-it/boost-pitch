import type { Actions } from "./types";

/**
 * Aerial pitch guard (input layer only — `sim.ts` is untouched, so Unity parity and
 * deterministic sync are unaffected).
 *
 * W/S drive both throttle and in-air pitch. Players hold W while driving, so without a
 * guard every jump tilted the nose up (measured: ~48° on a plain jump, the 66° clamp with
 * boost, which launched the car ~15 m into the air).
 *
 * Rule: a throttle direction that was already held when the car left the ground does not
 * pitch the car in the air. Releasing or reversing it arms pitch for the rest of that
 * airtime. The frame a jump is pressed in the air still sees the raw stick, so forward /
 * backward dodges keep their direction.
 */
export type AerialGuard = {
  /** Throttle sign held at takeoff that is still suppressed (-1, 0 or 1). */
  lockedSign: number;
  /** Jump state on the previous step, to detect a fresh press. */
  jumpWasHeld: boolean;
};

export function createAerialGuard(): AerialGuard {
  return { lockedSign: 0, jumpWasHeld: false };
}

function signOf(value: number): number {
  if (value > 0.05) return 1;
  if (value < -0.05) return -1;
  return 0;
}

export function guardAerialPitch(guard: AerialGuard, actions: Actions, onGround: boolean): Actions {
  const sign = signOf(actions.throttle);
  const jumpPressed = actions.jump && !guard.jumpWasHeld;
  guard.jumpWasHeld = actions.jump;

  if (onGround) {
    // Whatever is held when the wheels leave the ground becomes the locked direction.
    guard.lockedSign = sign;
    return actions;
  }

  if (guard.lockedSign !== 0 && sign !== guard.lockedSign) {
    // Released or reversed in the air: the player is now steering pitch on purpose.
    guard.lockedSign = 0;
  }

  if (guard.lockedSign === 0 || jumpPressed) return actions;
  return { ...actions, pitch: 0 };
}
