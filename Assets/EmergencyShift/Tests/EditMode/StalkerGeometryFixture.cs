using EmergencyShift.Features.Enemies.Config;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

namespace EmergencyShift.Tests
{
    /// <summary>Numerical input for offline pose solvers, independent of any imported artwork.</summary>
    public abstract class StalkerGeometryFixture
    {
        protected StalkerRigProfile Profile { get; private set; }
        protected StalkerSpriteSet Sprites { get; private set; }

        [SetUp]
        public void CreateGeometry()
        {
            Profile = ScriptableObject.CreateInstance<StalkerRigProfile>();
            Sprites = ScriptableObject.CreateInstance<StalkerSpriteSet>();
            using var profile = new SerializedObject(Profile);
            var limbs = profile.FindProperty("limbs");
            limbs.arraySize = 6;
            SetLimb(limbs, 0, "LF", new(-40, 44), new(-103, 119), new(-37, 193), .46f, .46f, 0);
            SetLimb(limbs, 1, "RF", new(39, 42), new(112, 106), new(57, 185), .46f, .46f, .5f);
            SetLimb(limbs, 2, "LM", new(-53, -1), new(-134, 11), new(-179, -65), .40f, .41f, .5f);
            SetLimb(limbs, 3, "RM", new(54, -6), new(136, -10), new(162, -87), .40f, .41f, 0);
            SetLimb(limbs, 4, "LR", new(-46, -52), new(-104, -133), new(-49, -199), .48f, .43f, 0);
            SetLimb(limbs, 5, "RR", new(45, -52), new(100, -126), new(59, -194), .48f, .43f, .5f);
            profile.ApplyModifiedPropertiesWithoutUndo();
        }

        private static void SetLimb(SerializedProperty limbs, int index, string id, Vector2 hip, Vector2 knee,
            Vector2 tip, float upper, float lower, float phase)
        {
            const float pixelsPerUnit = 224;
            var limb = limbs.GetArrayElementAtIndex(index);
            limb.FindPropertyRelative("Id").stringValue = id;
            limb.FindPropertyRelative("Hip").vector2Value = hip / pixelsPerUnit;
            limb.FindPropertyRelative("Knee").vector2Value = knee / pixelsPerUnit;
            limb.FindPropertyRelative("Tip").vector2Value = tip / pixelsPerUnit;
            limb.FindPropertyRelative("UpperLength").floatValue = upper;
            limb.FindPropertyRelative("LowerLength").floatValue = lower;
            limb.FindPropertyRelative("PhaseOffset").floatValue = phase;
        }

        [TearDown]
        public void DestroyGeometry()
        {
            Object.DestroyImmediate(Sprites);
            Object.DestroyImmediate(Profile);
        }
    }
}
