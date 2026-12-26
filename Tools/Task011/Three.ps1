$ErrorActionPreference="Stop"
$dir="Library/Task011"
$output="Docs/Validation/Task011"
$ffmpeg=(Get-ChildItem "$dir/libs/imageio_ffmpeg/binaries/ffmpeg*.exe" | Select-Object -First 1).FullName
if (!$ffmpeg) { $ffmpeg=(Get-Command ffmpeg).Source }
$common=@('-y','-hide_banner','-loglevel','error')
$raw=@('-f','rawvideo','-pix_fmt','rgb24','-framerate','60')
$mp4=@('-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','14','-movflags','+faststart')
$font="drawtext=fontfile='C\:/Windows/Fonts/segoeuib.ttf'"
function New-Caption($line,$x,$y,$size,$color="f4f4ee") {
    return "${font}:text='$line':fontsize=${size}:fontcolor=0x${color}:x=$x-text_w/2:y=$y"
}
node "Tools/Task011/three.cjs"
if ($LASTEXITCODE) { throw "grid" }
$filter='pad=1248:896:96:64:0x14161b,drawbox=x=479:y=64:w=2:h=768:c=0x14161b:t=fill,drawbox=x=863:y=64:w=2:h=768:c=0x14161b:t=fill,drawbox=x=96:y=447:w=1152:h=2:c=0x14161b:t=fill'
$filter+=','+(New-Caption 'СТАЛКЕР' 288 21 23 'f2b9b7')+','+(New-Caption 'СПЯЩИЙ' 672 21 23 'a6dacf')+','+(New-Caption 'СКОРПИОН' 1056 21 23 'eedccd')
$filter+=','+(New-Caption 'ДО' 48 244 20 'cbcacf')+','+(New-Caption 'ПОСЛЕ' 48 628 20 'a8e7cd')
$filter+=','+(New-Caption 'Погоня' 674 854 21)+":enable='lt(n,80)'"
$filter+=','+(New-Caption 'Реакция на свет' 674 854 21)+":enable='between(n,80,169)'"
$filter+=','+(New-Caption 'Атака и возврат' 674 854 21)+":enable='gte(n,170)'"
$graph="[0:v]$filter,split[normal][slow];[normal]setpts=PTS-STARTPTS[a];[slow]setpts=4*(PTS-STARTPTS),fps=60[b];[a][b]concat=n=2:v=1:a=0,fps=60,"+(New-Caption '1×' 48 853 23 'a8e7cd')+":enable='lt(n,260)',"+(New-Caption '¼×' 48 853 23 'a8e7cd')+":enable='gte(n,260)'"
& $ffmpeg @common @raw -s:v 1152x768 -i "$dir/Three.rgb" -filter_complex $graph @mp4 "$output/Three.mp4"
if ($LASTEXITCODE) { throw "comparison" }
& $ffmpeg @common -i "$output/Three.mp4" -vf "select=eq(n\,30)" -frames:v 1 "$output/Three.png"
foreach ($name in 'ScorpionBefore','ScorpionAfter','ScorpionHit') {
    Copy-Item "$dir/$name.csv" $output
    foreach ($suffix in '','-pack','-strike') {
        if ($name -eq 'ScorpionHit' -and $suffix) { continue }
        $id=$name+$suffix
        & $ffmpeg @common @raw -s:v 1280x720 -i "$dir/$id.rgb" -vf vflip @mp4 "$output/$id.mp4"
        if ($LASTEXITCODE) { throw $id }
    }
}
foreach ($id in 'Encounter','FromPlayer') {
    if (!(Test-Path "$dir/$id.rgb")) { continue }
    & $ffmpeg @common @raw -s:v 1280x720 -i "$dir/$id.rgb" -vf vflip @mp4 "$output/$id.mp4"
    if ($LASTEXITCODE) { throw $id }
    Copy-Item "$dir/$id.csv" $output
}
if (Test-Path "$output/Encounter.mp4") {
    & $ffmpeg @common -i "$output/Encounter.mp4" -vf "select=eq(n\,120)" -frames:v 1 "$output/Encounter.png"
    if ($LASTEXITCODE) { throw "Encounter.png" }
}
