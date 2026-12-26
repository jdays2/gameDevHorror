#if UNITY_EDITOR
using System.Collections;
using NUnit.Framework;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace EmergencyShift.Tests
{
    public sealed class SleeperBrainSceneTests
    {
        private Scene scene;
        private Scene previous;

        [UnityTearDown]
        public IEnumerator Cleanup()
        {
            if (previous.IsValid() && previous.isLoaded)
            {
                SceneManager.SetActiveScene(previous);
            }

            if (scene.IsValid() && scene.isLoaded)
            {
                yield return SceneManager.UnloadSceneAsync(scene);
            }
        }

        [UnityTest]
        public IEnumerator PartialWakeTargetDeathFinishesTheBodyMovementWithoutSnappingToWalk()
        {
            previous = SceneManager.GetActiveScene();
            const string path = "Assets/EmergencyShift/Scenes/MechanicsSandbox.unity";
            yield return EditorSceneManager.LoadSceneAsyncInPlayMode(path, new LoadSceneParameters(LoadSceneMode.Additive));
            scene = SceneManager.GetSceneByPath(path);
            SceneManager.SetActiveScene(scene);
            LevelContext2D context = null;
            foreach (GameObject root in scene.GetRootGameObjects())
            {
                foreach (ShadowStalker2D actor in root.GetComponentsInChildren<ShadowStalker2D>(true))
                {
                    actor.gameObject.SetActive(false);
                }
                foreach (Sleeper2D actor in root.GetComponentsInChildren<Sleeper2D>(true))
                {
                    actor.gameObject.SetActive(false);
                }
                context = context != null ? context : root.GetComponentInChildren<LevelContext2D>(true);
            }
            Assert.That(context, Is.Not.Null);
            context.Player.SetHealthCapacity(100, 100);
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/EmergencyShift/Prefabs/Enemies/Sleeper.prefab");
            GameObject enemy = context.CreateInstance(prefab, new Vector3(100, 100, 0), Quaternion.identity);
            var sleeper = enemy.GetComponent<Sleeper2D>();
            var animator = enemy.GetComponent<SleeperSpriteAnimator>();
            Assert.That(animator, Is.Not.Null);
            float captureDelta = Time.captureDeltaTime;
            try
            {
                Time.captureDeltaTime = 1f / 60;
                Sleeper2D.Snapshot waking = sleeper.CaptureState();
                waking.state = Sleeper2D.BehaviourState.Waking;
                waking.aggro = true;
                waking.age = .45f;
                sleeper.RestoreState(waking);
                animator.RestoreVisualRotation(Quaternion.identity);
                yield return null;
                float before = animator.DisplayedBodyFold;
                Assert.That(before, Is.InRange(.4f, .6f));

                Assert.That(context.Player.TakeDamage(999), Is.True);
                yield return new WaitForFixedUpdate();
                yield return null;
                Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.TargetDead));
                Assert.That(animator.DisplayedBodyFold, Is.GreaterThan(0).And.LessThan(before));
                Assert.That(animator.CurrentFrame / animator.SpriteSet.Phases, Is.GreaterThan(0),
                    "A cut during waking must still display an intermediate whole-body row.");
                int completionFrames = Mathf.CeilToInt(animator.SpriteSet.ClosureSeconds / Time.captureDeltaTime) + 2;
                for (int frame = 0; frame < completionFrames; frame++)
                {
                    yield return null;
                }
                Assert.That(animator.DisplayedBodyFold, Is.Zero);
                Assert.That(animator.CurrentFrame / animator.SpriteSet.Phases, Is.Zero);
                Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.TargetDead));
            }
            finally
            {
                Time.captureDeltaTime = captureDelta;
            }
        }

        [UnityTest]
        public IEnumerator RealSleeperWakesToBeamKeepsAggroCommitsLungeAndRestoresSilently()
        {
            previous = SceneManager.GetActiveScene();
            const string path = "Assets/EmergencyShift/Scenes/MechanicsSandbox.unity";
            yield return EditorSceneManager.LoadSceneAsyncInPlayMode(path, new LoadSceneParameters(LoadSceneMode.Additive));
            scene = SceneManager.GetSceneByPath(path);
            SceneManager.SetActiveScene(scene);
            LevelContext2D context = null;
            foreach (GameObject root in scene.GetRootGameObjects())
            {
                foreach (ShadowStalker2D actor in root.GetComponentsInChildren<ShadowStalker2D>(true))
                {
                    actor.gameObject.SetActive(false);
                }

                foreach (Sleeper2D actor in root.GetComponentsInChildren<Sleeper2D>(true))
                {
                    actor.gameObject.SetActive(false);
                }

                context = context != null ? context : root.GetComponentInChildren<LevelContext2D>(true);
            }

            Assert.That(context, Is.Not.Null);
            PlayerLife2D player = context.Player;
            player.SetHealthCapacity(100, 100);
            player.GetComponent<PlayerMotor2D>().enabled = false;
            var playerBody = player.GetComponent<Rigidbody2D>();
            playerBody.position = new Vector2(101, 100);
            playerBody.linearVelocity = Vector2.zero;
            player.transform.position = new Vector3(101, 100, 0);
            context.Flashlight.SetPower(false);
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/EmergencyShift/Prefabs/Enemies/Sleeper.prefab");
            GameObject enemy = context.CreateInstance(prefab, new Vector3(100, 100, 0), Quaternion.identity);
            var sleeper = enemy.GetComponent<Sleeper2D>();
            sleeper.Configure(player.transform, context.Flashlight, 1 << 8);
            enemy.GetComponent<Rigidbody2D>().constraints = RigidbodyConstraints2D.FreezeAll;
            yield return new WaitForSeconds(.1f);
            Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.Sleeping));
            Assert.That(sleeper.HasAggro, Is.False, "Proximity alone does not wake this species.");
            var body = enemy.transform.Find("Visual/Body").GetComponent<SpriteRenderer>();
            var animator = enemy.GetComponent<SleeperSpriteAnimator>();
            Assert.That(animator, Is.Not.Null);
            Assert.That(animator.SpriteSet, Is.Not.Null);
            var stalker = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/EmergencyShift/Prefabs/Enemies/ShadowStalker.prefab");
            var reference = stalker.GetComponent<StalkerSpriteAnimator>().SpriteSet;
            Assert.That(animator.SpriteSet, Is.SameAs(reference));
            Assert.That(body.sharedMaterial.shader.name, Is.EqualTo("EmergencyShift/Sleeper Palette Lit"));
            Assert.That(body.sprite, Is.SameAs(reference.Frame(reference.FrameIndex(0, 1))));
            Assert.That(animator.DisplayedBodyFold, Is.EqualTo(1).Within(.001f));
            Assert.That(animator.CurrentFrame / animator.SpriteSet.Phases, Is.EqualTo(animator.SpriteSet.ClosureRows - 1),
                "Sleeping must use the last whole-body fold row, not only a shut eye.");
            Assert.That(enemy.GetComponent<EnemyPresentationSource2D>().BodyPosture, Is.EqualTo(EnemyBodyPosture.Folded));
            // Compare to the actual shared drawing, including its transparent padding.
            Vector2 extended = reference.Frame(reference.FrameIndex(0, 0)).bounds.size;
            Assert.That(body.sprite.bounds.size.x, Is.LessThan(extended.x * .65f));
            Assert.That(body.sprite.bounds.size.y, Is.LessThan(extended.y * .65f));
            context.Flashlight.AimAt(enemy.transform.position);
            context.Flashlight.SetPower(true);
            var wall = new GameObject("Beam obstruction");
            wall.layer = 8;
            wall.transform.position = new Vector3(100.5f, 100, 0);
            wall.AddComponent<BoxCollider2D>().size = new Vector2(.1f, 3);
            Physics2D.SyncTransforms();
            yield return new WaitForSeconds(.8f);
            Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.Sleeping), "Wall blocks beam exposure.");
            wall.SetActive(false);
            Physics2D.SyncTransforms();
            float deadline = Time.time + 2.5f;
            while (!sleeper.HasAggro && Time.time < deadline)
            {
                yield return null;
            }

            Assert.That(sleeper.HasAggro, Is.True);
            Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.Waking));
            Assert.That(enemy.GetComponent<EnemyPresentationSource2D>().BodyPosture, Is.EqualTo(EnemyBodyPosture.Unfolding));
            context.Flashlight.SetPower(false);
            deadline = Time.time + 2.5f;
            while (sleeper.State != Sleeper2D.BehaviourState.Attacking && Time.time < deadline)
            {
                yield return null;
            }

            Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.Attacking));
            Vector2 heading = sleeper.AttackHeading;
            Assert.That(heading.x, Is.GreaterThan(.9f));
            playerBody.position = new Vector2(100, 101);
            player.transform.position = new Vector3(100, 101, 0);
            Physics2D.SyncTransforms();
            int health = player.Health;
            deadline = Time.time + 1.5f;
            while (sleeper.State == Sleeper2D.BehaviourState.Attacking && Time.time < deadline)
            {
                Assert.That(sleeper.AttackHeading, Is.EqualTo(heading));
                yield return null;
            }

            Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.Recovering));
            Assert.That(player.Health, Is.EqualTo(health), "Committed attack cannot turn into a sideways bite.");
            Assert.That(sleeper.HasAggro, Is.True, "Turning the beam off cannot erase aggro.");
            Sleeper2D.Snapshot snapshot = sleeper.CaptureState();
            int states = 0;
            sleeper.StateChanged += _ => states++;
            sleeper.RestoreState(snapshot);
            Assert.That(states, Is.Zero);
            Assert.That(sleeper.CaptureState().heading, Is.EqualTo(snapshot.heading));
            Sprite poseAtHit = body.sprite;
            sleeper.ReceiveBulletHit(99, enemy.transform.position, Vector2.right);
            Assert.That(sleeper.State, Is.EqualTo(Sleeper2D.BehaviourState.Dead));
            Assert.That(enemy.GetComponent<Rigidbody2D>().simulated, Is.False);
            Assert.That(states, Is.EqualTo(1));
            yield return null;
            Assert.That(body.sprite, Is.SameAs(poseAtHit), "The new body must keep its last pose until rupture instead of expanding into a legacy Death frame.");
            Object.Destroy(enemy);
            Object.Destroy(wall);
            yield return null;
        }
    }
}
#endif
