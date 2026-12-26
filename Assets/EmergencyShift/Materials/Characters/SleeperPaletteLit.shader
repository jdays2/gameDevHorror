Shader "EmergencyShift/Sleeper Palette Lit"
{
    Properties
    {
        [PerRendererData] _MainTex ("Sprite", 2D) = "white" {}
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
            CBUFFER_START(UnityPerMaterial)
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

            // Skin transform measured from the paired original walk sheets in sRGB.
            // Saturated blood and the inside of the mouth retain their source colour.
            half3 SleeperSkin(half3 source)
            {
                #if defined(UNITY_COLORSPACE_GAMMA)
                    half3 rgb = source;
                #else
                    half3 rgb = LinearToSRGB(source);
                #endif
                half3 skin = rgb.r * half3(.355474, .207149, .195874)
                           + rgb.g * half3(.414586, .752999, .522172)
                           + rgb.b * half3(.077918, .103923, .297903);
                half stain = min(rgb.r - 1.6h * rgb.g, rgb.r - 1.3h * rgb.b);
                half preserve = smoothstep(-.02h, .045h, stain) * smoothstep(.20h, .29h, rgb.r);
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
                InitializeSurfaceData(SleeperSkin(pixel.rgb) * input.color.rgb, pixel.a * input.color.a,
                    half4(1,1,1,1), half3(0,0,1), surface);
                InitializeInputData(input.uv, input.lightingUV, lighting);
                return CombinedShapeLightShared(surface, lighting);
            }
            ENDHLSL
        }
    }
}
