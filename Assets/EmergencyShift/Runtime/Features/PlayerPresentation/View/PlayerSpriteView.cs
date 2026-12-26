using EmergencyShift.Features.PlayerPresentation.Config;
using UnityEngine;
using static EmergencyShift.Features.PlayerPresentation.Config.PlayerSpriteSet;

namespace EmergencyShift.Features.PlayerPresentation.View
{
    /// <summary>Presentation only. Aiming, light coverage, step contacts and weapon timing stay authoritative.</summary>
    [DisallowMultipleComponent, DefaultExecutionOrder(35)]
    public sealed class PlayerSpriteView : MonoBehaviour
    {
        [SerializeField] private PlayerSpriteSet sprites;
        [SerializeField] private SpriteRenderer torso;
        [SerializeField] private SpriteRenderer boots;
        [SerializeField] private SpriteRenderer hood;
        [SerializeField] private SpriteRenderer lens;
        [SerializeField] private Sprite bareHood;
        [SerializeField] private Sprite fittedHood;
        [SerializeField] private Transform weaponPivot;
        private PlayerAim2D aim;
        private PlayerWeapon2D weapon;
        private Flashlight2D lightSource;
        private PlayerLife2D life;
        private PlayerInteraction interaction;
        private PlayerFootsteps2D steps;
        private PlayerStride stride;
        private Loadout current;
        private Loadout previous;
        private bool lit;
        private bool dead;
        private float idle;
        private Clip gesture;
        private float gestureTime;
        private bool reverse;
        private bool shot;

        private void Awake()
        {
            sprites.Validate();
            aim = GetComponent<PlayerAim2D>();
            weapon = GetComponent<PlayerWeapon2D>();
            lightSource = GetComponent<Flashlight2D>();
            life = GetComponent<PlayerLife2D>();
            interaction = GetComponent<PlayerInteraction>();
            steps = GetComponent<PlayerFootsteps2D>();
        }

        private void OnEnable()
        {
            stride = new PlayerStride();
            current = null;
            gesture = null;
            previous = null;
            shot = false;
            dead = false;
            life.Damaged += Hurt;
            weapon.ShotFired += Fire;
            interaction.ItemCollected += Collect;
            interaction.DoorUsed += Reach;
        }

        private void OnDisable()
        {
            life.Damaged -= Hurt;
            weapon.ShotFired -= Fire;
            interaction.ItemCollected -= Collect;
            interaction.DoorUsed -= Reach;
        }

        private void LateUpdate()
        {
            hood.enabled = !life.IsDead;
            hood.color = torso.color;
            hood.sprite = lightSource.IsOwned ? fittedHood : bareHood;
            lens.enabled = hood.enabled && lightSource.IsOwned && lightSource.IsOn;

            float delta = Time.deltaTime;
            if (delta <= 0)
            {
                return;
            }

            RefreshEquipment();
            PoseSet pose = current.Select(lit);
            if (life.IsDead)
            {
                if (!dead)
                {
                    Begin(pose.Fall);
                    dead = true;
                }

                boots.enabled = false;
                torso.sprite = gesture.Sample(gestureTime / gesture.Seconds);
                gestureTime += delta;
                return;
            }

            if (dead)
            {
                gesture = null;
                dead = false;
            }

            Vector2 forward = lightSource.Direction;
            // Rotate the suit with the hood. Only the lateral muzzle offset adds a small angle.
            if (weapon.HasWeapon && weapon.HasForwardAim && aim != null && aim.HasTarget)
            {
                Vector2 target = aim.WorldPoint - (Vector2)weaponPivot.position;
                float correction = Vector2.SignedAngle(target, weaponPivot.up);
                forward = Quaternion.Euler(0, 0, correction) * forward;
            }

            torso.transform.rotation = Quaternion.FromToRotation(Vector3.up, forward);
            stride.Advance(steps.Displacement, steps.StridePhase, forward, delta, sprites.SettleSeconds);
            DrawLegs();
            torso.sprite = UpperBody(pose);
            idle = Mathf.Repeat(idle + delta, pose.Idle.Seconds);
            gestureTime += delta;
        }

        private void DrawLegs()
        {
            boots.enabled = true;
            boots.color = torso.color;
            if (!stride.Walking && !stride.Gathering)
            {
                boots.transform.localRotation = Quaternion.identity;
                boots.sprite = sprites.Rest;
                return;
            }

            boots.transform.rotation = stride.LegRotation;
            Clip legs = stride.Walking ? sprites.Feet : sprites.Gather;
            boots.sprite = legs.Sample(stride.Phase, stride.Direction);
        }

        private void RefreshEquipment()
        {
            Loadout next = sprites.Resolve(weapon.HasWeapon ? weapon.Definition : null);
            bool power = lightSource.IsOn;
            if (current != null && !dead && !life.IsDead)
            {
                if (current != next)
                {
                    previous = current.Weapon != null ? current : null;
                    if (previous != null)
                    {
                        Begin(previous.Select(lit).Equip, true);
                    }
                    else
                    {
                        Begin(next.Select(power).Equip);
                    }
                }
                else if (lit != power && weapon.Phase == WeaponPhase.Ready)
                {
                    Begin(next.Lamp, !power);
                }
            }

            current = next;
            lit = power;
        }

        private Sprite UpperBody(PoseSet pose)
        {
            if (shot)
            {
                previous = null;
                Begin(pose.Fire);
                shot = false;
            }

            if (weapon.Phase == WeaponPhase.Loading)
            {
                previous = null;
                gesture = null;
                return pose.Reload.Sample(weapon.OperationProgress);
            }

            if (weapon.Phase == WeaponPhase.Pumping)
            {
                previous = null;
                gesture = null;
                return pose.Fire.Sample(weapon.OperationProgress);
            }

            if (gesture != null && gestureTime >= gesture.Seconds)
            {
                gesture = null;
                if (previous != null && current.Weapon != null)
                {
                    Begin(pose.Equip);
                }
                previous = null;
            }

            if (gesture != null)
            {
                float t = gestureTime / gesture.Seconds;
                return gesture.Sample(reverse ? 1 - t : t);
            }

            if (stride.Walking)
            {
                return pose.Walk.Sample(stride.Phase, stride.ShoulderDirection);
            }

            return pose.Idle.Sample(idle / pose.Idle.Seconds);
        }

        private void Begin(Clip clip, bool backwards = false)
        {
            gesture = clip;
            gestureTime = 0;
            reverse = backwards;
        }

        private void Fire() => shot = true;

        private void Hurt(int amount, Vector2 direction)
        {
            if (current != null && !life.IsDead && !dead)
            {
                previous = null;
                Begin(current.Select(lit).Hit);
            }
        }

        private void Reach()
        {
            if (current != null && gesture == null)
            {
                Begin(current.Select(lit).Reach);
            }
        }

        private void Collect(PickupKind kind)
        {
            if (current == null || gesture != null || kind == PickupKind.Weapon)
            {
                return;
            }

            PoseSet pose = current.Select(lit);
            if (kind == PickupKind.Flashlight)
            {
                Begin(current.Lamp);
                return;
            }

            Begin(kind == PickupKind.AccessCard ? pose.Pickup : pose.Reach);
        }
    }
}
