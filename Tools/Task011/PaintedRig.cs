using System.Numerics;
using static System.MathF;
using V = System.Numerics.Vector3;

// Authored units: 224 units per metre. Origin at the eye. Y points down, Z above floor.
sealed class PaintedRig
{
    public const string Cache = "Library/Task011/";
    public const int W = 1254;
    public const float Density = 1.966f;
    public static readonly Vector2 Eye = new(628, 624);
    public static readonly Vector2[] Spurs = [new(562, 210), new(728, 269), new(264, 785), new(964, 789), new(573, 1024), new(738, 1050)];
    public readonly Leg[] Rest = new Leg[6];
    public readonly byte[] Skin = File.ReadAllBytes(Cache + "source.rgba");
    public PaintedRig()
    {
        float[] guide = File.ReadAllText(Cache + "guide.txt").Split(',').Select(float.Parse).ToArray();
        for (int i = 0; i < 6; i++)
        {
            int j = i * 6;
            V Point(int k, float h) => new((new Vector2(guide[j + k], guide[j + k + 1]) - Eye) / Density, h);
            Rest[i] = new Leg(i, Point(0, 56), Point(2, 86), new V((Spurs[i] - Eye) / Density, 2), true);
        }
    }

    public Leg[] Solve(float phase, float fold, float bite)
    {
        var legs = new Leg[6];
        var animator = new Pose(phase, fold, bite, false);
        foreach (var rest in Rest)
        {
            int i = rest.Id;
            var target = animator.Legs[i];
            V hip = new(rest.Hip.X, rest.Hip.Y, animator.Height);
            V tip = target.Tip;
            if (i / 2 == 1) tip.X += Sign(tip.X) * 22 * fold * fold;
            float a = V.Distance(rest.Hip, rest.Knee);
            float b = V.Distance(rest.Tip, rest.Knee);
            V axis = V.Normalize(tip - hip);
            float d = V.Distance(tip, hip);
            float proj = (a * a + d * d - b * b) / (2 * d);
            V restAxis = V.Normalize(rest.Tip - rest.Hip);
            V pole = rest.Knee - rest.Hip;
            pole = V.Normalize(pole - restAxis * V.Dot(pole, restAxis));
            pole.X *= 1 - .52f * fold * fold;
            pole.Y *= 1 - .30f * fold;
            pole = V.Normalize(pole - axis * V.Dot(pole, axis));
            V knee = hip + axis * proj + pole * Sqrt(a * a - proj * proj);
            if (!float.IsFinite(knee.Z) || Abs(V.Distance(knee, hip) - a) > .002f || Abs(V.Distance(knee, tip) - b) > .002f || knee.Z < 17)
                throw new Exception($"Reach {i} {phase} {fold} {bite}: {a} {b} d{d} z{knee.Z}");
            legs[i] = new Leg(i, hip, knee, tip, target.Contact);
        }
        return legs;
    }

    public void Inspect()
    {
        float minKnee = 999;
        float maxKnee = 0;
        float maxReach = 0;
        for (int frame = 0; frame < 128; frame++)
            for (int row = 0; row <= 32; row++)
            {
                foreach (var leg in Solve(frame / 128f, Min(row, 16) / 16f * (row <= 16 ? 1 : 0), Max(row - 16, 0) / 16f))
                {
                    minKnee = Min(minKnee, leg.Knee.Z);
                    maxKnee = Max(maxKnee, leg.Knee.Z);
                    maxReach = Max(maxReach, Abs(leg.Tip.Y));
                }
            }
        Console.WriteLine($"Knees {minKnee} to {maxKnee}; reach {maxReach}");
    }
}
