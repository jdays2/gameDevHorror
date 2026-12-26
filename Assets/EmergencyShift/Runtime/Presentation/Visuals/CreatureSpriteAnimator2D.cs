using UnityEngine;
using UnityEngine.Serialization;

namespace EmergencyShift
{
    /// <summary>Перелистывает спрайты, поворачивает изображение и согласует слои глаза.</summary>
    public class CreatureSpriteAnimator2D : MonoBehaviour
    {
        [SerializeField]
        private EnemyPresentationSource2D presentation;
        [SerializeField]
        private Transform visualRoot;
        [SerializeField]
        private SpriteRenderer bodyRenderer;
        [SerializeField]
        private SpriteRenderer iris;
        [SerializeField]
        private SpriteRenderer pupil;
        [SerializeField, Tooltip("Opaque backing covers the eye baked into body frames; not a second pupil.")]
        private SpriteRenderer eyeUnderlay;
        [SerializeField, FormerlySerializedAs("damagedEyeMaterial")]
        [Tooltip("Lit eye surface: gaze moves inner fibres; injury affects the exposed eye and pupil, never the lids.")]
        private Material eyeSurfaceMaterial;
        [SerializeField]
        private Sprite[] eyeFrames;
        [SerializeField, Tooltip("Anatomical eye offsets for each lid/body pose, in Visual local units. Frame zero is the walking pose.")]
        private Vector2[] eyeFrameOffsets;
        [SerializeField]
        private Sprite[] walkFrames;
        [SerializeField]
        private Sprite[] recoilFrames;
        [SerializeField]
        private Sprite[] attackFrames;
        [SerializeField]
        private Sprite[] deathFrames;
        [SerializeField]
        private StalkerLocomotionProfile locomotionProfile;
        [SerializeField, Min(1)]
        private float walkFramesPerSecond = 7f;
        [SerializeField, Min(0.001f)]
        private float pupilTravel = 0.028f;
        [SerializeField, Range(0, 1)]
        private float pupilWarningExpansion = .25f;
        [SerializeField, Min(1)]
        private float turnSpeed = 160f;
        private float walkClock;
        private float compactClock;
        private float walkPhase;
        private float movementWeight;
        private float supportYaw;
        private float turnVelocity;
        private Vector2 previousPosition;
        private bool hasPreviousPosition;
        private bool deathStyleApplied;
        private Color restingIrisColor = Color.white;
        private Color restingUnderlayColor = Color.white;
        private Material restingIrisMaterial;
        private Material restingPupilMaterial;
        private MaterialPropertyBlock eyeProperties;
        private static readonly int burnAmountId = Shader.PropertyToID("_BurnAmount");
        private static readonly int warningAmountId = Shader.PropertyToID("_WarningAmount");
        private static readonly int gazeOffsetId = Shader.PropertyToID("_GazeOffset");
        private static readonly int atlasUVPerUnitId = Shader.PropertyToID("_AtlasUVPerUnit");
        private static readonly int eyeFrameId = Shader.PropertyToID("_EyeFrame");
        private static readonly int pupilLayerId = Shader.PropertyToID("_PupilLayer");
        private Vector3 pupilRestPosition;
        private Vector3 pupilRestScale;
        private Vector3 irisRestPosition;
        private Vector3 underlayRestPosition;
        private Vector3 currentEyeOffset;
        public int CurrentFrame
        {
            get; private set;
        }
        public bool EyeOpen => pupil != null && pupil.enabled;
        public Vector2 PupilOffset => pupil != null ? (Vector2)(pupil.transform.localPosition - pupilRestPosition - currentEyeOffset) : Vector2.zero;
        protected virtual bool AnimateCompactLocomotion => false;
        protected virtual bool ApplySupportYaw => true;
        protected virtual bool HoldLastBodyOnDeath => false;
        protected virtual float DisplayedEyeClosure => presentation.Closure;
        protected virtual void ResetDisplayedBodyPosture()
        {
        }
        protected SpriteRenderer BodyRenderer => bodyRenderer;
        protected EnemyPresentationSource2D Presentation => presentation;
        protected virtual float LocomotionStrideScale => 1;
        protected virtual float BodyFoldTarget
        {
            get
            {
                switch (presentation.BodyPosture)
                {
                    case EnemyBodyPosture.Folded:
                        return 1;
                    case EnemyBodyPosture.Unfolding:
                    case EnemyBodyPosture.CompactWalking:
                        return presentation.Closure;
                    default:
                        return 0;
                }
            }
        }

