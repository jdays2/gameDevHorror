using V = System.Numerics.Vector2;
using C = System.Numerics.Vector4;
using System.Text.Json;

const string path = "Library/Task011/Tempo/";
var rgba = File.ReadAllBytes(path + "walk.rgba");
var rects = JsonDocument.Parse(File.ReadAllText("Concepts/Used/Stalker/PaleFlesh/PaletteFrameLayout.json")).RootElement.GetProperty("walk").EnumerateArray().Select(j => new Box(j.GetProperty("x").GetInt32(), j.GetProperty("y").GetInt32(), j.GetProperty("width").GetInt32(), j.GetProperty("height").GetInt32())).ToArray();
var keys = File.ReadAllLines(path + "points.csv").Select(row => row.Split(',').Select(int.Parse).Chunk(2).Select(n => new V(n[0], n[1])).ToArray()).ToArray();
int[] order = [0, 2, 6, 1, 4, 5, 3, 7];
V[] origins = [new(-41, -44), new(41, -44), new(-52, -5), new(52, -5), new(-46, 53), new(46, 53)];
bool grounded = !args.Contains("--original");
var trajectory = Enumerable.Range(0, 64).Select(n => origins.Select((root, j) =>
{
    var (joint, toe, lift) = Footfall.Pose(j, root, n / 64f);
    return new[] { root.X, root.Y, joint.X, joint.Y, toe.X, toe.Y, lift };
}));
File.WriteAllText(path + "steps.json", JsonSerializer.Serialize(trajectory));
if (args.Contains("--pose")) return;

