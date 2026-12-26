param([switch]$Painted,[switch]$Eye)
$ErrorActionPreference="Stop"
$dir="Library/Task011"
$output="Docs/Validation/Task011"
$ffmpeg=(Get-ChildItem "$dir/libs/imageio_ffmpeg/binaries/ffmpeg*.exe" | Select-Object -First 1).FullName
if (!$ffmpeg) { $ffmpeg=(Get-Command ffmpeg).Source }
$common=@('-y','-hide_banner','-loglevel','error')
$raw=@('-f','rawvideo','-pix_fmt','rgb24','-s:v','1280x720','-framerate','60')
$mp4=@('-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','15','-movflags','+faststart')
function New-ReviewText($line,$x,$y,$size,$color="f0ece5",$weight="b") {
    return "drawtext=fontfile='C\:/Windows/Fonts/segoeui$weight.ttf':text='$line':fontsize=${size}:fontcolor=0x${color}:x=$x-text_w/2:y=$y"
}
$comparison="Stalker-AB"
$play="Stalker-Play"
$prefix=""
$center="ВАРИАНТ  A"
$right="ВАРИАНТ  B"
$oldTitle="Корпус и 12 частей"
$newTitle="Цельные кадры"
$footer="ЦЕЛЬНЫЕ КАДРЫ   •   UNITY PLAY MODE"
if ($Painted){
    $comparison="Stalker-C"
    $play="Stalker-C-Play"
    $prefix="c-"
    $center="ПРЕЖНИЙ  B"
    $right="НОВЫЙ  C"
    $oldTitle="Гладкая модель"
    $newTitle="Рисованная кожа"
    $footer="СТАЛКЕР   C   •   UNITY PLAY MODE"
}
if ($Eye){
    $comparison="Stalker-Eye"
    $play="Stalker-Eye-Play"
    $prefix="eye-c-"
    $center="ПРЕЖНИЙ  C"
    $right="НОВЫЙ  D"
    $oldTitle="Малый глаз"
    $newTitle="Исходная радужка"
    $footer="СТАЛКЕР   D   •   UNITY PLAY MODE"
    & $ffmpeg @common @raw -i "$dir/eye-detail-compare.rgb" -vf "vflip,crop=720:720:280:0" @mp4 "$output/Stalker-Eye-Detail.mp4"
    if ($LASTEXITCODE) { throw "detail" }
}
$head=@(
    'vflip','crop=1036:352:122:184','pad=1036:486:0:82:0x131820',
    (New-ReviewText 'ИСХОДНИК' 173 16 15 'a6afbc'),
    (New-ReviewText '8 поз шага' 173 37 23),
    (New-ReviewText $center 518 16 15 'efad89'),
    (New-ReviewText $oldTitle 518 37 23),
    (New-ReviewText $right 863 16 15 '82dfc5'),
    (New-ReviewText $newTitle 863 37 23),
    'drawbox=x=345:y=16:w=1:h=50:color=0x48525d:t=fill',
    'drawbox=x=690:y=16:w=1:h=50:color=0x48525d:t=fill',
    (New-ReviewText 'СТАЛКЕР    /    MORGUE ROUTE TEST' 190 449 16 'a6afbc'),
    (New-ReviewText 'Шаг' 518 445 21 'ffffff')+":enable='lt(n,82)'",
    (New-ReviewText 'Сворачивание' 518 445 21 'ffffff')+":enable='between(n,82,133)'",
    (New-ReviewText 'Укус' 518 445 21 'ffffff')+":enable='gte(n,134)'"
) -join ','
$head=$head.Replace(',:enable',':enable')
$normal=New-ReviewText 'Обычная скорость' 904 448 17 '82dfc5'
$slow=New-ReviewText 'В 3 раза медленнее' 904 448 17 'efad89'
& $ffmpeg @common @raw -i "$dir/${prefix}compare.rgb" -filter_complex "[0:v]$head,split[a][b];[a]$normal[p];[b]$slow,setpts=3*PTS[q];[p][q]concat=n=2:v=1:a=0,fps=60[v]" -map '[v]' @mp4 "$output/$comparison.mp4"
if ($LASTEXITCODE) { throw "comparison" }
$tag=New-ReviewText $footer 1045 21 17 '82dfc5'
& $ffmpeg @common @raw -i "$dir/${prefix}chase.rgb" @raw -i "$dir/${prefix}beam.rgb" -filter_complex "[0:v]vflip[a];[1:v]vflip[b];[a][b]concat=n=2:v=1:a=0,drawbox=x=0:y=0:w=iw:h=66:color=0x131820:t=fill,$tag,drawtext=fontfile='C\:/Windows/Fonts/segoeuib.ttf':text='01    /    ПРЕСЛЕДОВАНИЕ И УКУС':fontsize=21:fontcolor=white:x=38:y=18:enable='lt(n,250)',drawtext=fontfile='C\:/Windows/Fonts/segoeuib.ttf':text='02    /    РЕАКЦИЯ НА ФОНАРЬ':fontsize=21:fontcolor=white:x=38:y=18:enable='gte(n,250)'[v]" -map '[v]' @mp4 "$output/$play.mp4"
if ($LASTEXITCODE) { throw "play" }