        protected virtual bool TrySelectLocomotionFrame(float phase, out Sprite sprite, out int frame)
        {
            sprite = null;
            frame = 0;
            return false;
        }

        protected virtual bool TrySelectAttackFrame(float phase, float progress, out Sprite sprite, out int frame)
        {
            sprite = null;
            frame = 0;
            return false;
        }

        protected virtual Vector2 EyePoseOffset(int frame)
        {
            if (eyeFrameOffsets != null && frame >= 0 && frame < eyeFrameOffsets.Length)
            {
                return eyeFrameOffsets[frame];
            }
            return Vector2.zero;
        }

        public void Configure(EnemyPresentationSource2D actor, Transform root, SpriteRenderer renderer, SpriteRenderer irisRenderer, SpriteRenderer pupilRenderer, Sprite[] walk, Sprite[] recoil)
        {
            presentation = actor;
            visualRoot = root;
            bodyRenderer = renderer;
            iris = irisRenderer;
            pupil = pupilRenderer;
            walkFrames = walk;
            recoilFrames = recoil;
            CacheEyePresentation();
        }

        public void ConfigureCombat(Sprite[] attack, Sprite[] death)
        {
            attackFrames = attack;
            deathFrames = death;
        }

        protected virtual void Awake()
        {
            locomotionProfile?.Validate();
            presentation = GetComponent<EnemyPresentationSource2D>();
            CacheEyePresentation();
            walkClock = (float)new System.Random(System.Guid.NewGuid().GetHashCode()).NextDouble() / Mathf.Max(1, walkFramesPerSecond) * 8;
            walkPhase = Mathf.Repeat(walkClock * Mathf.Max(1, walkFramesPerSecond) / 8f, 1f);
        }

        private void CacheEyePresentation()
        {
            eyeProperties = new MaterialPropertyBlock();
            currentEyeOffset = Vector3.zero;
            if (pupil != null)
            {
                pupilRestPosition = pupil.transform.localPosition;
                pupilRestScale = pupil.transform.localScale;
                restingPupilMaterial = pupil.sharedMaterial;
            }
            if (iris != null)
            {
                restingIrisColor = iris.color;
                restingIrisMaterial = iris.sharedMaterial;
                irisRestPosition = iris.transform.localPosition;
            }
            if (eyeUnderlay != null)
            {
                restingUnderlayColor = eyeUnderlay.color;
                underlayRestPosition = eyeUnderlay.transform.localPosition;
            }
        }

        protected virtual void OnEnable()
        {
            hasPreviousPosition = false;
            ResetDisplayedBodyPosture();
        }

        public Quaternion VisualRotation => visualRoot.rotation;
        public void RestoreVisualRotation(Quaternion rotation)
        {
            visualRoot.rotation = rotation;
            supportYaw = 0;
            turnVelocity = 0;
            movementWeight = 0;
            hasPreviousPosition = false;
            ResetDisplayedBodyPosture();
        }

        public void RestoreDead()
        {
            RemainsVisualStyle.Apply(visualRoot);
            deathStyleApplied = true;
            if (deathFrames != null && deathFrames.Length > 0)
            {
                CurrentFrame = deathFrames.Length - 1;
                bodyRenderer.sprite = deathFrames[CurrentFrame];
            }

            if (iris != null)
            {
                iris.enabled = false;
            }

            if (pupil != null)
            {
                pupil.enabled = false;
            }
            if (eyeUnderlay != null)
            {
                eyeUnderlay.enabled = false;
            }

            enabled = false;
        }

