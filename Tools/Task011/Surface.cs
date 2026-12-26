using System.Numerics;
using static System.MathF;
using V = System.Numerics.Vector3;

// Orthographic surface baker. Overlapping sweeps are resolved by distance to the camera.
// The pass exports straight alpha, never the inspection colours or background.
class Surface
{
    const int N = 512;
    readonly float[] depth = new float[N * N];
    readonly V[] pigment = new V[N * N];
    readonly float[] grain = new float[N * N];
    readonly float[] weave = new float[N * N];
    V origin, axis = V.UnitY;
    readonly V flesh = new(196, 142, 155);
    readonly V rose = new(142, 76, 95);
    readonly V pearl = new(225, 167, 175);
    readonly V ivory = new(236, 218, 197);
    readonly V red = new(147, 32, 38);
    readonly V dark = new(71, 28, 42);

    void Orb(V p, float r, V color, float flatten = 1)
    {
        p.X += N / 2;
        p.Y += N / 2;
        int x0 = (int)Max(0, Ceiling(p.X - r));
        int x1 = (int)Min(N - 1, p.X + r);
        int y1 = (int)Min(N - 1, p.Y + r);
        for (int y = (int)Max(0, Ceiling(p.Y - r)); y <= y1; y++)
        {
            float rem = r * r - (y - p.Y) * (y - p.Y);
            for (int i = y * N + x0; i <= y * N + x1; i++)
            {
                float dx = (i % N) - p.X;
                float z = rem - dx * dx;
                if (z <= 0) continue;
                z = p.Z + Sqrt(z) * flatten;
                if (z <= depth[i]) continue;
                depth[i] = z;
                pigment[i] = color;
                var sample = new V(i % N - N / 2, y - N / 2, z) - origin;
                float u = V.Dot(sample, axis);
                float v = V.Dot(sample, new V(axis.Y, -axis.X, 0));
                grain[i] = u;
                weave[i] = v;
            }
        }
    }

    void Cord(V a, V b, float start, float end, V color, float bulge = 0)
    {
        int count = (int)(V.Distance(a, b) * 1.35f) + 1;
        for (int i = 0; i <= count; i++)
        {
            float t = (float)i / count;
            Orb(V.Lerp(a, b, t), start + (end - start) * t + bulge * Sin(PI * t), color);
        }
    }

    void Limb(Leg leg, bool details, int part)
    {
        V a = leg.Hip;
        origin = a;
        axis = V.Normalize(leg.Knee - a);
        V b = leg.Knee;
        V c = leg.Tip;
        if (part != 2)
        {
            Cord(a, b, 17, 12, flesh, -4.8f);
            Orb(a, 22, V.Lerp(flesh, rose, .35f));
            Orb(V.Lerp(a, b, .08f), 21, V.Lerp(flesh, rose, .19f));
            Cord(V.Lerp(a, b, .15f), V.Lerp(a, b, .76f), 16, 10.5f, flesh, -3);
        }
        if (part == 1) return;
        origin = b;
        axis = V.Normalize(c - b);
        bool stain = details && leg.Id is 0 or 3 or 4;
        Cord(b, c, 15, 1.6f, ivory, 1.1f);
        if (stain)
        {
            Cord(b, V.Lerp(b, c, .24f), 14.8f, 12.9f, red);
            var lateral = V.Normalize(new V(c.Y - b.Y, b.X - c.X, 0));
            for (int q = -2; q <= 2; q++)
            {
                float length = .33f + .13f * Sin(leg.Id * 7 + q * 12.73f);
                V away = V.Normalize(V.Cross(lateral, c - b));
                V from = V.Lerp(b, c, .26f) + lateral * (q * 4) + away * 10;
                V to = V.Lerp(b, c, length) + lateral * (q * 3.5f) + away * (11.7f - q * q * .6f);
                Cord(from, to, 3.7f, .7f, red);
            }
        }
        Orb(b, 16.4f, rose);
        Orb(b + new V(0, 0, 4.8f), 13.7f, flesh);
        Orb(b + new V(-1, -1, 9.6f), 9, V.Lerp(flesh, pearl, .31f));
    }

