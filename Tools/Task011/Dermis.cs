using System.Numerics;
using static System.MathF;
using V = System.Numerics.Vector3;
using static PaintedRig;
using static System.Math;

sealed class Dermis
{
    const int Grid = 4;
    const int Side = (W - 1) / Grid + 1;
    const int Size = 512;
    readonly PaintedRig rig;
    readonly Maw jaw = new Maw();
    readonly List<(int A, int B, int C)> triangles = new();
    readonly Vertex[] vertices = new Vertex[Side * Side];
    readonly record struct Vertex(Vector3 Position, Vector2 UV, float[] Weights);
    readonly record struct Link(V Root, V Direction, V Side, V Up)
    {
        public static Link From(V a, V b)
        {
            V axis = V.Normalize(b - a);
            V side = V.Normalize(new V(axis.Y, -axis.X, 0));
            return new Link(a, axis, side, V.Cross(side, axis));
        }
        public V Move(V p, Link reference)
        {
            V d = p - reference.Root;
            return Root + V.Dot(d, reference.Direction) * Direction + V.Dot(d, reference.Side) * Side + V.Dot(d, reference.Up) * Up;
        }
    }
    static Link[] Links(Leg[] legs) => legs.SelectMany(k => new[] { Link.From(k.Hip, k.Knee), Link.From(k.Knee, k.Tip) }).ToArray();
    readonly Link[] rest;
    public Dermis(PaintedRig rig)
    {
        this.rig = rig;
        rest = Links(rig.Rest);
        // Regular tessellation beyond the transparent edge ensures UV coverage at subpixel angles.
        var active = new bool[vertices.Length];
        for (int y = 0; y < Side; y++)
            for (int x = 0; x < Side; x++)
            {
                int i = x + y * Side;
                if (rig.Skin[(x * Grid + y * Grid * W) * 4 + 3] < 96) continue;
                for (int a = -2; a <= 2; a++)
                    for (int b = -2; b <= 2; b++) active[i + a + Side * b] = true;
            }
        for (int i = 0; i < vertices.Length; i++)
        {
            if (!active[i]) continue;
            vertices[i] = Bind(new Vector2(i % Side * Grid, i / Side * Grid));
            if (active[i - 1] && active[i - Side] && active[i - 1 - Side])
            {
                triangles.Add((i - Side - 1, i - Side, i));
                triangles.Add((i - Side - 1, i, i - 1));
            }
        }
    }

    static float Smooth(float value)
    {
        float t = Clamp(value, 0, 1);
        return t * t * (3 - 2 * t);
    }
    static Vector2 XY(V a) => new Vector2(a.X, a.Y);
    Vertex Bind(Vector2 uv)
    {
        Vector2 point = (uv - Eye) / Density;
        var weights = new float[13];

        var heights = new float[6];
        float total = 0;
        foreach (var limb in rig.Rest)
        {
            int k = limb.Id;
            var a = XY(limb.Hip);
            var b = XY(limb.Knee);
            var c = XY(limb.Tip);
            float Along(Vector2 p, Vector2 q) => Clamp(Vector2.Dot(point - p, q - p) / Vector2.DistanceSquared(p, q), 0, 1);
            float s = Along(a, b);
            float t = Along(b, c);
            float upper = Vector2.DistanceSquared(point, Vector2.Lerp(a, b, s));
            float lower = Vector2.DistanceSquared(point, Vector2.Lerp(b, c, t));
            float u = upper < lower ? s : 1 + t;
            float d2 = MathF.Min(upper, lower);
            float share = Exp(-d2 / 160f);

            total += share;
            float root = Smooth((u + .15f) / .40f) * Smooth((point.Length() - 47) / 22) * MathF.Max(Smooth((35 - Sqrt(d2)) / 14), Smooth((point.Length() - 87) / 16));
            float knee = Smooth((u - .78f) / .44f);
            weights[2 * k + 1] = share * root * (1 - knee);
            weights[2 * k + 2] = share * root * knee;
            float center = u < 1 ? V.Lerp(limb.Hip, limb.Knee, s).Z : V.Lerp(limb.Knee, limb.Tip, t).Z;
            float radius = u < 1 ? 15 - 3 * Sin(s * MathF.PI) : 15 * (1 - t);
            float shell = Sqrt(MathF.Max(0, radius * radius - d2));
            heights[k] = center + shell * .78f;
        }
        float z = 0;
        float remaining = 1;
        for (int k = 0; k < 6; k++)
        {
            for (int j = 2 * k + 1; j <= 2 * k + 2; j++)
            {
                weights[j] /= MathF.Max(total, 1e-15f);
                z += heights[k] * weights[j];
                remaining -= weights[j];
            }
        }
        weights[0] = remaining;
        z += remaining * (56 + 22 * Smooth(1 - point.Length() / 86));
        return new Vertex(new V(point, z), uv, weights);
    }

