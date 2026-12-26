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
            if (!float.IsFinite(impactFold) || impactFold < 0 || impactFold > .5f ||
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
