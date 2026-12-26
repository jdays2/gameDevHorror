using System.Numerics;
using System.Globalization;
using System.Text;
using static System.MathF;
CultureInfo.CurrentCulture = CultureInfo.InvariantCulture;
string dir = "Docs/Validation/Task011/";
if (args.Contains("painted"))
{
    var rig = new PaintedRig();
    rig.Inspect();
    Socket.Bake(rig.Skin);
    LargeEye.Bake();
    var material = new Dermis(rig);
    Parallel.For(0, 74, i =>
    {
        var sample = material.Render(i < 32 ? i / 32f : 0, i >= 32 && i < 49 ? (i - 32) / 16f : 0, i >= 49 ? (i - 49) / 24f : 0);
        File.WriteAllBytes($"Library/Task011/leather{i}.raw", sample);
    });
    if (args.Contains("bank")) ExportBank(material);
    return;
}
var poses = new Pose[] { new(0, 0, 0, false), new(.22f, 0, 0, false), new(.22f, .5f, 0, false), new(0, 1, 0, true), new(.4f, 0, 1, true) };
for (int i = 0; i < 32; i++)
{
    for (int j = 0; j <= 16; j++)
    {
        foreach (bool cold in new[] { false, true })
        {
            _ = new Pose(i / 32f, j / 16f, 0, cold);
            _ = new Pose(i / 32f, 0, j / 16f, cold);
        }
    }
}
var s = new StringBuilder("<svg xmlns='http://www.w3.org/2000/svg' width='1250' height='880' viewBox='0 0 2500 1760'><rect width='100%' height='100%' fill='#161922'/>");
for (int row = 0; row < 4; row++)
    for (int col = 0; col < 5; col++)
    {
        var pose = poses[col];
        s.Append($"<g transform='translate({250 + col * 500} {235 + row * 420})' stroke-linecap='round'>");
        Vector2 Project(Vector3 p) => row switch
        {
            0 => new(p.Y, 70 - p.Z),
            1 => new(p.X, 70 - p.Z),
            2 => new(.7f * p.X + .7f * p.Y, .4f * (p.Y - p.X) - .82f * p.Z + 60),
            _ => new(p.X, p.Y)
        };
        void Line(Vector3 a, Vector3 b, string color, int width = 6)
        {
            var x = Project(a);
            var y = Project(b);
            s.Append($"<path stroke='{color}' stroke-width='{width}' d='M{x.X} {x.Y}L{y.X} {y.Y}'/><circle fill='#fff' cx='{y.X}' cy='{y.Y}' r='5'/>");
        }
        if (row < 2) s.Append("<path stroke='#8d8c99' stroke-width='2' d='M-228 72h456'/>");
        Line(new(0, -72, pose.Height), new(0, 53, pose.Height), "#cbbdd7", 11);
        foreach (var leg in pose.Legs)
        {
            var color = leg.Id % 2 == leg.Id / 2 % 2 ? "#26d4af" : "#f99186";
            Line(new(0, leg.Hip.Y, leg.Hip.Z), leg.Hip, "#938198");
            Line(leg.Hip, leg.Knee, color);
            Line(leg.Knee, leg.Tip, color);
            if (leg.Contact) Line(leg.Tip, leg.Tip - new Vector3(0, 0, 2), "#ffca5e", 16);
        }
        s.Append("</g>");
    }
File.WriteAllText(dir + "bones.svg", s.Append("</svg>").ToString());
float clearance = float.MaxValue;
string closest = "";
for (int i = 0; i < 32; i++)
    for (int j = 0; j <= 16; j++)
        foreach (bool cold in new[] { false, true })
            foreach (bool hit in new[] { false, true })
            {
                Pose sample = new(i / 32f, hit ? 0 : j / 16f, hit ? j / 16f : 0, cold);
                foreach (var a in sample.Legs)
                    foreach (var b in sample.Legs)
                    {
                        if (a.Id >= b.Id) continue;
                        for (int u = 0; u <= 20; u++)
                            for (int w = 0; w <= 20; w++)
                            {
                                Vector3 At(Leg limb, int point) => point <= 10 ? Vector3.Lerp(limb.Hip, limb.Knee, point * .1f) : Vector3.Lerp(limb.Knee, limb.Tip, (point - 10) * .1f);
                                float gap = Vector3.Distance(At(a, u), At(b, w));
                                if (gap >= clearance) continue;
                                clearance = gap;
                                closest = $"{a.Id}:{u} vs {b.Id}:{w} at {i},{j} {cold} {hit}";
                            }
                    }
            }
