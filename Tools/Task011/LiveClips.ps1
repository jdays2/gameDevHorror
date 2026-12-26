$ErrorActionPreference="Stop"
$dir="Library/Task011"
$output="Docs/Validation/Task011"
$ffmpeg=(Get-ChildItem "$dir/libs/imageio_ffmpeg/binaries/ffmpeg*.exe" | Select-Object -First 1).FullName
if (!$ffmpeg) { $ffmpeg=(Get-Command ffmpeg).Source }
$common=@('-y','-hide_banner','-loglevel','error')
$raw=@('-f','rawvideo','-pix_fmt','rgb24','-s:v','1280x720','-framerate','60')
$mp4=@('-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','14','-movflags','+faststart')
foreach($clip in 'Support-chase','Support-beam','Support-hurt') {
 & $ffmpeg @common @raw -i "$dir/$clip.rgb" -vf vflip @mp4 "$output/$clip.mp4"
 if($LASTEXITCODE){throw $clip}
 Copy-Item "$dir/$clip.csv" "$output/"
}
