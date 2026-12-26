using EmergencyShift.Features.Enemies.Config;
using UnityEngine;

namespace EmergencyShift
{
    /// <summary>Displays baked body poses while the Sleeper owns its wake and combat timing.</summary>
    [DisallowMultipleComponent]
    public sealed class SleeperSpriteAnimator : CreatureSpriteAnimator2D
    {
        [SerializeField] private StalkerSpriteSet spriteSet;
        [SerializeField] private CreatureAttackSpriteSet attackSpriteSet;
        [SerializeField] private ClawMarks[] clawMarks = System.Array.Empty<ClawMarks>();

        // Top-left atlas pixels. Each axis runs from a joint to its claw tip.
        [System.Serializable]
        private struct ClawMarks
        {
            public Sprite pose;
            public Vector4 front;
            public Vector4 middle;
            public Vector4 rear;
            public Vector4 mirror;
        }

        private static readonly int Front = Shader.PropertyToID("_FrontClaw");
        private static readonly int Middle = Shader.PropertyToID("_MiddleClaw");
        private static readonly int Rear = Shader.PropertyToID("_RearClaw");
        private static readonly int Mirror = Shader.PropertyToID("_CleanMirror");
        private MaterialPropertyBlock colours;
        private Sprite markedPose;
        private readonly CreatureAttackSpritePlayback attackPlayback = new CreatureAttackSpritePlayback();
        private Sleeper2D behaviour;
        private bool hasDisplayedBodyFold;
        private float wakingPhase;
        private EnemyHitResponse2D impact;

        public StalkerSpriteSet SpriteSet => spriteSet;
        public float DisplayedBodyFold { get; private set; }

        protected override float DisplayedEyeClosure =>
            impact != null ? Mathf.Max(base.DisplayedEyeClosure, impact.ReactionWeight) : base.DisplayedEyeClosure;
        protected override bool ApplySupportYaw => spriteSet == null;
        protected override bool HoldLastBodyOnDeath => spriteSet != null;

        protected override void Awake()
        {
            base.Awake();
            behaviour = GetComponent<Sleeper2D>();
            impact = GetComponent<EnemyHitResponse2D>();
            spriteSet?.Validate();
            attackSpriteSet?.Validate();
        }

        protected override bool TrySelectAttackFrame(float phase, float progress, out Sprite sprite, out int frame)
        {
            if (attackSpriteSet == null)
            {
                if (spriteSet != null && spriteSet.TryAttackTransition(phase - wakingPhase, progress, out frame))
                {
                    sprite = spriteSet.Frame(frame);
                    return true;
                }
                return base.TrySelectAttackFrame(phase, progress, out sprite, out frame);
            }
            frame = attackSpriteSet.FrameIndex(phase, progress, behaviour.Definition.StrikeAt, behaviour.Definition.AttackDuration);
            sprite = attackSpriteSet.Frame(frame);
            attackPlayback.RecordAttackFrame(attackSpriteSet, frame);
            DisplayedBodyFold = 0;
            hasDisplayedBodyFold = true;
            return true;
        }

        protected override bool TrySelectLocomotionFrame(float phase, out Sprite sprite, out int frame)
        {
            if (attackPlayback.TrySelectRetractionFrame(attackSpriteSet, phase, Time.deltaTime, out frame))
            {
                sprite = attackSpriteSet.Frame(frame);
                DisplayedBodyFold = 0;
                hasDisplayedBodyFold = true;
                return true;
            }
            if (spriteSet == null)
            {
                return base.TrySelectLocomotionFrame(phase, out sprite, out frame);
            }

            bool waking = Presentation.BodyPosture == EnemyBodyPosture.Unfolding;
            float target = BodyFoldTarget;
            if (waking)
            {
                // Centre the Stalker's normal opening speed on the wake midpoint.
                // The eye and AI still follow the full wake time, including after a load.
                float rate = Mathf.Max(1f, behaviour.BehaviourProfile.WakingSeconds / spriteSet.ClosureSeconds);
                target = Mathf.Clamp01(.5f + (target - .5f) * rate);
            }
            if (impact != null)
            {
                target = Mathf.Max(target, spriteSet.ImpactFold * impact.ReactionWeight);
            }
            if (!hasDisplayedBodyFold || waking)
            {
                DisplayedBodyFold = target;
            }
            else
            {
                DisplayedBodyFold = Mathf.MoveTowards(DisplayedBodyFold, target, Time.deltaTime / spriteSet.ClosureSeconds);
            }
            hasDisplayedBodyFold = true;
            // Start the first step on the same drawing that ends the opening.
            if (Presentation.BodyPosture == EnemyBodyPosture.Folded || waking)
            {
                wakingPhase = phase;
            }
            frame = spriteSet.FrameIndex(phase - wakingPhase, DisplayedBodyFold);
            sprite = spriteSet.Frame(frame);
            return true;
        }

        protected override void LateUpdate()
        {
            base.LateUpdate();
            if (BodyRenderer == null || spriteSet == null)
            {
                return;
            }

            Sprite current = BodyRenderer.sprite;
            if (current == markedPose)
            {
                return;
            }
            // A bite can interrupt a fold. Match the actual sprite so no folded
            // markings are ever applied to a bite, an ordinary step or a corpse.
            if (DisplayedBodyFold > 0)
            {
                foreach (ClawMarks marks in clawMarks)
                {
                    if (current != marks.pose)
                    {
                        continue;
                    }
                    colours ??= new MaterialPropertyBlock();
                    BodyRenderer.GetPropertyBlock(colours);
                    colours.SetVector(Front, marks.front);
                    colours.SetVector(Middle, marks.middle);
                    colours.SetVector(Rear, marks.rear);
                    colours.SetVector(Mirror, marks.mirror);
                    BodyRenderer.SetPropertyBlock(colours);
                    markedPose = current;
                    return;
                }
            }
            if (markedPose != null)
            {
                BodyRenderer.GetPropertyBlock(colours);
                colours.SetVector(Mirror, Vector4.zero);
                BodyRenderer.SetPropertyBlock(colours);
                markedPose = null;
            }
        }

        protected override Vector2 EyePoseOffset(int frame)
        {
            return spriteSet != null ? Vector2.zero : base.EyePoseOffset(frame);
        }

        protected override void ResetDisplayedBodyPosture()
        {
            wakingPhase = 0;
            attackPlayback.Reset();
            hasDisplayedBodyFold = false;
        }
    }
}
