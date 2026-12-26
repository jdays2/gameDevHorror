Shader "EmergencyShift/Sleeper Palette Lit"
{
    Properties
    {
        [PerRendererData] _MainTex ("Sprite", 2D) = "white" {}
        [NoScaleOffset] _WalkReference ("First walking pose", 2D) = "black" {}
        [HideInInspector] _FrontClaw ("Front", Vector) = (0,0,0,0)
        [HideInInspector] _MiddleClaw ("Middle", Vector) = (0,0,0,0)
        [HideInInspector] _RearClaw ("Rear", Vector) = (0,0,0,0)
        [HideInInspector] _CleanMirror ("Clean opposite claws", Vector) = (0,0,0,0)
        [HideInInspector] _Color ("Tint", Color) = (1, 1, 1, 1)
    }
    SubShader
    {
        Tags { "Queue"="Transparent" "RenderType"="Transparent" "RenderPipeline"="UniversalPipeline" }
        Blend SrcAlpha OneMinusSrcAlpha, One OneMinusSrcAlpha
        Cull Off
        ZWrite Off
        Pass
        {
            Tags { "LightMode"="Universal2D" }
            HLSLPROGRAM
            #include "Packages/com.unity.render-pipelines.universal/Shaders/2D/Include/Core2D.hlsl"
            #include "Packages/com.unity.render-pipelines.core/ShaderLibrary/Color.hlsl"
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/Shaders/2D/Include/ShapeLightShared.hlsl"
            // Avoid the cyan placeholder on the first beam or shadow variant in Play.
            #pragma editor_sync_compilation
            #pragma vertex PaletteVertex
            #pragma fragment PaletteFragment
            #pragma multi_compile_instancing
            struct Attributes { COMMON_2D_INPUTS half4 color : COLOR; };
            struct Varyings { COMMON_2D_LIT_OUTPUTS half4 color : COLOR; };
            #include "Packages/com.unity.render-pipelines.universal/Shaders/2D/Include/Lit2DCommon.hlsl"
            TEXTURE2D(_WalkReference);
            SAMPLER(sampler_WalkReference);
            float4 _MainTex_TexelSize;
            float4 _WalkReference_TexelSize;
            CBUFFER_START(UnityPerMaterial)
                float4 _FrontClaw;
                float4 _MiddleClaw;
                float4 _RearClaw;
                float4 _CleanMirror;
                half4 _Color;
            CBUFFER_END

            Varyings PaletteVertex(Attributes input)
            {
                SetUpSpriteInstanceProperties();
                input.positionOS = UnityFlipSprite(input.positionOS, unity_SpriteProps.xy);
                Varyings output = CommonLitVertex(input);
                output.color = input.color * unity_SpriteColor * _Color;
                return output;
            }

            half3 PaintRGB(half3 source)
            {
                #if defined(UNITY_COLORSPACE_GAMMA)
                    return source;
                #else
                    return LinearToSRGB(source);
                #endif
            }

            // The imported paintings have symmetric bare claws, but their
            // painted blood varies. Transfer only pigment in claw coordinates.
            float2 ClawUV(float2 atlasPos, float4 axis)
            {
                float2 d = axis.zw - axis.xy;
                float2 offset = atlasPos - axis.xy;
                return float2(dot(offset, d), dot(offset, float2(-d.y,d.x))) / max(1, dot(d,d));
            }

            half3 MatchClaw(half3 rgb, float2 atlasPos, float4 axis, float4 source, float mirror)
            {
                float2 q = ClawUV(atlasPos, axis);
                if (q.x > .04 && q.x < .95 && abs(q.y) < .22)
                {
                    float2 other = float2(2 * mirror - atlasPos.x, atlasPos.y);
                    float2 uv = other * _MainTex_TexelSize.xy;
                    uv.y = 1 - uv.y;
                    half4 clean = SAMPLE_TEXTURE2D_LOD(_MainTex, sampler_MainTex, uv, 0);
                    half remove = smoothstep(.035h,.15h,rgb.r - 1.27h * rgb.b);
                    half3 bare = PaintRGB(clean.rgb);
                    bare = lerp(half3(.75,.71,.70), bare, smoothstep(.25h,.9h,clean.a));
                    rgb = lerp(rgb, bare, remove);

                    // Drive the three marks from Stride0 on the walking sheet.
                    float2 d = source.zw - source.xy;
                    // Limit the footprint on foreshortened poses around the
                    // centre of the stain. A full claw spans ~144 fold pixels.
                    float2 centre = float2(.25, 0);
                    q = centre + (q - centre) * max(1, length(axis.zw - axis.xy) / 144.0);
                    q.x = clamp(q.x, .04, .95);
                    float2 samplePoint = source.xy + q.x * d + q.y * float2(-d.y, d.x);
                    uv = samplePoint * _WalkReference_TexelSize.xy;
                    uv.y = 1 - uv.y;
                    half4 paint = SAMPLE_TEXTURE2D_LOD(_WalkReference, sampler_WalkReference, uv, 0);
                    half3 refRGB = PaintRGB(paint.rgb);
                    half ink = smoothstep(.04h,.17h,refRGB.r - 1.25h * refRGB.b) * paint.a;
                    rgb = lerp(rgb, refRGB, ink);
                }
                return rgb;
            }

            half3 SleeperSkin(half3 source, float2 uv)
            {
                half3 rgb = PaintRGB(source);
                if (_CleanMirror.w > 0)
                {
                    float2 atlasPos = float2(uv.x, 1 - uv.y) * _MainTex_TexelSize.zw;
                    rgb = MatchClaw(rgb, atlasPos, _FrontClaw, float4(100,102,157,38), _CleanMirror.x);
                    rgb = MatchClaw(rgb, atlasPos, _MiddleClaw, float4(354,202,400,277), _CleanMirror.y);
                    rgb = MatchClaw(rgb, atlasPos, _RearClaw, float4(93,337,157,394), _CleanMirror.z);
                }
                // Skin transform measured from the original paired walk sheets.
                half3 skin = rgb.r * half3(.355474, .207149, .195874)
                           + rgb.g * half3(.414586, .752999, .522172)
                           + rgb.b * half3(.077918, .103923, .297903);
                // Fold and Bridge are lighter paintings. Match their midtones to
                // Stride without dimming the pale tips, speculars or red paint.
                if (_CleanMirror.w > 0)
                {
                    half flesh = smoothstep(.025h, .105h, rgb.r - rgb.b);
                    half midtone = 1 - smoothstep(.71h, .94h, skin.g);
                    skin *= 1 - .205h * flesh * midtone;
                }
                half stain = min(rgb.r - 1.6h * rgb.g, rgb.r - 1.55h * rgb.b);
                half preserve = smoothstep(.005h, .085h, stain) * smoothstep(.20h, .29h, rgb.r);
                half3 result = lerp(saturate(skin), rgb, preserve);
                #if defined(UNITY_COLORSPACE_GAMMA)
                    return result;
                #else
                    return SRGBToLinear(result);
                #endif
            }

            half4 PaletteFragment(Varyings input) : SV_Target
            {
                half4 pixel = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, input.uv);
                SurfaceData2D surface;
                InputData2D lighting;
                InitializeSurfaceData(SleeperSkin(pixel.rgb, input.uv) * input.color.rgb, pixel.a * input.color.a,
                    half4(1,1,1,1), half3(0,0,1), surface);
                InitializeInputData(input.uv, input.lightingUV, lighting);
                return CombinedShapeLightShared(surface, lighting);
            }
            ENDHLSL
        }
    }
}
