using EmergencyShift.Core.Time;
using EmergencyShift.Features.PlayerFootsteps.Config;
using EmergencyShift.Features.PlayerFootsteps.Logic;
using EmergencyShift.Features.PlayerPresentation.Config;
using EmergencyShift.Features.PlayerPresentation.View;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

namespace EmergencyShift.Tests
{
    public sealed class PatrolSpriteTests
    {
        private sealed class Clock : IGameClock
        {
            public double Time { get; set; }
        }

        [Test]
        public void SameContactDrivesStrideAndAudioWithoutFalseWallOrTeleportMovement()
        {
            var clock = new Clock();
            var model = new PlayerFootstepModel(new PlayerFootstepSettings(1, .2f), clock);
            model.Tick(Vector2.zero, 0, true);
            model.Tick(Vector2.up * .6f, 1, true);
            Assert.That(model.StridePhase, Is.EqualTo(.3f).Within(.001f));
            model.Tick(Vector2.up * .6f, 1, true);
            Assert.That(model.Displacement.y, Is.GreaterThan(0), "Render frame between physics ticks");
            Assert.That(model.Tick(Vector2.up, 1, true), Is.True);
            Assert.That(model.StridePhase, Is.EqualTo(.5f).Within(.001f));
            model.Tick(Vector2.up, 0, true);
            Assert.That(model.Displacement, Is.EqualTo(Vector2.zero));
            model.Tick(Vector2.down * 9, 10, true);
            Assert.That(model.Displacement, Is.EqualTo(Vector2.zero));
            clock.Time = 1;
            Assert.That(model.Tick(Vector2.down * 10, 1, true), Is.True);
            Assert.That(model.StridePhase, Is.EqualTo(0).Within(.001f));
        }

        [Test]
        public void TurnAndPausePreserveFootPhaseWhileStoppingGathersFeet()
        {
            var stride = new PlayerStride();
            for (int d = 0; d < 8; d++)
            {
                Vector2 forward = Quaternion.Euler(0, 0, d * 45) * Vector3.up;
                stride.Advance(Vector2.up, .35f, forward, .1f, .1f);
                Assert.That(stride.Direction, Is.EqualTo(d));
                Assert.That(stride.Phase, Is.EqualTo(.35f));
                Assert.That(stride.Walking, Is.True);
            }

            stride.Advance(Vector2.zero, 0, Vector2.up, 0, .1f);
            Assert.That(stride.Walking, Is.True);
            stride.Advance(Vector2.zero, 0, Vector2.up, .05f, .1f);
            Assert.That(stride.Gathering, Is.True);
            stride.Advance(Vector2.zero, 0, Vector2.up, .1f, .1f);
            Assert.That(stride.Gathering || stride.Walking, Is.False);
        }

        [Test]
        public void PoseTracksActualPumpAndInterruptedInsertWithoutWritingAmmo()
        {
            var definition = AssetDatabase.LoadAssetAtPath<PumpShotgunDefinition>("Assets/EmergencyShift/Data/Weapons/PumpShotgun.asset");
            WeaponCycle cycle = definition.CreateCycle(12);
            Assert.That(cycle.TryFire(0), Is.True);
            Assert.That(cycle.OperationProgress(definition.PumpSeconds / 2), Is.EqualTo(.5f).Within(.001f));
            cycle.Tick(1);
            Assert.That(cycle.TryReload(2), Is.True);
            float middle = 2 + definition.ShellInsertSeconds / 2;
            Assert.That(cycle.OperationProgress(middle), Is.EqualTo(.5f).Within(.001f));
            Assert.That(cycle.Loaded, Is.EqualTo(3));
            Assert.That(cycle.TryFire(middle), Is.True);
            Assert.That(cycle.OperationProgress(middle), Is.EqualTo(0).Within(.001f));
            Assert.That(cycle.Loaded, Is.EqualTo(2));
        }

        [Test]
        public void PrefabKeepsMuzzleAndColliderWithOneLayerPerBodyRegion()
        {
            var root = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/EmergencyShift/Prefabs/Player/Player.prefab");
            var set = AssetDatabase.LoadAssetAtPath<PlayerSpriteSet>("Assets/EmergencyShift/Data/Player/Patrol.asset");
            set.Validate();
            Assert.That(root.GetComponents<PlayerSpriteView>(), Has.Length.EqualTo(1));
            Assert.That(root.GetComponent<CapsuleCollider2D>().size, Is.EqualTo(new Vector2(.56f, .88f)));
            var body = root.transform.Find("Capsule visual").GetComponent<SpriteRenderer>();
            var feet = body.transform.Find("Walking legs").GetComponent<SpriteRenderer>();
            Material lit = AssetDatabase.LoadAssetAtPath<Material>("Assets/EmergencyShift/Materials/Shared/FlatLit.mat");
            var hood = root.transform.Find("Flashlight aim").GetComponent<SpriteRenderer>();
            var lens = hood.transform.Find("Flashlight beam").GetComponent<SpriteRenderer>();
            Assert.That(lit, Is.Not.Null);
            foreach (SpriteRenderer part in new[] { body, feet, hood })
            {
                Assert.That(part.sharedMaterial, Is.EqualTo(lit));
                Assert.That(part.sprite, Is.Not.Null);
            }

            Assert.That(hood.sortingOrder, Is.GreaterThan(body.sortingOrder));
            Assert.That(lens.sortingOrder, Is.GreaterThan(hood.sortingOrder));
            Assert.That(lens.enabled, Is.False);
            Assert.That(lens.transform.localPosition, Is.EqualTo(new Vector3(0, .18f, 0)));
            Assert.That(lens.sprite.bounds.center.magnitude, Is.LessThan(.01f));
            var item = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/EmergencyShift/Prefabs/Loot/FlashlightPickup.prefab");
            var drop = item.transform.Find("Flashlight body").GetComponent<SpriteRenderer>();
            Assert.That(drop.sprite, Is.Not.Null);
            Assert.That(drop.sharedMaterial, Is.EqualTo(lit));
            Assert.That(feet.sortingOrder, Is.LessThan(body.sortingOrder));
            Assert.That(feet.sprite, Is.EqualTo(set.Rest));
            Transform pivot = root.transform.Find("Weapon aim");
            Assert.That(pivot.Find("Muzzle").localPosition, Is.EqualTo(new Vector3(.16f, .63f, 0)));
            foreach (SpriteRenderer old in pivot.GetComponentsInChildren<SpriteRenderer>(true))
            {
                Assert.That(old.enabled, Is.False);
            }
        }
    }
}
