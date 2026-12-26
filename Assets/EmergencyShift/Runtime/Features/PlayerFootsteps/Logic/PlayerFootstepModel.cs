using System;
using EmergencyShift.Core.Time;
using EmergencyShift.Features.PlayerFootsteps.Config;
using UnityEngine;

namespace EmergencyShift.Features.PlayerFootsteps.Logic
{
    /// <summary>Personal travelled stride and scaled-clock cadence; no sound, device or Rigidbody dependency.</summary>
    public sealed class PlayerFootstepModel
    {
        // Sampling tolerances and discontinuity guard preserve the existing physics/render bridge.
        private const float TeleportDistance = 2;
        private const float MinimumPositionDelta = .00001f;
        private const float StationaryVelocitySquared = .001f;
        private readonly PlayerFootstepSettings settings;
        private readonly IGameClock clock;
        private Vector2 previous;
        private float travelled;
        private double nextStep;
        private bool hasPrevious;
        private bool rightLeading;

        public Vector2 Displacement { get; private set; }
        public float StridePhase => (rightLeading ? .5f : 0f) + .5f * Mathf.Clamp01(travelled / settings.DistancePerStep);

        public PlayerFootstepModel(PlayerFootstepSettings settings, IGameClock clock)
        {
            this.settings = settings ?? throw new ArgumentNullException(nameof(settings));
            this.clock = clock ?? throw new ArgumentNullException(nameof(clock));
        }

        public bool Tick(Vector2 position, float velocitySquared, bool canTravel)
        {
            if (!ValidPosition(position) || !float.IsFinite(velocitySquared) || velocitySquared < 0)
            {
                travelled = 0;
                Displacement = Vector2.zero;
                hasPrevious = false;
                return false;
            }

            if (!hasPrevious)
            {
                previous = position;
                hasPrevious = true;
                return false;
            }

            Vector2 delta = position - previous;
            float distance = delta.magnitude;
            previous = position;
            if (!canTravel || distance > TeleportDistance)
            {
                Displacement = Vector2.zero;
                travelled = 0;
                return false;
            }

            if (distance < MinimumPositionDelta)
            {
                if (velocitySquared < StationaryVelocitySquared)
                {
                    Displacement = Vector2.zero;
                    travelled = 0;
                }

                return false;
            }

            Displacement = delta;
            travelled += distance;
            if (travelled < settings.DistancePerStep)
            {
                return false;
            }

            double now = clock.Time;
            if (!double.IsFinite(now) || now < 0)
            {
                Displacement = Vector2.zero;
                travelled = 0;
                return false;
            }

            if (now < nextStep)
            {
                return false;
            }

            travelled %= settings.DistancePerStep;
            rightLeading = !rightLeading;
            nextStep = now + settings.MinimumInterval;
            return true;
        }

        internal void Reset(Vector2 position)
        {
            previous = position;
            travelled = 0;
            nextStep = 0;
            Displacement = Vector2.zero;
            rightLeading = false;
            hasPrevious = true;
        }

        internal static bool ValidPosition(Vector2 position) => float.IsFinite(position.x)
            && float.IsFinite(position.y) && float.IsFinite(position.sqrMagnitude);
    }
}