    public byte[] Render(float phase, float fold, float attack)
    {
        var pose = rig.Solve(phase, fold, attack);
        var links = Links(pose);
        var projected = new V[vertices.Length];
        for (int i = 0; i < vertices.Length; i++)
        {
            Vertex v = vertices[i];
            var w = v.Weights;
            if (w == null) continue;
            V p = (v.Position + new V(0, 0, pose[0].Hip.Z - 56)) * w[0];
            for (int k = 0; k < 12; k++)
            {
                if (w[k + 1] > 1e-6f) p += w[k + 1] * links[k].Move(v.Position, rest[k]);
            }
            projected[i] = p + new V(256, 256, 0);
        }
        var depth = new float[Size * Size];
        var rgba = new byte[Size * Size * 4];
        foreach (var triangle in triangles)
        {
            var (ia, ib, ic) = triangle;
            V a = projected[ia];
            V b = projected[ib];
            V c = projected[ic];
            Vector2 d1 = XY(b - a);
            Vector2 d2 = XY(c - a);
            float area = d1.X * d2.Y - d1.Y * d2.X;
            if (MathF.Abs(area) < .0001f) continue;
            V low = V.Min(a, V.Min(b, c));
            V high = V.Max(a, V.Max(b, c));
            var texA = vertices[ia].UV;
            var texB = vertices[ib].UV - texA;
            var texC = vertices[ic].UV - texA;
            for (int y = (int)MathF.Ceiling(low.Y); y <= high.Y; y++)
                for (int x = (int)MathF.Ceiling(low.X); x <= high.X; x++)
                {
                    float s = ((x - a.X) * d2.Y - (y - a.Y) * d2.X) / area;
                    float t = ((y - a.Y) * d1.X - (x - a.X) * d1.Y) / area;
                    if (s < -.0001f || t < -.0001f || s + t > 1.0001f) continue;
                    int target = x + y * Size;
                    float z = a.Z + s * (b.Z - a.Z) + t * (c.Z - a.Z);
                    if (z <= depth[target]) continue;
                    Vector2 uv = texA + s * texB + t * texC;
                    int m = (int)uv.X;
                    int n = (int)uv.Y;
                    float u = uv.X - m;
                    float v = uv.Y - n;
                    int index = (m + n * W) * 4;
                    float Read(int channel)
                    {
                        var src = rig.Skin;
                        int k = index + channel;
                        return (1 - v) * ((1 - u) * src[k] + u * src[k + 4]) + v * ((1 - u) * src[k + W * 4] + u * src[k + W * 4 + 4]);
                    }
                    float alpha = Read(3);
                    if (alpha < 36) continue;
                    depth[target] = z;
                    int dst = target * 4;
                    rgba[dst] = (byte)(Read(0) + .5f);
                    rgba[dst + 1] = (byte)(Read(1) + .5f);
                    rgba[dst + 2] = (byte)(Read(2) + .5f);
                    rgba[dst + 3] = (byte)Clamp((alpha - 36) * 1.32f, 0, 255);
                }
        }
        jaw.Draw(rgba, depth, attack, pose[0].Hip.Z);
        return rgba;
    }
}
