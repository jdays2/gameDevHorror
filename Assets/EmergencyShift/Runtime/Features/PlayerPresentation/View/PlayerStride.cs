using UnityEngine;

namespace EmergencyShift.Features.PlayerPresentation.View
{
    /// <summary>Foot contacts come from the same distance sample as the surface sounds.</summary>
    public sealed class PlayerStride
    {
        private const float SectorDegrees = 45f;
        private const float FullThreshold = .75f;
        private float amplitude;
        private Vector2 travel;

        public bool Walking => amplitude >= FullThreshold;
        public bool Gathering => amplitude > 0 && !Walking;
        public float Phase { get; private set; }
        public int Direction { get; private set; }
        public int ShoulderDirection { get; private set; }
        public Quaternion LegRotation { get; private set; } = Quaternion.identity;

        public void Advance(Vector2 displacement, float phase, Vector2 forward, float elapsed, float settleSeconds)
        {
            if (elapsed <= 0)
            {
                return;
            }

            if (displacement.sqrMagnitude > 0)
            {
                travel = displacement.normalized;
                Phase = phase;
                amplitude = Mathf.MoveTowards(amplitude, 1, elapsed / settleSeconds);
            }
            else
            {
                amplitude = Mathf.MoveTowards(amplitude, 0, elapsed / settleSeconds);
            }

            if (amplitude <= 0)
            {
                return;
            }

            float angle = Vector2.SignedAngle(travel, forward);
            Direction = (Mathf.RoundToInt(angle / SectorDegrees) + 8) % 8;
            float alignment = Vector2.Dot(forward, travel);
            ShoulderDirection = 1 - Mathf.RoundToInt(alignment);
            float turn = Vector2.SignedAngle(Vector2.up, travel) + Direction * SectorDegrees;
            LegRotation = Quaternion.Euler(0, 0, turn);
        }
    }
}
