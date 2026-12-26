using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using EmergencyShift;
using EmergencyShift.Features.PlayerPresentation.Config;
using EmergencyShift.Features.PlayerPresentation.View;
using Newtonsoft.Json.Linq;
using UnityEditor;
using UnityEditor.U2D.Sprites;
using UnityEngine;

public static class InstallPatrol
{
    private const string Source = "Concepts/Used/Visual/PlayerPatrol01/";
    private const string Art = "Assets/EmergencyShift/Art/Player/";
    private const string Config = "Assets/EmergencyShift/Data/Player/Patrol.asset";
    private const string Prefab = "Assets/EmergencyShift/Prefabs/Player/Player.prefab";

    public static string Install()
    {
        if (EditorApplication.isPlayingOrWillChangePlaymode || EditorApplication.isCompiling)
        {
            throw new InvalidOperationException("Stop Play and finish compilation.");
        }

        if (!AssetDatabase.IsValidFolder(Art.TrimEnd('/')))
        {
            AssetDatabase.CreateFolder("Assets/EmergencyShift/Art", "Player");
        }

        JObject spec = JObject.Parse(File.ReadAllText(Source + "Patrol.json"));
        var set = AssetDatabase.LoadAssetAtPath<PlayerSpriteSet>(Config);
        bool create = set == null;
        if (create)
        {
            set = ScriptableObject.CreateInstance<PlayerSpriteSet>();
        }

        var data = new SerializedObject(set);
        var rows = data.FindProperty("loadouts");
        rows.arraySize = 3;
        AddWeapon(rows, 1, "PistolDefinition");
        AddWeapon(rows, 2, "PumpShotgun");
        var parts = new Dictionary<string, Sprite>();
        int total = 0;
        foreach (JObject sheet in spec["sheets"])
        {
            Sprite[] sprites = Import(spec, sheet);
            total += sprites.Length;
            foreach (JObject clip in sheet["clips"])
            {
                if ((int)clip["gear"] == -2)
                {
                    parts.Add((string)clip["name"], sprites[(int)clip["start"]]);
                    continue;
                }

                Assign(data, rows, clip, sprites);
            }
        }

        if (create)
        {
            data.FindProperty("settleSeconds").floatValue = .095f;
        }

        data.ApplyModifiedPropertiesWithoutUndo();
        set.Validate();
        if (create)
        {
            AssetDatabase.CreateAsset(set, Config);
        }

        AssetDatabase.SaveAssetIfDirty(set);
        Connect(set, parts);
        SetPickup(parts["HeadlampPickup"]);
        return "Patrol sprites installed: " + total;
    }

    private static void AddWeapon(SerializedProperty rows, int slot, string name)
    {
        var weapon = AssetDatabase.LoadAssetAtPath<WeaponDefinition>("Assets/EmergencyShift/Data/Weapons/" + name + ".asset");
        if (weapon == null)
        {
            throw new InvalidOperationException(name);
        }

        rows.GetArrayElementAtIndex(slot).FindPropertyRelative("weapon").objectReferenceValue = weapon;
    }

