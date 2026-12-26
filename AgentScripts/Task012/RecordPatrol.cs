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
        var muzzle = player.transform.Find("Weapon aim/Muzzle");
        var pistol = AssetDatabase.LoadAssetAtPath<WeaponDefinition>("Assets/EmergencyShift/Data/Weapons/PistolDefinition.asset");
        var pump = AssetDatabase.LoadAssetAtPath<WeaponDefinition>("Assets/EmergencyShift/Data/Weapons/PumpShotgun.asset");
        var input = new Input();
        var log = new List<string> { "frame,x,y,step,phase,upper,lower,weapon,state,loaded,shots,light" };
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
                if (frame == 76)
                {
                    weapon.Acquire(24, pistol);
                    weapon.TryEquip(pistol.SelectionSlot);
                }
                if (frame == 54 || frame == 102)
                {
                    input.Movement = Vector2.up;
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

                if (frame > 131)
                {
                    aim.SetScriptedTarget((Vector2)player.transform.position + new Vector2(-5, 7));
                }

                await Awaitable.EndOfFrameAsync();
                capture.ReadPixels(area, 0, 0, false);
                File.WriteAllBytes(Path.Combine(dir, frame.ToString("D4") + ".jpg"), capture.EncodeToJPG(94));
                Vector3 point = player.transform.position;
                log.Add(FormattableString.Invariant($"{frame},{point.x:F3},{point.y:F3},{feet.StepsPlayed},{feet.StridePhase:F3},{upper.sprite.name},{lower.sprite.name},{weapon.HasWeapon},{weapon.Phase},{weapon.LoadedAmmo},{weapon.ShotsFired},{light.IsOn}"));
            }

            File.WriteAllLines("Docs/Validation/PlayerIsometricTask012/Play.csv", log);
            return scene.name + " " + width + "x" + height + " shots " + (weapon.ShotsFired - shots) +
                " steps " + (feet.StepsPlayed - firstStep) + " muzzle delta " + worst;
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
