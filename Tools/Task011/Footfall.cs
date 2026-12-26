using V = System.Numerics.Vector2;

internal static class Footfall
{
    // Local sheet pixels, forward is negative Y. Leg order front to back, L/R.
    public static (V elbow, V toe, float height) Pose(int leg, V root, float cycle)
    {
        int side = leg % 2 == 0 ? -1 : 1;
        int pair = leg / 2;
        float phase = cycle + (pair == 1 ? .5f : 0f) + (side > 0 ? .5f : 0f) + (pair - 1) * .033f;
        float angle = MathF.Tau * phase;
        float lift = MathF.Max(0f, -MathF.Cos(angle));
        lift *= lift;
        const float distance = .91f * 224;
        float offset = distance * (MathF.Sin(angle) - MathF.Sin(3 * angle) / 27f) / (MathF.Tau * (1 - 1f / 9f));
        float height = 24 * lift;
        V toe = pair switch
        {
            0 => new V(side * (59 + 9 * lift), -171 + offset),
            1 => new V(side * (184 - 12 * lift), 61 + offset),
            _ => new V(side * (59 + 9 * lift), 171 + offset)
        };

        // Intersect the two projected bone circles at a fixed knee elevation.
        float knee = 41 + height * .65f;
        float shoulder = 31 + 2.5f * MathF.Cos(2 * angle);
        float upper = pair == 1 ? 87 : 103;
        float lower = pair == 1 ? 97 : 95;
        float upperSq = upper * upper - (knee - shoulder) * (knee - shoulder);
        float lowerSq = lower * lower - (knee - height) * (knee - height);
        V d = toe - root;
        float along = (upperSq - lowerSq + d.LengthSquared()) / (2 * d.Length());
        float cross = MathF.Sqrt(upperSq - along * along);
        if (!float.IsFinite(cross)) throw new InvalidOperationException("Unreachable toe");
        V axis = V.Normalize(d);
        V normal = new V(-axis.Y, axis.X);
        float bend = pair == 0 ? side : -side;
        return (root + axis * along + normal * (cross * bend), toe, height);
    }
}
