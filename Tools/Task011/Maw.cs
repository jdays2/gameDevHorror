using static System.MathF;

// The extant four-tooth sprite is the reference texture for a shallow, hinged mouth.
// Project a rim around the throat. Its front lip rises and moves forward during the strike.
sealed class Maw
{
    readonly byte[] source = File.ReadAllBytes(PaintedRig.Cache + "attack.raw");
    public void Draw(byte[] dst, float[] depth, float amount, float chest)
    {
        if (amount < .001f) return;
        float cy = 256 - 66 - 24 * amount;
        float rx = 16 + 32 * amount;
        float ry = 6 + 40 * amount;
        for (int y = (int)(cy - ry); y <= cy + ry; y++)
            for (int x = 256 - (int)rx; x <= 256 + rx; x++)
            {
                float dx = (x - 256) / rx;
                float dy = (y - cy) / ry;
                float r = Sqrt(dx * dx + dy * dy);
                if (r >= 1) continue;
                float a = Atan2(dy, dx);
                float radius = 47.8f + 4.3f * Cos(4 * a) - 2.4f * Sin(a);
                float sx = 241 + radius * dx;
                float sy = 697 + radius * dy;
                float z = chest + 28 + 18 * amount + 12 * r - 9 * dy * amount;
                int i = x + y * 512;
                if (z < depth[i]) continue;
                int j = ((int)sx + 1536 * (int)sy) * 4;
                float u = sx - (int)sx;
                float v = sy - (int)sy;
                float fade = Min(1, amount * 5) * Min(1, (1 - r) * 26);
                float light = .96f - .10f * dy + .06f * Cos(4 * a) * r;
                int p = 4 * i;
                float alpha = fade + (1 - fade) * dst[p + 3] / 255f;
                for (int c = 0; c < 3; c++, j++)
                {
                    float sample = (1 - v) * ((1 - u) * source[j] + u * source[j + 4]) + v * ((1 - u) * source[j + 6144] + u * source[j + 6148]);
                    float color = Min(255, light * sample);
                    dst[p + c] = (byte)((color * fade + dst[p + c] * (alpha - fade)) / alpha);
                }
                dst[p + 3] = (byte)(255 * alpha + .5f);
            }
    }
}