        protected virtual void LateUpdate()
        {
            if (presentation == null || visualRoot == null || bodyRenderer == null || walkFrames == null || walkFrames.Length == 0)
            {
                return;
            }

            bool creeping = presentation.IsWalking;
            bool attacking = presentation.IsAttacking;
            bool dead = presentation.IsDead;
            if (dead && !deathStyleApplied)
            {
                RemainsVisualStyle.Apply(visualRoot);
                deathStyleApplied = true;
            }

            Vector2 position = transform.position;
            Vector2 translation = Vector2.zero;
            if (hasPreviousPosition)
            {
                translation = position - previousPosition;
            }

            previousPosition = position;
            hasPreviousPosition = true;

            if (locomotionProfile != null)
            {
                bool ordinaryWalk = creeping && presentation.BodyPosture == EnemyBodyPosture.Extended;
                bool compactWalk = AnimateCompactLocomotion && presentation.IsCompactWalking;
                bool walking = (ordinaryWalk || compactWalk) && !presentation.IsStaggered;
                UpdateLocomotion(walking, translation);
            }
            else if (creeping && presentation.Velocity.sqrMagnitude > 0.01f)
            {
                float angle = Mathf.Atan2(presentation.Velocity.y, presentation.Velocity.x) * Mathf.Rad2Deg - 90;
                visualRoot.rotation = Quaternion.RotateTowards(visualRoot.rotation, Quaternion.Euler(0, 0, angle), turnSpeed * Time.deltaTime);
                walkClock += Time.deltaTime * Mathf.Clamp(presentation.MovementSpeed / 1.1f, 0.35f, 1.5f);
            }

            if (presentation.IsOrienting && presentation.Target != null)
            {
                Vector2 target = presentation.AttackHeading;
                float angle = Mathf.Atan2(target.y, target.x) * Mathf.Rad2Deg - 90;
                visualRoot.rotation = Quaternion.RotateTowards(visualRoot.rotation, Quaternion.Euler(0, 0, angle), turnSpeed * Time.deltaTime);
            }

            int eyeFrame = Mathf.Clamp(Mathf.RoundToInt(DisplayedEyeClosure * 3), 0, 3);
            if (dead)
            {
                if (!HoldLastBodyOnDeath && deathFrames != null && deathFrames.Length > 0)
                {
                    CurrentFrame = Mathf.Min(deathFrames.Length - 1, (int)(presentation.DeathTime * 6f));
                    bodyRenderer.sprite = deathFrames[CurrentFrame];
                }
                if (presentation.DeathTime >= 1)
                {
                    enabled = false;
                }
            }
            else if (attacking && TrySelectAttackFrame(walkPhase, presentation.AttackProgress, out Sprite attackSprite, out int attackPose))
            {
                CurrentFrame = attackPose;
                bodyRenderer.sprite = attackSprite;
            }
            else if (attacking && attackFrames != null && attackFrames.Length > 0)
            {
                CurrentFrame = Mathf.Min(attackFrames.Length - 1, (int)(presentation.AttackProgress * attackFrames.Length));
                bodyRenderer.sprite = attackFrames[CurrentFrame];
            }
            else if (TrySelectLocomotionFrame(walkPhase, out Sprite locomotionSprite, out int poseFrame))
            {
                CurrentFrame = poseFrame;
                bodyRenderer.sprite = locomotionSprite;
            }
            else if (BodyFoldTarget < 0.05f || recoilFrames == null || recoilFrames.Length == 0)
            {
                CurrentFrame = WalkFrame();
                bodyRenderer.sprite = walkFrames[CurrentFrame];
            }
            else
            {
                CurrentFrame = Mathf.Clamp(Mathf.RoundToInt(BodyFoldTarget * (recoilFrames.Length - 1)), 0, recoilFrames.Length - 1);
                if (presentation.IsCompactWalking)
                {
                    compactClock += Time.deltaTime;
                    CurrentFrame = recoilFrames.Length - 1 - ((int)(compactClock * 5) % 2);
                }

                bodyRenderer.sprite = recoilFrames[CurrentFrame];
            }

            UpdateEyePresentation(eyeFrame, dead);
        }

