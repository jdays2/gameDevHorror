using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using EmergencyShift;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class AuditPatrol
{
    private const string Root = "Docs/Validation/PlayerIsometricTask012/";
    private const string Prefab = "Assets/EmergencyShift/Prefabs/Player/Player.prefab";

    public static string Before() => Audit(false);
    public static string After() => Audit(true);

    private static string Audit(bool installed)
    {
        if (EditorApplication.isPlaying || EditorApplication.isCompiling)
        {
            throw new InvalidOperationException("Wait for Edit mode.");
        }

        var records = new List<string>();
        string[] scenes = AssetDatabase.FindAssets("t:Scene", new[] { "Assets/EmergencyShift/Scenes" })
            .Select(AssetDatabase.GUIDToAssetPath)
            .Where(path => AssetDatabase.GetDependencies(path, true).Contains(Prefab))
            .OrderBy(path => path).ToArray();
        foreach (string path in scenes)
        {
            Scene scene = SceneManager.GetSceneByPath(path);
            bool preview = !scene.isLoaded;
            if (preview)
            {
                scene = EditorSceneManager.OpenPreviewScene(path);
            }

            try
            {
                var roots = scene.GetRootGameObjects();
                var ids = roots.SelectMany(root => root.GetComponentsInChildren<PersistentEntity2D>(true))
                    .Select(item => item.Id).Where(id => !string.IsNullOrWhiteSpace(id)).OrderBy(id => id).ToArray();
                int duplicates = ids.Length - ids.Distinct().Count();
                var players = roots.SelectMany(root => root.GetComponentsInChildren<PlayerLife2D>(true)).ToArray();
                foreach (var player in players)
                {
                    Transform root = player.transform;
                    Transform body = root.Find("Capsule visual");
                    var pivot = root.Find("Weapon aim");
                    var exit = pivot.Find("Muzzle");
                    var capsule = root.GetComponent<CapsuleCollider2D>();
                    var status = PrefabUtility.GetPrefabInstanceStatus(root);
                    int missing = root.GetComponentsInChildren<Transform>(true)
                        .Sum(t => GameObjectUtility.GetMonoBehavioursWithMissingScriptCount(t.gameObject));
                    string owner = root.parent == null ? "root" : root.parent.name;
                    records.Add(string.Join(" | ",path,owner,root.name,status,root.position.ToString("F5"),
                        root.rotation.ToString("F5"),root.lossyScale.ToString("F5"),capsule.size,capsule.offset,
                        exit.localPosition,root.GetComponentsInChildren<AudioSource>(true).Length,
                        root.GetComponentsInChildren<UnityEngine.Rendering.Universal.Light2D>(true).Length,
                        missing,ids.Length,duplicates,Hash128.Compute(string.Join(",",ids)),scene.isDirty));
                    if (!installed)
                    {
                        continue;
                    }

                    var torso = body.GetComponent<SpriteRenderer>();
                    Transform lower = body.Find("Walking legs");
                    var legs = lower.GetComponent<SpriteRenderer>();
                    var view = root.GetComponent("PlayerSpriteView");
                    if (view == null || missing != 0 || torso.sprite == null || legs.sprite == null ||
                        lower.localPosition != Vector3.zero || lower.localScale != Vector3.one ||
                        legs.sortingOrder >= torso.sortingOrder || legs.sharedMaterial != torso.sharedMaterial ||
                        pivot.GetComponentsInChildren<SpriteRenderer>(true).Any(r => r.enabled) ||
                        PrefabUtility.IsAddedGameObjectOverride(lower.gameObject))
                    {
                        throw new InvalidOperationException("Player presentation mismatch on " + path);
                    }

                    var hood = root.Find("Flashlight aim").GetComponent<SpriteRenderer>();
                    var lens = hood.transform.Find("Flashlight beam").GetComponent<SpriteRenderer>();
                    if (torso.sharedMaterial.name != "FlatLit" || hood.sharedMaterial != torso.sharedMaterial ||
                        hood.sprite == null || lens.sprite == null || lens.enabled ||
                        hood.sortingOrder <= torso.sortingOrder || lens.sortingOrder <= hood.sortingOrder ||
                        lens.transform.localPosition != new Vector3(0, .18f, 0))
                    {
                        throw new InvalidOperationException("Suit or headlamp mismatch on " + path);
                    }

                    var data = new SerializedObject(view);
                    foreach (string field in new[] { "sprites", "torso", "boots", "weaponPivot", "hood", "lens", "bareHood", "fittedHood" })
                    {
                        if (data.FindProperty(field).objectReferenceValue == null)
                        {
                            throw new InvalidOperationException("Missing " + field + " on " + path);
                        }
                    }
                }
            }
            finally
            {
                if (preview)
                {
                    EditorSceneManager.ClosePreviewScene(scene);
                }
            }
        }

        string file = Root + (installed ? "After.txt" : "Before.txt");
        File.WriteAllLines(file, records);
        bool same = File.ReadAllLines(Root + "Before.txt").SequenceEqual(records);
        return "Scenes " + scenes.Length + ", players " + records.Count + ", same transforms and references " + same;
    }
}
