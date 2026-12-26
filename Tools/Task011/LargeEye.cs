using static System.MathF;
using static System.Math;

// Bind the original large eye in local sprite units. The iris and lids keep
// the authored dimensions. Only the outer folds join the skin of the thorax.
static class LargeEye
{
    static float Smooth(float a, float b, float x)
    {
        float t = Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }
    public static void Bake()
    {
        var atlas = File.ReadAllBytes(PaintedRig.Cache + "large.raw");
        for (int frame = 0; frame < 4; frame++)
        {
            var result = new byte[512 * 512 * 4];
            for (int y = -240; y < 240; y++)
                for (int x = -240; x < 240; x++)
                {
                    float r = Sqrt(x * x + y * y);
                    float a = Atan2(y, x);
                    float edge = 208 - 10 * Sin(3 * a) + 4 * Cos(5 * a);
                    if (r > edge) continue;
                    int sx = 312 + frame % 2 * 627 + x;
                    int sy = 333 + frame / 2 * 626 + y;
                    int src = (sy * 1254 + sx) * 4;
                    int dst = ((256 + y) * 512 + x + 256) * 4;
                    float rim = Smooth(145, 172, r);
                    float falloff = 1 - Smooth(162, edge, r);
                    float light = 1 - .15f * rim;
                    if (frame == 1)
                    {
                        // The live pupil hides as the first lid lowers. Keep its visible crescent
                        // inside the slit, where the burn shader still colours the cornea.
                        float top = -38 + .00095f * x * x;
                        float bottom = 56 - .0014f * x * x;
                        float gap = MathF.Min(y - top, bottom - y);
                        if (gap > 0)
                        {
                            float d = Sqrt(x * x + (y + 22) * (y + 22));
                            float pupil = 1 - Smooth(59, 64, d);
                            light *= (1 - .95f * pupil) * (.55f + .45f * Smooth(0, 19, gap));
                        }
                    }
                    for (int c = 0; c < 3; c++)
                    {
                        float channel = atlas[src + c];
                        float contrasted = (channel - 147) * 1.14f + 147;
                        float value = contrasted * light;
                        result[dst + c] = (byte)Clamp(value, 0, 255);
                    }
                    result[dst + 3] = (byte)(atlas[src + 3] * falloff);
                }
            File.WriteAllBytes(PaintedRig.Cache + "large" + frame + ".raw", result);
        }
        // A small corneal catchlight follows the pupil. Unity's injury shader can veil it.
        var disc = new byte[512 * 512 * 4];
        for (int y = -256; y < 256; y++)
            for (int x = -256; x < 256; x++)
            {
                float r = Sqrt(x * x + y * y);
                float spot = Sqrt((x + 106) * (x + 106) + (y + 135) * (y + 135));
                float spark = Sqrt((x + 51) * (x + 51) + (y + 170) * (y + 170));
                float glint = (1 - Smooth(27, 38, spot)) * 232 + (1 - Smooth(10, 18, spark)) * 170;
                float edge = Smooth(204, 252, r);
                int i = 4 * ((y + 256) * 512 + x + 256);
                disc[i] = (byte)(7 + glint + 15 * edge);
                disc[i + 1] = (byte)(4 + glint + 5 * edge);
                disc[i + 2] = (byte)(8 + glint + 10 * edge);
                disc[i + 3] = (byte)(255 * (1 - Smooth(245, 253, r)));
            }
        File.WriteAllBytes(PaintedRig.Cache + "globe.raw", disc);
    }
}