V Read(int i, int j)
{
    var frame = keys[order[(i + 8) % 8]];
    return frame[j + 1] - frame[0];
}
V Sample(int i, int j, float t)
{
    V a = Read(i - 1, j), b = Read(i, j), c = Read(i + 1, j), d = Read(i + 2, j);
    return b + .5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
C Pixel(int k)
{
    float alpha = rgba[k + 3] / 255f;
    return new C(rgba[k] * alpha, rgba[k + 1] * alpha, rgba[k + 2] * alpha, alpha);
}
C ColorAt(int index, V p)
{
    int key = order[index % 8];
    var rect = rects[key];
    p += keys[key][0];
    int x = (int)p.X, y = (int)p.Y;
    if (x < rect.x || x + 1 >= rect.x + rect.w || y < rect.y || y + 1 >= rect.y + rect.h)
    {
        return default;
    }
    int offset = (y * 1536 + x) * 4;
    var top = C.Lerp(Pixel(offset), Pixel(offset + 4), p.X - x);
    offset += 1536 * 4;
    return C.Lerp(top, C.Lerp(Pixel(offset), Pixel(offset + 4), p.X - x), p.Y - y);
}
// The support pass keeps the entire Walk01 painting (order[3]) stable across the cycle.
// --original reproduces the eight-key interpolation used for comparison.
const int Side = 432;
const int N = 8;
Parallel.For(0, 8 * N, new ParallelOptions { MaxDegreeOfParallelism = 6 }, n =>
{
    int i = grounded ? 3 : n / N;
    float t = grounded ? 0 : n % N / (float)N;
    var field = new List<SpanGuide>();
    for (int j = 0; j < 6; j++)
    {
        V root = origins[j], joint = Sample(i, j, t), tip = Sample(i, j + 6, t);
        if (grounded)
        {
            (joint, tip, _) = Footfall.Pose(j, root, n / 64f);
        }
        V a = Read(i, j), b = Read(i + 1, j);
        field.Add(new SpanGuide(root, joint, root, a, root, b));
        field.Add(new SpanGuide(joint, tip, a, Read(i, j + 6), b, Read(i + 1, j + 6)));
    }
    var spans = field.ToArray();
    var result = new byte[Side * Side * 4];
    // Continuous correspondence in both adjacent poses. No limb cutouts.
    var left = new V[Side * Side];
    var right = new V[Side * Side];
    for (int y = 0; y < Side; y++)
    {
        for (int x = 0; x < Side; x++)
        {
            V p = new(x - Side / 2, y - Side / 2);
            float radial = MathF.Max(0, p.Length() - 52);
            float weight = Kernel(radial * radial + 96);
            V u = V.Zero, v = V.Zero;
            foreach (ref readonly var guide in spans.AsSpan())
            {
                V q = p - guide.start;
                float f = V.Dot(q, guide.edge) * guide.recip;
                float d = V.DistanceSquared(q, guide.edge * Math.Clamp(f, 0, 1));
                float w = Kernel(d + 100) * (1 + 16 * Limit(d) * Math.Clamp((p.Length() - 104) * .03f, 0f, 1f));
                float height = V.Dot(q, guide.normal);
                u += (guide.da + guide.ea * f + guide.na * height) * w;
                v += (guide.db + guide.eb * f + guide.nb * height) * w;
                weight += w;
            }
            left[y * Side + x] = p + u / weight;
            right[y * Side + x] = p + v / weight;
        }
    }
    // Match the remaining contour offset at progressively finer scales.
    float Feature(C c) => c.X * .48f + c.Y * .34f - c.W * 240f;
    var correction = new V[Side * Side];
    var a1 = new float[Side * Side];
    var b1 = new float[Side * Side];
    if (!grounded && n % N != 0)
    {
        foreach (int scale in new[] { 4, 3, 2, 1, 1 })
        {
            for (int j = 0; j < left.Length; j++)
            {
                a1[j] = Feature(ColorAt(i, left[j] + correction[j] * t));
                b1[j] = Feature(ColorAt(i + 1, right[j] - correction[j] * (1 - t)));
            }
            int grid = scale + 2;
            var nodes = new V[Side * Side];
            for (int y = grid * 2; y < Side - grid * 2; y += grid)
            {
                for (int x = grid * 2; x < Side - grid * 2; x += grid)
                {
                    int center = y * Side + x;
                    int step = scale;
                    float best = float.MaxValue;
                    for (int dy = -1; dy <= 1; dy++)
                    {
                        for (int dx = -1; dx <= 1; dx++)
                        {
                            float score = 2600 * (dx * dx + dy * dy);
                            int shift = (int)MathF.Round(t * scale * dx) + Side * (int)MathF.Round(t * scale * dy);
                            int other = shift - (dx + dy * Side) * scale;
                            for (int b = -2; b <= 2; b++)
                            {
                                for (int a = -2; a <= 2; a++)
                                {
                                    int k = center + step * (a + b * Side);
                                    float value = a1[k + shift] - b1[k + other];
                                    score += value * value;
                                }
                            }

                            if (score < best)
                            {
                                best = score;
                                nodes[center] = new V(dx, dy) * scale;
                            }
                        }
                    }
                }
            }

            for (int y = grid; y < Side - grid; y++)
            {
                for (int x = grid; x < Side - grid; x++)
                {
                    int index = y * Side + x;
                    int cell = index - y % grid * Side - x % grid;
                    float fx = (x % grid) / (float)grid;
                    float fy = (y % grid) / (float)grid;
                    V delta = V.Lerp(V.Lerp(nodes[cell], nodes[cell + grid], fx), V.Lerp(nodes[cell + Side * grid], nodes[cell + Side * grid + grid], fx), fy);
                    correction[index] += delta * .85f;
                }
            }

            var temp = new V[correction.Length];
            for (int s = 0; s < 3; s++)
            {
                for (int j = Side; j < correction.Length - Side; j++)
                {
                    temp[j] = (correction[j - 1] + correction[j + 1] + correction[j - Side] + correction[j + Side] + correction[j] * 2) / 6;
                }

                (temp, correction) = (correction, temp);
            }
        }
    }

    for (int y = 0; y < Side; y++)
    {
        for (int x = 0; x < Side; x++)
        {
            int pos = y * Side + x;
            C first = ColorAt(i, left[pos] + correction[pos] * t);
            C second = ColorAt(i + 1, right[pos] - correction[pos] * (1 - t));
            C sample = C.Lerp(first, second, t);
            if (sample.W < .004f)
            {
                continue;
            }
            int k = ((Side - 1 - y) * Side + x) * 4;
            result[k] = (byte)Math.Clamp(MathF.Round(sample.X / sample.W), 0, 255);
            result[k + 1] = (byte)Math.Clamp(MathF.Round(sample.Y / sample.W), 0, 255);
            result[k + 2] = (byte)Math.Clamp(MathF.Round(sample.Z / sample.W), 0, 255);
            result[k + 3] = (byte)MathF.Round(sample.W * 255);
        }
    }

    File.WriteAllBytes(path + n + ".raw", result);
});
float Limit(float squared)
{
    if (!grounded) return 0;
    float t = Math.Clamp((squared - 225f) / 400f, 0f, 1f);
    return 1 - t * t * (3 - 2 * t);
}
static float Kernel(float x) => 1 / (x * x * x);
record struct Box(int x, int y, int w, int h);
readonly struct SpanGuide
{
    public readonly V start, edge, normal, da, db, ea, eb, na, nb;
    public readonly float recip;
    public SpanGuide(V p, V q, V a, V b, V c, V d)
    {
        start = p;
        edge = q - p;
        normal = Perp(edge);
        recip = 1 / edge.LengthSquared();
        da = a - p;
        db = c - p;
        ea = b - a - edge;
        eb = d - c - edge;
        na = Perp(b - a) - normal;
        nb = Perp(d - c) - normal;
    }
    static V Perp(V v) => V.Normalize(new V(-v.Y, v.X));
}