Console.WriteLine($"{clearance} minimum between legs. {closest}");
Anatomy.Inspect(poses, dir, false);
if (args.Contains("groups")) Anatomy.Inspect(poses, dir, true);
var skin = new Surface();
for (int i = 0; i < poses.Length; i++)
{
    File.WriteAllBytes($"Library/Task011/skin{i}.raw", skin.Render(poses[i], args.Contains("detail")));
}
if (args.Contains("clip"))
{
    string cache = "Library/Task011/";
    var sequence = new List<Pose>();
    for (int i = 0; i < 32; i++) sequence.Add(new Pose(i / 32f, 0, 0, false));
    for (int i = 0; i <= 16; i++) sequence.Add(new Pose(0, i / 16f, 0, false));
    for (int i = 0; i <= 24; i++) sequence.Add(new Pose(0, 0, i / 24f, false));
    var reference = sequence[0];
    for (int i = 0; i < 12; i++)
        File.WriteAllBytes(cache + $"piece{i}.raw", skin.Render(reference, true, 1 + i % 2, i / 2));
    using var csv = File.CreateText(cache + "rig.csv");
    foreach (var pose in sequence)
    {
        var points = new List<float>();
        foreach (var leg in pose.Legs)
            foreach (var point in new[] { leg.Hip, leg.Knee, leg.Tip })
            {
                points.Add(point.X);
                points.Add(-point.Y);
            }
        csv.WriteLine(string.Join(",", points));
    }
    Parallel.For(0, sequence.Count, new ParallelOptions { MaxDegreeOfParallelism = 5 }, i =>
    {
        var renderer = new Surface();
        File.WriteAllBytes(cache + $"pose{i}.raw", renderer.Render(sequence[i]));
        File.WriteAllBytes(cache + $"shell{i}.raw", renderer.Render(sequence[i], true, 0));
    });
}
if (args.Contains("bank"))
{
    Directory.CreateDirectory("Library/Task011/live");
    Parallel.For(0, 32, new ParallelOptions { MaxDegreeOfParallelism = 6 }, i =>
    {
        var surface = new Surface();
        for (int j = 0; j < 25; j++)
        {
            if (j == 8 && i != 0) continue;
            float fold = j <= 8 ? j / 8f : 0;
            float bite = j <= 8 ? 0 : (j - 8) / 16f;
            var pixels = surface.Render(new Pose(i / 32f, fold, bite, false));
            byte[] output = new byte[256 * 256 * 4];
            for (int y = 0; y < 256; y++)
                for (int x = 0; x < 256; x++)
                {
                    int a = (y * 1024 + x * 2) * 4;
                    int b = ((255 - y) * 256 + x) * 4;
                    int alpha = pixels[a + 3] + pixels[a + 7] + pixels[a + 2051] + pixels[a + 2055];
                    if (alpha == 0) continue;
                    for (int c = 0; c < 3; c++)
                    {
                        int src = a + c;
                        int total = pixels[src] + pixels[src + 4] + pixels[src + 2048] + pixels[src + 2052];
                        output[b + c] = (byte)(total * 255 / alpha);
                    }
                    output[b + 3] = (byte)((alpha + 2) / 4);
                }
            File.WriteAllBytes($"Library/Task011/live/{32 * j + i}.rgba", output);
        }
    });
}



static void ExportBank(Dermis material)
{
    const string path = "Library/Task011/liveC/";
    Directory.CreateDirectory(path);
    Parallel.For(0, 32, new ParallelOptions { MaxDegreeOfParallelism = 6 }, phase =>
    {
        for (int j = 0; j < 41; j++)
        {
            if (j == 24 && phase != 0) continue;
            var data = material.Render(phase / 32f, j <= 24 ? j / 24f : 0, j <= 24 ? 0 : (j - 24) / 16f);
            using var file = File.Create(path + (j * 32 + phase) + ".rgba");
            for (int y = 511; y >= 0; y--) file.Write(data, y * 2048, 2048);
        }
    });
}
