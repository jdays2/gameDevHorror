using System.Numerics;
using static System.MathF;

record struct Leg(int Id, Vector3 Hip, Vector3 Knee, Vector3 Tip, bool Contact);

class Pose
{
    public const int Phases = 32;
    public const float Units = 224;
    public const float Stride = 144;
    public const float Duty = .55f;
    public readonly Leg[] Legs = new Leg[6];
    public readonly float Fold, Bite, Height, Breath;
    public readonly bool Cold;
    public Pose(float phase, float fold, float bite, bool cold)
    {
        Cold = cold;
        Fold = fold;
        Bite = bite;
        float weight = Min(1, 2 * (1 - fold));
        Breath = Cos(4 * PI * phase) * weight;
        Height = 56 - 37 * fold + 3 * Breath + bite * 10;
        for (int id = 0; id < 6; id++)
        {
            int index = id / 2;
            int side = id % 2 == 0 ? -1 : 1;
            bool middle = index == 1;
            int forward = index - 1;
            float t = (phase + (id % 2 == index % 2 ? 0 : .5f) + .275f) % 1;
            float swing = Max(0, (t - Duty) / (1 - Duty));
            float lift = Pow(Sin(PI * swing), 2);
            float along = t - Duty / 2 - swing * swing * (3 - 2 * swing);
            float step = Stride * (1 - .20f * Min(1, fold * 2)) * weight;
            float reach = middle ? 170 : 60;
            float end = middle ? 48 : forward * 171;
            float curl = cold ? 1 : .97f;
            reach += ((middle ? 78 : 20) - reach) * fold * curl;
            end += ((middle ? 32 : forward * 100) - end) * fold;

            Vector3 hip = new(side * (middle ? 52 : 41), forward * 43, Height);
            Vector3 foot = new(side * (reach + lift * weight * 8),
                end + along * step, 2 + lift * weight * 29 + 22 * (1 - weight) * (1 - weight));
            float a = middle ? 96 : 114;
            float b = middle ? 108 : 113;
            Vector3 pole = middle ? new(side * .95f, -1.02f + .50f * fold, 1.55f) : new(side, -.34f * forward, 1.12f);
            pole.X *= 1 - .52f * fold * fold;
            pole.Y *= 1 - .3f * fold;
            Vector3 dir = Vector3.Normalize(foot - hip);
            float d = Vector3.Distance(foot, hip);
            float onAxis = (a * a - b * b + d * d) / (2 * d);
            Vector3 perpendicular = Vector3.Normalize(pole - dir * Vector3.Dot(dir, pole));
            Vector3 knee = hip + dir * onAxis + perpendicular * Sqrt(a * a - onAxis * onAxis);
            if (!float.IsFinite(knee.Z) || Abs(Vector3.Distance(hip, knee) - a) > .001f ||
               Abs(Vector3.Distance(foot, knee) - b) > .001f || knee.Z < 18)
                throw new Exception($"Invalid pose {phase} {fold} {bite} {id} {foot} {knee}");
            Legs[id] = new(id, hip, knee, foot, t <= Duty && weight >= 1);
        }
    }
}
