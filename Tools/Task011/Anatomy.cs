using System.Text;
using System.Numerics;
using static System.MathF;

static class Anatomy
{
    // Along each proximal segment, one medial flexor and one lateral extensor.
    // Distal sheath stops before the keratin tip. Thicknesses in 1/224 world units.
    record struct Group(int Id, float Start, float End, float Width, float Side);
    static readonly Group[] Groups = [new(1, .02f, .88f, 7, -6), new(2, .08f, .97f, 8, 6), new(3, 0, .34f, 13, 0)];

    public static void Inspect(Pose[] poses, string dir, bool fibres)
    {
        var s = new StringBuilder("<svg xmlns='http://www.w3.org/2000/svg' width='1350' height='350' viewBox='0 0 2250 540'><defs><marker id='a' markerWidth='4' markerHeight='4' refX='3.5' refY='2' orient='auto'><path d='M0 0L4 2L0 4Z' fill='white'/></marker></defs><rect width='100%' height='100%' fill='#12151e'/>");
        int col = 0;
        foreach (var pose in poses)
        {
            s.Append($"<g transform='translate({225 + 450 * col++} 270)' stroke-linecap='round'>");
            foreach (var leg in pose.Legs)
            {
                void Tube(Vector3 p, Vector3 q, float r, string tint, string attributes = "")
                {
                    s.Append($"<path stroke='{tint}' stroke-width='{2 * r}' d='M{p.X} {p.Y}L{q.X} {q.Y}' {attributes}/>");
                }
                Tube(leg.Knee, leg.Tip, 6, "#f9d2af");
                Tube(leg.Hip, leg.Knee, 15, "#83455e");
                Tube(leg.Hip, leg.Hip, 21, "#c67284");
                Tube(leg.Knee, leg.Knee, 17, "#d49193");
                if (!fibres) continue;
                foreach (var g in Groups)
                {
                    var p = g.Id == 3 ? leg.Knee : leg.Hip;
                    var q = g.Id == 3 ? leg.Tip : leg.Knee;
                    var dir2 = Vector3.Normalize(new Vector3(p.Y - q.Y, q.X - p.X, 0));
                    var a = Vector3.Lerp(p, q, g.Start) + dir2 * g.Side;
                    var b = Vector3.Lerp(p, q, g.End) + dir2 * g.Side;
                    Tube(a, b, g.Width, g.Id == 1 ? "#b84b55" : g.Id == 2 ? "#477abb" : "#398785");
                    Tube(a, b, 1, "#fff", "marker-end='url(#a)'");
                    var mid = (a + b) * .5f + dir2 * (g.Id == 1 ? -15 : 15);
                    s.Append($"<text x='{mid.X}' y='{mid.Y + 5}' font-size='16' fill='white'>{g.Id}</text>");
                }
            }
            s.Append("<path fill='#b68392' opacity='.9' d='M0 -87Q15 -87 68 27Q80 63 40 63L-40 63Q-80 63 -68 27Q-15 -87 0 -87'/><circle r='30' fill='#e6c6b4'/></g>");
        }
        File.WriteAllText(dir + (fibres ? "groups" : "volumes") + ".svg", s.Append("</svg>").ToString());
    }
}