    void Trunk(Pose p, bool details)
    {
        origin = V.Zero;
        axis = V.UnitY;
        float z = p.Height + 11;
        V top = new(0, -58, z);
        V left = new(-53, 36, z);
        V right = new(53, 36, z);
        Orb(new(0, 5, z - 8), 55, rose, .67f);
        // A short continuous web bridges the shoulder and middle socket below the skin.
        for (int side = -1; side <= 1; side += 2)
        {
            Cord(new V(side * 41, -43, p.Height - 3), new V(side * 52, 0, p.Height - 3), 18.5f, 17, rose, -3);
        }
        Cord(left, right, 20, 20, flesh, 1.4f);
        for (int k = -1; k <= 1; k += 2)
        {
            V flank = k < 0 ? left : right;
            Cord(top, flank, 19, 21, flesh, -3);
            Cord(top + new V(0, 0, 13), flank + new V(0, 0, 14), 13, 13, pearl, -4);
            Cord(new V(0, 0, z), flank, 31, 17, flesh);
            Orb(flank + new V(0, 0, 10), 15, flesh);
            Cord(new V(k * 8, -29, z + 14), new V(k * 37, 23, z + 16), 12, 11, flesh, -2);
        }
        Cord(left + new V(0, 0, 14), right + new V(0, 0, 14), 12, 12, pearl, -3);
        Orb(new(0, 0, z + 14), 36, rose, .58f);
        for (int j = 0; j < 120; j++)
        {
            float angle = Tau * j / 120;
            V center = new(31 * Cos(angle), 30 * Sin(angle), z + 28);
            Orb(center, 7 + 1.1f * Cos(3 * angle) + .7f * Cos(9 * angle), flesh);
        }
        // The live eye is drawn by the original iris, pupil and lid renderers.
        Orb(new(0, 0, z + 30), 27, dark, .68f);
        if (!details) return;
        float bite = p.Bite;
        V jaw = new(0, -68 - 37 * bite, z + 16 + 18 * bite);
        Cord(top, jaw, 19, 14 + bite * 13, flesh, -3);
        for (int n = 0; n < 100; n++)
        {
            float angle = n * Tau / 100;
            V radial = new(Cos(angle), Sin(angle), 0);
            Orb(jaw + radial * (9 + 25 * bite) + new V(0, 0, 27 * bite), 8 + 2 * Cos(4 * angle), rose);
        }
        if (bite < .01f) return;
        Orb(jaw + new V(0, 0, 29), 31 * bite, dark, .20f);
        for (int n = 0; n < 14; n++)
        {
            float angle = n * Tau / 14;
            V radial = new(Cos(angle), Sin(angle), 0);
            V root = jaw + new V(0, 0, 36) + radial * (26 * bite);
            Cord(root, root - radial * ((10 + 4 * Cos(4 * angle)) * bite) + new V(0, 0, 6), 4 * bite, .5f, ivory);
        }
    }

    public byte[] Render(Pose p, bool details = true, int part = -1, int limb = 0)
    {
        Array.Clear(depth);
        if (part < 0) foreach (var leg in p.Legs) Limb(leg, details, 0);
        if (part > 0) Limb(p.Legs[limb], details, part);
        if (part <= 0) Trunk(p, details);
        var bytes = new byte[N * N * 4];
        V light = V.Normalize(new(-.45f, -.55f, .9f));
        V half = V.Normalize(light + V.UnitZ);
        for (int y = 6; y < N - 6; y++)
            for (int x = 6; x < N - 6; x++)
            {
                int i = y * N + x;
                float z = depth[i];
                if (z == 0) continue;
                float gx = depth[i - 2] - depth[i + 2];
                float gy = depth[i - N * 2] - depth[i + N * 2];
                V normal = V.Normalize(new V(gx, gy, 4));
                float gloss = Max(0, V.Dot(half, normal));
                float spec = Pow(gloss, 18) * 25 + Pow(gloss, 76) * 42;
                float fill = .56f + .45f * V.Dot(light, normal) + .04f * normal.Z;
                float shadow = 0;
                foreach (int offset in Neighbours)
                {
                    shadow += Math.Clamp((depth[i + offset] - z - 1) * .093f, 0, 1);
                }
                float edge = Min(Min(depth[i - 2], depth[i + 2]), Min(depth[i - N * 2], depth[i + N * 2]));
                float occlusion = 1 - .067f * shadow;
                V color = (pigment[i] * fill + new V(spec)) * occlusion + new V(16, 5, 9);
                if (edge == 0 || edge < z - 14) color = V.Lerp(color, new V(33, 12, 28), .80f);
                if (pigment[i].Z > 60)
                {
                    float u = grain[i];
                    float v = weave[i];
                    float f = Sin(.22f * u + .18f * v + 2 * Sin(.15f * v)) + Sin(.38f * v + 2 * Cos(.22f * u));
                    float cell = Sin(.084f * u + Cos(.145f * u) + .44f * f) + Cos(.12f * v + .4f * f);
                    float vein = Pow(Max(0, cell / 2), 8);
                    float value = 1 + .04f * f + .053f * cell;
                    color = color * value - new V(18, 36, 35) * vein;
                }
                int index = 4 * i;
                bytes[index] = (byte)Math.Clamp(color.X, 0, 255);
                bytes[index + 1] = (byte)Math.Clamp(color.Y, 0, 255);
                bytes[index + 2] = (byte)Math.Clamp(color.Z, 0, 255);
                bytes[index + 3] = 255;
            }
        return bytes;
    }
    static readonly int[] Neighbours = [-6, 6, -6 * N, 6 * N, 4 * N + 4, 4 * N - 4, -4 * N + 4, -4 * N - 4];
}
