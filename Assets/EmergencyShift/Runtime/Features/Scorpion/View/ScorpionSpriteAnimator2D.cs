using UnityEngine;

namespace EmergencyShift.Features.Scorpion.View
{
    [DefaultExecutionOrder(15)]
    public sealed class ScorpionSpriteAnimator2D : MonoBehaviour
    {
        [SerializeField] private Scorpion2D actor;
        [SerializeField] private Transform visual;
        [SerializeField] private SpriteRenderer body;
        [SerializeField] private SpriteRenderer eyes;
        private bool deadStyled;
        private void LateUpdate()
        {
            var set = actor.Presentation;
            if (!actor.IsAlive)
            {
                if (!deadStyled)
                {
                    RemainsVisualStyle.Apply(visual);
                    eyes.enabled = false;
                    deadStyled = true;
                }
                return;
            }
            // Rigidbody2D interpolates the root. Follow the same interval when turning,
            // but lock the exact strike heading as soon as the claws commit.
            Vector2 direction = actor.Facing;
            if (!actor.IsAttacking)
            {
                float alpha = (float)((Time.timeAsDouble - Time.fixedTimeAsDouble) / Time.fixedDeltaTime);
                direction = Vector2.Lerp(actor.PreviousFacing, direction, alpha);
            }
            Face(direction);
            eyes.enabled = actor.HasTargetLineOfSight;
            if (actor.IsAttacking)
            {
                float progress = actor.AttackProgress;
                body.sprite = set.Attack.FrameAt(progress * set.Attack.Duration);
                eyes.sprite = set.AttackEyes.FrameAt(progress * set.AttackEyes.Duration);
            }
            else if (actor.HasAggro)
            {
                float phase = actor.DisplayedGait;
                body.sprite = set.Run.FrameAt(phase * set.Run.Duration);
                eyes.sprite = set.RunEyes.FrameAt(phase * set.RunEyes.Duration);
            }
            else
            {
                body.sprite = set.Idle;
                eyes.sprite = set.IdleEyes;
            }
        }

        private void Face(Vector2 direction)
        {
            if (direction.sqrMagnitude < .001f)
            {
                return;
            }
            float angle = Mathf.Atan2(direction.y, direction.x) * Mathf.Rad2Deg - 90;
            visual.rotation = Quaternion.Euler(0, 0, angle);
        }
    }
}
