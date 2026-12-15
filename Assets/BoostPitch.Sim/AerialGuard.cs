namespace BoostPitch.Sim
{
    /// <summary>
    /// Aerial pitch guard — mirrors src/game/aerialGuard.ts (input layer only; WorldStepper is untouched).
    /// W/S drive both throttle and in-air pitch. A throttle direction already held when the car
    /// left the ground does not pitch it in the air; releasing or reversing it arms pitch for the
    /// rest of that airtime. The step a jump is pressed in the air keeps the raw stick so dodges
    /// keep their direction.
    /// </summary>
    public sealed class AerialGuard
    {
        int _lockedSign;
        bool _jumpWasHeld;

        static int SignOf(float value)
        {
            if (value > 0.05f) return 1;
            if (value < -0.05f) return -1;
            return 0;
        }

        public Actions Apply(Actions a, bool onGround)
        {
            int sign = SignOf(a.throttle);
            bool jumpPressed = a.jump && !_jumpWasHeld;
            _jumpWasHeld = a.jump;

            if (onGround)
            {
                _lockedSign = sign;
                return a;
            }

            if (_lockedSign != 0 && sign != _lockedSign) _lockedSign = 0;
            if (_lockedSign == 0 || jumpPressed) return a;

            a.pitch = 0f;
            return a;
        }
    }
}
