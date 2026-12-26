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
node "Tools/Task011/compare.cjs" --sleeper
if($LASTEXITCODE){throw "frames"}
$filter='scale=1152:576:flags=lanczos,pad=1152:704:0:72:0x14161b,drawbox=x=575:y=72:w=2:h=576:c=0x14161b:t=fill,'+(New-Title 'СПЯЩИЙ    /    ДО' 288 24 21 'c7cad3')+','+(New-Title 'СПЯЩИЙ    /    ПОСЛЕ' 864 24 21 'a8e7cd')
$filter+=','+(New-Title 'Пробуждение и погоня   ·   скорость игры' 576 663 21)+":enable='lt(n,350)'"
$filter+=','+(New-Title 'Пробуждение и погоня   ·   замедлено в 4 раза' 576 663 21)+":enable='gte(n,350)'"
& $ffmpeg @common -f rawvideo -pix_fmt rgb24 -s:v 768x384 -framerate 60 -i "$dir/dream.rgb" -vf $filter @mp4 "$output/Sleeper.mp4"
if($LASTEXITCODE){throw "comparison"}
& $ffmpeg @common -i "$output/Sleeper.mp4" -vf "select=eq(n\,98)" -frames:v 1 "$output/Sleeper.png"
foreach($id in 'SleepBefore-beam','SleepAfter-beam','SleepAfter-hurt','Twins') {
    & $ffmpeg @common @raw -i "$dir/$id.rgb" -vf vflip @mp4 "$output/$id.mp4"
    if ($LASTEXITCODE) { throw $id }
    Copy-Item "$dir/$id.csv" $output
}
& $ffmpeg @common -i "$output/Twins.mp4" -vf "select=eq(n\,26)" -frames:v 1 "$output/Twins.png"

# OldInk is the same Dream.After capture with the previous material.
if(Test-Path "$dir/OldInk.rgb") {
    node "Tools/Task011/compare.cjs" --blood
    if($LASTEXITCODE){throw "blood frames"}
    $filter='scale=1152:576:flags=lanczos,pad=1152:704:0:72:0x14161b,drawbox=x=575:y=72:w=2:h=576:c=0x14161b:t=fill,'+(New-Title 'ДО' 288 24 22 'c7cad3')+','+(New-Title 'ПОСЛЕ' 864 24 22 'a8e7cd')
    $filter+=','+(New-Title 'Пятна крови при пробуждении   ·   скорость игры' 576 663 21)+":enable='lt(n,165)'"
    $filter+=','+(New-Title 'Пятна крови при пробуждении   ·   замедлено в 6 раз' 576 663 21)+":enable='gte(n,165)'"
    & $ffmpeg @common -f rawvideo -pix_fmt rgb24 -s:v 768x384 -framerate 60 -i "$dir/blood.rgb" -vf $filter @mp4 "$output/Blood.mp4"
    if($LASTEXITCODE){throw "blood comparison"}
    & $ffmpeg @common -i "$output/Blood.mp4" -vf "select=eq(n\,103)" -frames:v 1 "$output/Blood.png"
}