    private static Sprite[] Import(JObject spec, JObject sheet)
    {
        string family = (string)sheet["name"];
        string path = Art + family + ".png";
        string original = Source + family + ".png";
        if (!File.Exists(path) || !File.ReadAllBytes(original).SequenceEqual(File.ReadAllBytes(path)))
        {
            File.Copy(original, path, true);
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport);
        }

        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        int total = (int)sheet["total"];
        int height = (int)sheet["height"];
        importer.textureType = TextureImporterType.Sprite;
        importer.spriteImportMode = SpriteImportMode.Multiple;
        importer.spritePixelsPerUnit = (int)spec["ppu"];
        importer.maxTextureSize = 4096;
        importer.alphaIsTransparency = true;
        importer.mipmapEnabled = false;
        importer.filterMode = FilterMode.Bilinear;
        importer.wrapMode = TextureWrapMode.Clamp;
        importer.isReadable = false;
        importer.textureCompression = TextureImporterCompression.CompressedHQ;
        var settings = new TextureImporterSettings();
        importer.ReadTextureSettings(settings);
        settings.spriteMeshType = SpriteMeshType.FullRect;
        settings.spriteGenerateFallbackPhysicsShape = false;
        importer.SetTextureSettings(settings);
        var factory = new SpriteDataProviderFactories();
        factory.Init();
        var provider = factory.GetSpriteEditorDataProviderFromObject(importer);
        provider.InitSpriteEditorDataProvider();
        var old = provider.GetSpriteRects().ToDictionary(s => s.name, s => s.spriteID);
        var slices = new SpriteRect[total];
        for (int i = 0; i < total; i++)
        {
            string name = family + "_" + i.ToString("D3");
            JToken cell = sheet["rects"][i];
            int w = (int)cell[2];
            int h = (int)cell[3];
            slices[i] = new SpriteRect
            {
                name = name,
                spriteID = old.TryGetValue(name, out GUID existing) ? existing : GUID.Generate(),
                rect = new Rect((int)cell[0], height - (int)cell[1] - h, w, h),
                alignment = SpriteAlignment.Custom,
                pivot = new Vector2((float)cell[4] / w, 1 - (float)cell[5] / h)
            };
        }

        provider.SetSpriteRects(slices);
        var names = provider.GetDataProvider<ISpriteNameFileIdDataProvider>();
        names.SetNameFileIdPairs(slices.Select(s => new SpriteNameFileIdPair(s.name, s.spriteID)));
        provider.Apply();
        importer.SaveAndReimport();
        Sprite[] result = AssetDatabase.LoadAllAssetsAtPath(path).OfType<Sprite>().OrderBy(s => s.name).ToArray();
        if (result.Length != total || result[0].rect.width != slices[0].rect.width || result[0].pixelsPerUnit != (int)spec["ppu"])
        {
            throw new InvalidOperationException("Unexpected import " + path + " " + result.Length);
        }

