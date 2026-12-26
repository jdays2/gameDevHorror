using System;
using UnityEngine;

namespace EmergencyShift.Features.PlayerPresentation.Config
{
    [CreateAssetMenu(menuName = "Emergency Shift/Player/Patrol sprites")]
    public sealed class PlayerSpriteSet : ScriptableObject
    {
        [Serializable]
        public sealed class Clip
        {
            [SerializeField] private Sprite[] frames;
            [SerializeField] private int count;
            [SerializeField] private float seconds;

            public float Seconds => seconds;

            public Sprite Sample(float phase, int direction = 0)
            {
                int frame = Mathf.Min(count - 1, Mathf.FloorToInt(Mathf.Clamp01(phase) * count));
                return frames[direction * count + frame];
            }

            public void Validate(int directions = 1)
            {
                if (count < 1 || frames == null || frames.Length != count * directions ||
                    !float.IsFinite(seconds) || seconds <= 0)
                {
                    throw new InvalidOperationException("Invalid player clip size or timing.");
                }

                foreach (Sprite frame in frames)
                {
                    if (frame == null)
                    {
                        throw new InvalidOperationException("Missing player sprite.");
                    }
                }
            }
        }

        [Serializable]
        public sealed class PoseSet
        {
            [SerializeField] private Clip idle;
            [SerializeField] private Clip walk;
            [SerializeField] private Clip equip;
            [SerializeField] private Clip reach;
            [SerializeField] private Clip pickup;
            [SerializeField] private Clip hit;
            [SerializeField] private Clip fall;
            [SerializeField] private Clip fire;
            [SerializeField] private Clip reload;

            public Clip Idle => idle;
            public Clip Walk => walk;
            public Clip Equip => equip;
            public Clip Reach => reach;
            public Clip Pickup => pickup;
            public Clip Hit => hit;
            public Clip Fall => fall;
            public Clip Fire => fire;
            public Clip Reload => reload;

            public void Validate(bool armed)
            {
                idle.Validate();
                walk.Validate(3);
                reach.Validate();
                pickup.Validate();
                hit.Validate();
                fall.Validate();
                if (armed)
                {
                    equip.Validate();
                    fire.Validate();
                    reload.Validate();
                }
            }
        }

        [Serializable]
        public sealed class Loadout
        {
            [SerializeField] private WeaponDefinition weapon;
            [SerializeField] private PoseSet dark;
            [SerializeField] private PoseSet lit;
            [SerializeField] private Clip lamp;

            public WeaponDefinition Weapon => weapon;
            public Clip Lamp => lamp;
            public PoseSet Select(bool lightOn) => lightOn ? lit : dark;

            public void Validate()
            {
                lamp.Validate();
                dark.Validate(weapon != null);
                lit.Validate(weapon != null);
            }
        }

        [SerializeField] private Sprite rest;
        [SerializeField] private Clip feet;
        [SerializeField] private Clip gather;
        [SerializeField] private Loadout[] loadouts;
        [SerializeField, Min(.01f)] private float settleSeconds;
        public Sprite Rest => rest;
        public Clip Feet => feet;
        public Clip Gather => gather;
        public float SettleSeconds => settleSeconds;

        public Loadout Resolve(WeaponDefinition weapon)
        {
            if (weapon == null)
            {
                return loadouts[0];
            }

            for (int i = 1; i < loadouts.Length; i++)
            {
                if (loadouts[i].Weapon.ContentId == weapon.ContentId)
                {
                    return loadouts[i];
                }
            }

            return loadouts[1];
        }

        public void Validate()
        {
            if (rest == null || loadouts == null || loadouts.Length < 2 ||
                !float.IsFinite(settleSeconds) || settleSeconds <= 0)
            {
                throw new InvalidOperationException("Incomplete player sprite set.");
            }

            feet.Validate(8);
            gather.Validate(8);
            for (int i = 0; i < loadouts.Length; i++)
            {
                if ((i == 0) != (loadouts[i].Weapon == null))
                {
                    throw new InvalidOperationException("First player pose set must be the only unarmed entry.");
                }

                loadouts[i].Validate();
            }
        }
    }
}