        private void UpdateEyePresentation(int eyeFrame, bool dead)
        {
            ApplyEyePose(eyeFrame);
            bool open = !dead && eyeFrame == 0;
            if (eyeUnderlay != null)
            {
                eyeUnderlay.enabled = !dead;
                eyeUnderlay.color = restingUnderlayColor;
            }

            if (pupil != null)
            {
                pupil.enabled = open;
                pupil.transform.localScale = pupilRestScale * (1 + pupilWarningExpansion * presentation.EyeWarning);
                if (open && presentation.Target != null)
                {
                    Vector2 localTarget = pupil.transform.parent.InverseTransformPoint(presentation.Target.position) - pupilRestPosition - currentEyeOffset;
                    Vector2 offset = localTarget.normalized * pupilTravel * Mathf.Clamp01(localTarget.magnitude / 0.4f);
                    Vector2 next = Vector2.MoveTowards(PupilOffset, offset, Time.deltaTime * 0.25f);
                    pupil.transform.localPosition = pupilRestPosition + currentEyeOffset + new Vector3(next.x, next.y, 0);
                }
            }

            float damage = Mathf.Clamp01(presentation.EyeDamageProgress);
            if (iris != null)
            {
                iris.color = restingIrisColor;
                if (eyeFrames != null && eyeFrames.Length > 0)
                {
                    int eyeFrameIndex = Mathf.Clamp(eyeFrame, 0, eyeFrames.Length - 1);
                    iris.sprite = eyeFrames[eyeFrameIndex];
                    bool coveringBakedEye = dead && HoldLastBodyOnDeath && bodyRenderer.enabled;
                    iris.enabled = !dead || coveringBakedEye;
                    if (coveringBakedEye)
                    {
                        iris.color = bodyRenderer.color;
                    }
                }
                else
                {
                    iris.enabled = open;
                }

                // Convert the actual pupil displacement to this sprite's space after moving it.
                Vector3 gaze = Vector3.zero;
                if (pupil != null)
                {
                    Vector3 gazeWorld = pupil.transform.parent.TransformVector(PupilOffset);
                    gaze = iris.transform.InverseTransformVector(gazeWorld);
                }

                ApplyEyeSurface(iris, restingIrisMaterial, damage, eyeFrame, gaze, false);
            }

            if (pupil != null)
            {
                ApplyEyeSurface(pupil, restingPupilMaterial, damage, eyeFrame, Vector3.zero, true);
            }
        }

        private void ApplyEyePose(int frame)
        {
            Vector2 gaze = PupilOffset;
            currentEyeOffset = EyePoseOffset(frame);

            if (iris != null)
            {
                iris.transform.localPosition = irisRestPosition + currentEyeOffset;
            }

            if (eyeUnderlay != null)
            {
                eyeUnderlay.transform.localPosition = underlayRestPosition + currentEyeOffset;
            }

            if (pupil != null)
            {
                pupil.transform.localPosition = pupilRestPosition + currentEyeOffset + new Vector3(gaze.x, gaze.y, 0);
            }
        }

        private void ApplyEyeSurface(SpriteRenderer renderer, Material fallback, float damage, int frame, Vector3 gaze, bool isPupil)
        {
            Material material = eyeSurfaceMaterial != null ? eyeSurfaceMaterial : fallback;
            if (renderer.sharedMaterial != material)
            {
                renderer.sharedMaterial = material;
            }

            if (eyeSurfaceMaterial == null || renderer.sprite == null)
            {
                return;
            }

            Sprite sprite = renderer.sprite;
            Vector4 uvPerUnit = new Vector4(sprite.pixelsPerUnit / sprite.texture.width, sprite.pixelsPerUnit / sprite.texture.height, 0, 0);
            renderer.GetPropertyBlock(eyeProperties);
            eyeProperties.SetFloat(burnAmountId, damage);
            eyeProperties.SetFloat(warningAmountId, Mathf.Clamp01(presentation.EyeWarning));
            eyeProperties.SetFloat(eyeFrameId, frame);
            eyeProperties.SetFloat(pupilLayerId, isPupil ? 1 : 0);
            eyeProperties.SetVector(gazeOffsetId, gaze);
            // The partially closed eyelid is painted in the iris texture. Only the open iris follows gaze.
            eyeProperties.SetVector(atlasUVPerUnitId, frame == 0 ? uvPerUnit : Vector4.zero);
            renderer.SetPropertyBlock(eyeProperties);
        }

