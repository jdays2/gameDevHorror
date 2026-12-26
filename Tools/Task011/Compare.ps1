$ErrorActionPreference="Stop"
$dir="Library/Task011"
$output="Docs/Validation/Task011"
$ffmpeg=(Get-ChildItem "$dir/libs/imageio_ffmpeg/binaries/ffmpeg*.exe" | Select-Object -First 1).FullName
if (!$ffmpeg) { $ffmpeg=(Get-Command ffmpeg).Source }
$common=@('-y','-hide_banner','-loglevel','error')
$raw=@('-f','rawvideo','-pix_fmt','rgb24','-s:v','1280x720','-framerate','60')
$mp4=@('-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','14','-movflags','+faststart')
$font="drawtext=fontfile='C\:/Windows/Fonts/segoeuib.ttf'"
function New-Title($line,$x,$y,$size,$color="f4f4ee") {
    return "${font}:text='$line':fontsize=${size}:fontcolor=0x${color}:x=$x-text_w/2:y=$y"
}
node "Tools/Task011/compare.cjs"
if($LASTEXITCODE){throw "frames"}
$filter='scale=1152:576:flags=lanczos,pad=1152:704:0:72:0x14161b,drawbox=x=575:y=72:w=2:h=576:c=0x14161b:t=fill,'+(New-Title '64    /    ПРЕЖНИЙ ШАГ' 288 24 21 'c7cad3')+','+(New-Title '64    /    НОВАЯ ОПОРА' 864 24 21 'a8e7cd')
$filter+=','+(New-Title 'Ходьба   ·   скорость игры' 576 663 21)+":enable='lt(n,308)'"
$filter+=','+(New-Title 'Ходьба   ·   замедлено в 4 раза' 576 663 21)+":enable='gte(n,308)'"
& $ffmpeg @common -f rawvideo -pix_fmt rgb24 -s:v 768x384 -framerate 60 -i "$dir/steps.rgb" -vf $filter @mp4 "$output/Stalker-Support.mp4"
if($LASTEXITCODE){throw "comparison"}
& $ffmpeg @common -i "$output/Stalker-Support.mp4" -vf "select=eq(n\,31)" -frames:v 1 "$output/Stalker-Support.png"
& $ffmpeg @common @raw -i "$dir/Support-chase.rgb" -vf vflip @mp4 "$output/Support-chase.mp4"
Copy-Item "$dir/Support-chase.csv" $output