        return result;
    }

    private static void Assign(SerializedObject data, SerializedProperty rows, JObject clip, Sprite[] sprites)
    {
        string name = (string)clip["name"];
        int start = (int)clip["start"];
        int gear = (int)clip["gear"];
        if (name == "Rest")
        {
            data.FindProperty("rest").objectReferenceValue = sprites[start];
            return;
        }

        string key = char.ToLowerInvariant(name[0]) + name.Substring(1);
        SerializedProperty target;
        if (gear < 0)
        {
            target = data.FindProperty(key);
        }
        else
        {
            SerializedProperty row = rows.GetArrayElementAtIndex(gear / 2);
            if (name != "Lamp")
            {
                row = row.FindPropertyRelative(gear % 2 == 0 ? "dark" : "lit");
            }
            target = row.FindPropertyRelative(key);
        }

        int count = (int)clip["count"];
        target.FindPropertyRelative("count").intValue = count;
        target.FindPropertyRelative("seconds").floatValue = (float)clip["seconds"];
        var frames = target.FindPropertyRelative("frames");
        frames.arraySize = count * clip["dirs"].Count();
        for (int i = 0; i < frames.arraySize; i++)
        {
            frames.GetArrayElementAtIndex(i).objectReferenceValue = sprites[start + i];
        }
    }

    private static void SetPickup(Sprite sprite)
    {
        const string path = "Assets/EmergencyShift/Prefabs/Loot/FlashlightPickup.prefab";
        GameObject item = PrefabUtility.LoadPrefabContents(path);
        try
        {
            var drop = item.transform.Find("Flashlight body").GetComponent<SpriteRenderer>();
            drop.sprite = sprite;
            PrefabUtility.SaveAsPrefabAsset(item, path, out bool success);
            if (!success)
            {
                throw new IOException(path);
            }
        }
        finally
        {
            PrefabUtility.UnloadPrefabContents(item);
        }
    }

    private static SpriteRenderer SetLayer(Transform anchor, Sprite sprite, SpriteRenderer torso, int order, Material material)
    {
        if (!anchor.TryGetComponent(out SpriteRenderer layer))
        {
            layer = anchor.gameObject.AddComponent<SpriteRenderer>();
        }

        layer.sprite = sprite;
        layer.sharedMaterial = material;
        layer.sortingLayerID = torso.sortingLayerID;
        layer.sortingOrder = torso.sortingOrder + order;
        layer.color = Color.white;
        return layer;
    }

    private static void Connect(PlayerSpriteSet set, Dictionary<string, Sprite> parts)
    {
        GameObject root = PrefabUtility.LoadPrefabContents(Prefab);
        try
        {
            var torso = root.transform.Find("Capsule visual").GetComponent<SpriteRenderer>();
            Transform aim = root.transform.Find("Weapon aim");
            var view = root.GetComponent<PlayerSpriteView>();
            if (view == null)
            {
                view = root.AddComponent<PlayerSpriteView>();
                torso.transform.localScale = Vector3.one;
                var settings = new SerializedObject(root.GetComponent<PlayerFootsteps2D>());
                var spacing = settings.FindProperty("distancePerStep");
                if (Mathf.Approximately(spacing.floatValue, 1.05f))
                {
                    spacing.floatValue = 1.47f;
                    settings.ApplyModifiedPropertiesWithoutUndo();
                }
            }

            const string shared = "Assets/EmergencyShift/Materials/Shared/";
            var lit = AssetDatabase.LoadAssetAtPath<Material>(shared + "FlatLit.mat");
            var glow = AssetDatabase.LoadAssetAtPath<Material>(shared + "FlatUnlit.mat");
            if (lit == null || glow == null)
            {
                throw new InvalidOperationException("Missing sprite material.");
            }

            torso.sharedMaterial = lit;
            torso.color = Color.white;
            Transform head = root.transform.Find("Flashlight aim");
            var hood = SetLayer(head, parts["Hood"], torso, 1, lit);
            var lens = SetLayer(head.Find("Flashlight beam"), parts["Lens"], torso, 2, glow);
            lens.enabled = false;
            torso.sprite = set.Resolve(null).Select(false).Idle.Sample(0);
            Transform lower = torso.transform.Find("Walking legs");
            if (lower == null)
            {
                lower = new GameObject("Walking legs", typeof(SpriteRenderer)).transform;
                lower.SetParent(torso.transform, false);
            }

            var boots = lower.GetComponent<SpriteRenderer>();
            boots.sharedMaterial = torso.sharedMaterial;
            boots.sortingLayerID = torso.sortingLayerID;
            boots.sortingOrder = torso.sortingOrder - 1;
            boots.color = torso.color;
            boots.sprite = set.Rest;
            foreach (string part in new[] { "Barrel", "Slide", "Grip" })
            {
                aim.Find(part).GetComponent<SpriteRenderer>().enabled = false;
            }

            var data = new SerializedObject(view);
            data.FindProperty("sprites").objectReferenceValue = set;
            data.FindProperty("torso").objectReferenceValue = torso;
            data.FindProperty("boots").objectReferenceValue = boots;
            data.FindProperty("hood").objectReferenceValue = hood;
            data.FindProperty("lens").objectReferenceValue = lens;
            data.FindProperty("bareHood").objectReferenceValue = parts["Hood"];
            data.FindProperty("fittedHood").objectReferenceValue = parts["HoodMounted"];
            data.FindProperty("weaponPivot").objectReferenceValue = aim;
            data.ApplyModifiedPropertiesWithoutUndo();
            PrefabUtility.SaveAsPrefabAsset(root, Prefab, out bool success);
            if (!success)
            {
                throw new IOException(Prefab);
            }
        }
        finally
        {
            PrefabUtility.UnloadPrefabContents(root);
        }
    }
}
