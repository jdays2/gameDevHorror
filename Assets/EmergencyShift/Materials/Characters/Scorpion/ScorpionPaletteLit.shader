Shader "EmergencyShift/Scorpion Palette Lit"
{
    Properties
    {
        [PerRendererData] _MainTex ("Sprite", 2D) = "white" {}
        _Dark ("Shadow pigment", Color) = (.12,.04,.055,1)
        _Middle ("Middle pigment", Color) = (.42,.115,.14,1)
        _Light ("Highlight pigment", Color) = (.64,.32,.27,1)
        _UseMaxChannel ("Use strongest channel", Range(0,1)) = 0
        _ShellDetail ("Original shell markings", Range(0,1)) = 0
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
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/Shaders/2D/Include/ShapeLightShared.hlsl"
            #pragma vertex PaletteVertex
            #pragma editor_sync_compilation
            #pragma fragment PaletteFragment
            #pragma multi_compile_instancing
            struct Attributes { COMMON_2D_INPUTS half4 color : COLOR; };
            struct Varyings { COMMON_2D_LIT_OUTPUTS half4 color : COLOR; };
            #include "Packages/com.unity.render-pipelines.universal/Shaders/2D/Include/Lit2DCommon.hlsl"
            float4 _MainTex_TexelSize;
            CBUFFER_START(UnityPerMaterial)
                half4 _Dark;
                half4 _Middle;
                half4 _Light;
                half _UseMaxChannel;
                half _ShellDetail;
            CBUFFER_END
            Varyings PaletteVertex(Attributes input)
            {
                SetUpSpriteInstanceProperties();
                input.positionOS = UnityFlipSprite(input.positionOS, unity_SpriteProps.xy);
                Varyings output = CommonLitVertex(input);
                output.color = input.color * unity_SpriteColor;
                return output;
            }
            // Average inside one screen pixel when the painted texture is minified.
            // Keep the original atlas and do not mix adjacent animation cells.
            half4 ShellSample(float2 uv)
            {
                float2 dx = ddx(uv);
                float2 dy = ddy(uv);
                float2 width = dx * _MainTex_TexelSize.zw;
                float area = dot(width, width);
                half4 pixel = half4(0, 0, 0, 0);
                if (_ShellDetail > 0 && area > 1)
                {
                    float span = .24 * saturate(area - 1);
                    float2 a = (dx + dy) * span;
                    float2 b = (dx - dy) * span;
                    pixel = .25h * (SAMPLE_TEXTURE2D_GRAD(_MainTex, sampler_MainTex, uv + a, dx, dy)
                                  + SAMPLE_TEXTURE2D_GRAD(_MainTex, sampler_MainTex, uv - a, dx, dy)
                                  + SAMPLE_TEXTURE2D_GRAD(_MainTex, sampler_MainTex, uv + b, dx, dy)
                                  + SAMPLE_TEXTURE2D_GRAD(_MainTex, sampler_MainTex, uv - b, dx, dy));
                }
                else
                {
                    pixel = SAMPLE_TEXTURE2D_GRAD(_MainTex, sampler_MainTex, uv, dx, dy);
                }
                return pixel;
            }

            half4 PaletteFragment(Varyings input) : SV_Target
            {
                half4 pixel = ShellSample(input.uv);
                half value = lerp(dot(pixel.rgb, half3(.25,.60,.15)), max(pixel.r,max(pixel.g,pixel.b)), _UseMaxChannel);
                half3 pigment = lerp(_Dark.rgb, _Middle.rgb, smoothstep(0,.5,value));
                pigment = lerp(pigment, _Light.rgb, smoothstep(.45,1,value));
                half red = pixel.r - max(pixel.g, pixel.b);
                half markings = smoothstep(.035h, .16h, red) * _ShellDetail;
                pigment = lerp(pigment, pixel.rgb, markings);
                SurfaceData2D surface;
                InputData2D lighting;
                InitializeSurfaceData(pigment * input.color.rgb, pixel.a * input.color.a, half4(1,1,1,1), half3(0,0,1), surface);
                InitializeInputData(input.uv, input.lightingUV, lighting);
                return CombinedShapeLightShared(surface, lighting);
            }
            ENDHLSL
        }
    }
}
