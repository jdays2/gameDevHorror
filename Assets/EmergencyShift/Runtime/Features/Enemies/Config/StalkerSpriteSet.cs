using System;
using UnityEngine;

namespace EmergencyShift.Features.Enemies.Config
{
    /// <summary>Shared, immutable whole-body poses: body-fold rows, movement phases within each row.</summary>
    [CreateAssetMenu(menuName = "Emergency Shift/Enemies/Stalker sprite set")]
    public sealed class StalkerSpriteSet : ScriptableObject
    {
        [SerializeField, Min(2)] private int phases = 48;
        [SerializeField, Min(2)] private int closureRows = 9;
        [SerializeField, Min(.01f), Tooltip("Visual body tuck duration; does not delay eye protection or AI.")]
        private float closureSeconds = .24f;
        [SerializeField, Range(.1f, .9f)] private float compactWalkingFold = .5f;
        [SerializeField, Range(.1f, 1)] private float compactStrideScale = .6f;
        [SerializeField] private Sprite[] frames;

        [SerializeField, Tooltip("Optional backing steps, one whole sprite per movement phase.")]
        private Sprite[] retreatFrames;
        [SerializeField, Range(0, .5f)] private float impactFold;
        [SerializeField, Range(0, .25f), Tooltip("Fraction of the clip reserved for each neutral bookend.")]
        private float attackTransitionFraction;

        public float ImpactFold => impactFold;
        public int Phases => phases;
        public int ClosureRows => closureRows;
        public float ClosureSeconds => closureSeconds;
        public float CompactWalkingFold => compactWalkingFold;

        public float StrideScale(float fold) => Mathf.Lerp(1, compactStrideScale, Mathf.Clamp01(fold / compactWalkingFold));

        public int FrameIndex(float phase, float fold)
        {
            int row = Mathf.Clamp(Mathf.RoundToInt(Mathf.Clamp01(fold) * (closureRows - 1)), 0, closureRows - 1);
            int column = Mathf.Clamp(Mathf.FloorToInt(Mathf.Repeat(phase, 1) * phases), 0, phases - 1);
            return row * phases + column;
        }

        // In the six-drawing bite the first and last slots are neutral.
        // Settle to the nearer tripod exchange, then retrace it on recovery.
        public bool TryAttackTransition(float phase, float progress, out int frame)
        {
            frame = 0;
            float edge = Mathf.Min(progress, 1f - progress);
            if (attackTransitionFraction <= 0 || edge >= attackTransitionFraction)
            {
                return false;
            }

            float exchange = Mathf.Round(phase * 2f) * .5f;
            float amount = Mathf.SmoothStep(0, 1, edge / attackTransitionFraction);
            frame = FrameIndex(Mathf.Lerp(phase, exchange, amount), 0);
            return true;
        }

        public Sprite Frame(int index) => frames[index];

        public Sprite LocomotionFrame(int index, bool retreating)
        {
            // A moving foot must never appear in the middle of a stationary fold.
            int compactRow = Mathf.RoundToInt(compactWalkingFold * (closureRows - 1));
            if (retreating && retreatFrames != null && retreatFrames.Length > 0 && index / phases == compactRow)
            {
                return retreatFrames[index % phases];
            }
            return Frame(index);
        }

        public void Validate()
        {
            if (!float.IsFinite(attackTransitionFraction) || attackTransitionFraction < 0 || attackTransitionFraction > .25f ||
                !float.IsFinite(impactFold) || impactFold < 0 || impactFold > .5f ||
                phases < 2 || closureRows < 2 || !float.IsFinite(closureSeconds) || closureSeconds < .01f ||
                !float.IsFinite(compactWalkingFold) || compactWalkingFold < .1f || compactWalkingFold > .9f ||
                !float.IsFinite(compactStrideScale) || compactStrideScale < .1f || compactStrideScale > 1 ||
                frames == null || frames.Length != phases * closureRows)
            {
                throw new InvalidOperationException("Incomplete Stalker sprite matrix: " + name);
            }
            if (retreatFrames != null && retreatFrames.Length > 0)
            {
                if (retreatFrames.Length != phases || Array.Exists(retreatFrames, sprite => sprite == null))
                {
                    throw new InvalidOperationException("Incomplete Stalker retreat cycle: " + name);
                }
            }
            foreach (Sprite frame in frames)
            {
                if (frame == null)
                {
                    throw new InvalidOperationException("Missing Stalker body frame: " + name);
                }
            }
        }
    }
}
