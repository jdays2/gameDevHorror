using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using EmergencyShift;
using EmergencyShift.Features.PlayerInput.Logic;
using EmergencyShift.Features.PlayerMovement;
using UnityEditor;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class RecordPatrol
{
    private sealed class Input : IPlayerInput
    {
        public Vector2 Movement { get; set; }
        public Vector2 PointerPosition => Vector2.zero;
        public bool HasPointer => false;
        public bool FirePressed => false;
        public bool FireHeld => false;
        public bool InteractPressed => false;
        public bool ReloadPressed => false;
        public bool SelectPistolPressed => false;
        public bool SelectShotgunPressed => false;
        public bool ToggleLightPressed => false;
        public bool RestartPressed => false;
        public bool RefillAmmoPressed => false;
        public bool DialogueAdvancePressed => false;
        public bool PausePressed => false;
        public bool ConfirmationHeld => false;
    }

    // Run in a new Play session on the authored MorgueRouteTest map.
    public static async Task<string> Door()
    {
        if (!Application.isPlaying || SceneManager.GetActiveScene().name != "MorgueRouteTest")
        {
            throw new InvalidOperationException("Open MorgueRouteTest in Play mode.");
        }

        EditorWindow.GetWindow(typeof(Editor).Assembly.GetType("UnityEditor.GameView")).Focus();
        var roots = SceneManager.GetActiveScene().GetRootGameObjects();
        var player = roots.SelectMany(r => r.GetComponentsInChildren<PlayerLife2D>()).Single();
        var door = roots.SelectMany(r => r.GetComponentsInChildren<Door2D>()).Single(d => d.name == "S-C0 - ordinary");
        var target = player.GetComponent<PlayerInteraction>();
        var weapon = player.GetComponent<PlayerWeapon2D>();
        var motor = player.GetComponent<PlayerMotor2D>();
        var light = player.GetComponent<Flashlight2D>();
        var input = new Input();
        var log = new List<string> { "frame,x,y,open,moving" };
        float original = Time.captureDeltaTime;
        Texture2D frame = null;
        var folder = Directory.CreateDirectory("Temp/Task012Door");
        try
        {
            Time.captureDeltaTime = .05f;
            for (int i = 0; i < 80 && !weapon.IsOperational; i++)
            {
                await Awaitable.NextFrameAsync();
            }
            if (!weapon.IsOperational || door.IsOpen)
            {
                throw new InvalidOperationException("Need a fresh start with active input.");
            }

            motor.Construct(new PlayerMovementControllerFactory(input, new GameplayInputBlock()));
            light.Acquire();
            light.SetPower(true);
            light.AimAt(door.InteractionPosition + Vector2.right * 12);
            int width = Mathf.Min(Screen.width / 2 * 2, 2720);
            int height = Mathf.Min(Screen.height / 2 * 2, 1440);
            frame = new Texture2D(width, height, TextureFormat.RGB24, false);
            var rect = new Rect((Screen.width - width) / 2, (Screen.height - height) / 2, width, height);
            for (int i = 0; i < 84; i++)
            {
                if (i == 9 || i == 43)
                {
                    input.Movement = Vector2.right;
                }
                if (i == 27 || i == 72)
                {
                    input.Movement = Vector2.zero;
                }
                if (i == 35)
                {
                    target.RefreshTarget();
                    if (target.CurrentDoor != door || !target.TryInteractCurrent())
                    {
                        throw new InvalidOperationException("S-C0 unavailable at " + player.transform.position);
                    }
                }

                await Awaitable.EndOfFrameAsync();
                frame.ReadPixels(rect, 0, 0, false);
                File.WriteAllBytes(Path.Combine(folder.FullName, i.ToString("D4") + ".jpg"), frame.EncodeToJPG(94));
                var point = player.transform.position;
                log.Add(FormattableString.Invariant($"{i},{point.x:F3},{point.y:F3},{door.IsOpen},{door.IsMoving}"));
            }

            if (!door.IsOpen || player.transform.position.x < door.transform.position.x + 1)
            {
                throw new InvalidOperationException("Door passage not completed.");
            }
            File.WriteAllLines("Docs/Validation/PlayerIsometricTask012/Door.csv", log);
            return "S-C0 " + door.transform.position + ", end " + player.transform.position + ", " + width + "x" + height;
        }
        finally
        {
            input.Movement = Vector2.zero;
            Time.captureDeltaTime = original;
            player.GetComponent<PlayerAim2D>().ClearScriptedTarget();
            if (frame != null)
            {
                UnityEngine.Object.Destroy(frame);
            }
        }
    }

    public static async Task<string> Record()
    {
        if (!Application.isPlaying)
        {
            throw new InvalidOperationException("Requires a disposable Play session.");
        }

        EditorWindow.GetWindow(typeof(Editor).Assembly.GetType("UnityEditor.GameView")).Focus();
        Scene scene = SceneManager.GetActiveScene();
        var player = scene.GetRootGameObjects().SelectMany(r => r.GetComponentsInChildren<PlayerLife2D>()).Single();
        var weapon = player.GetComponent<PlayerWeapon2D>();
        var light = player.GetComponent<Flashlight2D>();
        var motor = player.GetComponent<PlayerMotor2D>();
        var aim = player.GetComponent<PlayerAim2D>();
        var feet = player.GetComponent<PlayerFootsteps2D>();
        var upper = player.transform.Find("Capsule visual").GetComponent<SpriteRenderer>();
        var lower = upper.transform.Find("Walking legs").GetComponent<SpriteRenderer>();
        var hood = player.transform.Find("Flashlight aim").GetComponent<SpriteRenderer>();
        var lens = hood.transform.Find("Flashlight beam").GetComponent<SpriteRenderer>();
        var view = new SerializedObject(player.GetComponent("PlayerSpriteView"));
        var fitted = (Sprite)view.FindProperty("fittedHood").objectReferenceValue;
        var bare = (Sprite)view.FindProperty("bareHood").objectReferenceValue;
        var muzzle = player.transform.Find("Weapon aim/Muzzle");
        var pistol = AssetDatabase.LoadAssetAtPath<WeaponDefinition>("Assets/EmergencyShift/Data/Weapons/PistolDefinition.asset");
        var pump = AssetDatabase.LoadAssetAtPath<WeaponDefinition>("Assets/EmergencyShift/Data/Weapons/PumpShotgun.asset");
        var input = new Input();
        var log = new List<string> { "frame,x,y,step,phase,upper,lower,weapon,state,loaded,shots,light,owned,hood,lens,offset,twist" };
        string dir = Path.GetFullPath("Temp/Task012Frames");
        Directory.CreateDirectory(dir);
        float delta = Time.captureDeltaTime;
        float worst = 0;
        Texture2D capture = null;
        try
        {
            Time.captureDeltaTime = .05f;
            for (int i = 0; i < 80 && !weapon.IsOperational; i++)
            {
                await Awaitable.NextFrameAsync();
            }

            if (!weapon.IsOperational)
            {
                return "Waiting for level input gate. Health " + player.Health + ", time scale " + Time.timeScale;
            }

            motor.Construct(new PlayerMovementControllerFactory(input, new GameplayInputBlock()));
            Vector2 origin = player.transform.position;
            Vector2 target = origin + Vector2.down * 8;
            light.AimAt(target);
            int width = Mathf.Min(1920, Screen.width / 2 * 2);
            int height = Mathf.Min(1120, Screen.height / 2 * 2);
            capture = new Texture2D(width, height, TextureFormat.RGB24, false);
            var area = new Rect((Screen.width - width) / 2, (Screen.height - height) / 2, width, height);
            int firstStep = feet.StepsPlayed;
            int shots = weapon.ShotsFired;
            float worstTwist = 0;
            float worstBore = 0;
            for (int frame = 0; frame < 234; frame++)
            {
                if (frame == 12)
                {
                    input.Movement = Vector2.down;
                }
                if (frame == 32 || frame == 68 || frame == 115)
                {
                    input.Movement = Vector2.zero;
                }
                if (frame == 37)
                {
                    light.Acquire();
                    light.SetPower(true);
                }
                if (frame == 66 || frame == 73)
                {
                    light.Toggle();
                }
                if (frame == 76)
                {
                    weapon.Acquire(24, pistol);
                    weapon.TryEquip(pistol.SelectionSlot);
                }
                if (frame == 54 || frame == 102)
                {
                    input.Movement = Vector2.up;
                }
                if (frame == 99)
                {
                    aim.SetScriptedTarget((Vector2)player.transform.position + Vector2.down * 8);
                }
                if (frame == 99 || frame == 174 || frame == 206)
                {
                    if (!weapon.TryFire())
                    {
                        throw new InvalidOperationException("Shot refused at frame " + frame + " " + weapon.Phase);
                    }
                    worst = Mathf.Max(worst, Vector2.Distance(muzzle.position, weapon.LastShotOrigin));
                }
                if (frame == 104 || frame == 196)
                {
                    if (!weapon.TryReload())
                    {
                        throw new InvalidOperationException("Reload refused at " + frame);
                    }
                }
                if (frame == 135)
                {
                    weapon.Acquire(16, pump);
                    weapon.TryEquip(pump.SelectionSlot);
                }

                if (frame >= 83 && frame < 99)
                {
                    Vector2 bearing = frame < 88 ? Vector2.right : Vector2.left;
                    if (frame >= 93)
                    {
                        bearing = Vector2.up;
                    }

                    aim.SetScriptedTarget((Vector2)player.transform.position + bearing * 8);
                }

                if (frame > 131)
                {
                    aim.SetScriptedTarget((Vector2)player.transform.position + new Vector2(-5, 7));
                }

                await Awaitable.EndOfFrameAsync();
                float twist = Vector2.Angle(upper.transform.up, hood.transform.up);
                worstTwist = Mathf.Max(worstTwist, twist);
                if (twist > 2f)
                {
                    throw new InvalidOperationException("Head lag at " + frame + " degrees " + twist);
                }

                if (frame == 99 || frame == 174 || frame == 206)
                {
                    float bore = Vector2.Angle(upper.transform.up, weapon.LastShotDirection);
                    worstBore = Mathf.Max(worstBore, bore);
                    if (bore > .1f || Vector2.Angle(upper.transform.up, muzzle.parent.up) > .1f)
                    {
                        throw new InvalidOperationException("Wrong shot bearing at " + frame);
                    }
                }
                float offset = Vector2.Distance(light.Origin, lens.transform.position);
                var expected = light.IsOwned ? fitted : bare;
                if (offset > .0001f || hood.sprite != expected || lens.enabled != light.IsOn ||
                    Vector2.Dot(hood.transform.up, light.Direction) < .9999f ||
                    Vector2.Distance(hood.transform.TransformPoint(0, .18f, 0), light.Origin) > .0001f ||
                    upper.sharedMaterial.name != "FlatLit" || lower.sharedMaterial != upper.sharedMaterial ||
                    hood.sharedMaterial != upper.sharedMaterial)
                {
                    throw new InvalidOperationException("Light or layer mismatch on frame " + frame);
                }
                capture.ReadPixels(area, 0, 0, false);
                File.WriteAllBytes(Path.Combine(dir, frame.ToString("D4") + ".jpg"), capture.EncodeToJPG(94));
                Vector3 point = player.transform.position;
                log.Add(FormattableString.Invariant($"{frame},{point.x:F3},{point.y:F3},{feet.StepsPlayed},{feet.StridePhase:F3},{upper.sprite.name},{lower.sprite.name},{weapon.HasWeapon},{weapon.Phase},{weapon.LoadedAmmo},{weapon.ShotsFired},{light.IsOn},{light.IsOwned},{hood.sprite.name},{lens.enabled},{offset:F6},{twist:F3}"));
            }

            File.WriteAllLines("Docs/Validation/PlayerIsometricTask012/Play.csv", log);
            return scene.name + " " + width + "x" + height + " shots " + (weapon.ShotsFired - shots) +
                " steps " + (feet.StepsPlayed - firstStep) + " muzzle delta " + worst + " max twist " + worstTwist + " shot direction error " + worstBore;
        }
        finally
        {
            input.Movement = Vector2.zero;
            Time.captureDeltaTime = delta;
            aim.ClearScriptedTarget();
            if (capture != null)
            {
                UnityEngine.Object.Destroy(capture);
            }
        }
    }
}
