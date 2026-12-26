using static System.MathF;

// One socket. The game shader tracks the player and adds the clouding effect.
// Extend the radial fibres under the independently moving black pupil.
static class Socket
{
    static float Clamp01(float value) => Math.Clamp(value, 0f, 1f);
    public static void Bake(byte[] source)
    {
        float[] opening = { 1, .64f, .30f, 0 };
        for (int frame = 0; frame < 4; frame++)
        {
            var data = new byte[512 * 512 * 4];
            for (int y = -28; y <= 28; y++)
                for (int x = -28; x <= 28; x++)
                {
                    float r = Sqrt(x * x + y * y);
                    if (r >= 28) continue;
                    float rim = Sqrt(Max(0, 26 * 26 - x * x));
                    float line = opening[frame] * rim;
                    float gap = Abs(y) - line;
                    int i = 4 * ((y + 256) * 512 + x + 256);
                    float light = 1;
                    float u = x;
                    float v = y;
                    if (frame > 0 && gap >= 0 && Abs(y) < rim)
                    {
                        float t = gap / Max(.01f, rim - line);
                        u = x * .94f;
                        v = (y < 0 ? -1 : 1) * (rim + 4 + 14 * t);
                        light = (.84f + .20f * Sin(PI * t)) * Min(1, .24f + gap * .54f);
                    }
                    else if (r < 12)
                    {
                        float angle = Atan2(y, x);
                        u = (12 + .16f * (r - 12)) * Cos(angle);
                        v = (12 + .16f * (r - 12)) * Sin(angle);
                        light = .76f + .24f * r / 12;
                    }
                    if (frame > 0 && gap < 0)
                    {
                        // Preserve the pupil behind partially lowered lids after the separate layer hides.
                        float pupil = Sqrt(x * x + (y + 6) * (y + 6));
                        light *= .41f + .59f * Clamp01((pupil - 12) / 2);
                        light *= .4f + .6f * Clamp01(-gap / 5);
                    }
                    int sx = (int)Round(629 + u * 1.966f);
                    int sy = (int)Round(624 + v * 1.966f);
                    for (int channel = 0; channel < 3; channel++)
                        data[i + channel] = (byte)Min(255, source[4 * (sy * 1254 + sx) + channel] * light);
                    data[i + 3] = (byte)(255 * Min(1, 28 - r));
                }
            File.WriteAllBytes(PaintedRig.Cache + "iris" + frame + ".raw", data);
        }
    }
}