        private int WalkFrame()
        {
            if (locomotionProfile == null)
            {
                return (int)(walkClock * walkFramesPerSecond) % walkFrames.Length;
            }

            // Two support phases remain monotonic; the same distance always advances the same cycle.
            float supportPhase = walkPhase * Mathf.PI * 4f;
            float hold = Mathf.Clamp(locomotionProfile.SupportHold, 0, 0.6f);
            float framePhase = walkPhase - Mathf.Sin(supportPhase) * hold / (Mathf.PI * 4f);
            return Mathf.Clamp(Mathf.FloorToInt(framePhase * walkFrames.Length), 0, walkFrames.Length - 1);
        }

        private void UpdateLocomotion(bool walking, Vector2 translation)
        {
            float heading = visualRoot.eulerAngles.z - supportYaw;
            if (!walking)
            {
                visualRoot.rotation = Quaternion.Euler(0, 0, heading);
                supportYaw = 0;
                turnVelocity = 0;
                movementWeight = 0;
                return;
            }

            float dt = Time.deltaTime;
            if (dt <= 0)
            {
                return;
            }

            float scale = Mathf.Max(Mathf.Abs(transform.lossyScale.x), Mathf.Abs(transform.lossyScale.y));
            float cycleDistance = Mathf.Max(0.01f, locomotionProfile.DistancePerCycle * scale * LocomotionStrideScale);
            float distance = translation.magnitude;
            float acceptedDistance = Mathf.Max(cycleDistance, presentation.MovementSpeed * dt * 3f);
            if (distance > acceptedDistance)
            {
                // Teleports/restores are not a burst of footwork.
                distance = 0;
            }

            float speed = distance / dt;
            bool moving = speed >= Mathf.Max(0.001f, locomotionProfile.MinimumMovingSpeed);
            if (moving)
            {
                // During a compact retreat the creature backs away, still facing the threat.
                if (AnimateCompactLocomotion && presentation.IsCompactWalking)
                {
                    translation = -translation;
                    distance = -distance;
                }

                walkPhase = Mathf.Repeat(walkPhase + distance / cycleDistance, 1f);
                float targetHeading = Mathf.Atan2(translation.y, translation.x) * Mathf.Rad2Deg - 90;
                heading = Mathf.SmoothDampAngle(heading, targetHeading, ref turnVelocity,
                    Mathf.Max(0.01f, locomotionProfile.TurnSmoothSeconds), turnSpeed, dt);
            }
            else
            {
                turnVelocity = 0;
            }

            float targetWeight = Mathf.Clamp01(speed / Mathf.Max(0.1f, locomotionProfile.FullWeightSpeed));
            if (!moving)
            {
                targetWeight = 0;
            }

            float response = targetWeight > movementWeight ? locomotionProfile.StartSeconds : locomotionProfile.SettleSeconds;
            movementWeight = Mathf.MoveTowards(movementWeight, targetWeight, dt / Mathf.Max(0.01f, response));
            supportYaw = ApplySupportYaw ? Mathf.Sin(walkPhase * Mathf.PI * 2f) * Mathf.Clamp(locomotionProfile.SupportYawDegrees, 0, 3) * movementWeight : 0;
            visualRoot.rotation = Quaternion.Euler(0, 0, heading + supportYaw);
        }
    }
}
