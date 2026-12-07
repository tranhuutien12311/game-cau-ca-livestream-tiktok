# Đọc tiếng Việt bằng giọng có sẵn của Windows (chạy trên máy, không cần mạng).
# Chạy liên tục: mỗi dòng nhận vào là JSON {"id","text","voice","rate","pitch","out"},
# tạo file WAV tại "out" rồi in ra một dòng JSON {"id","ok","error"}.
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.Encoding]::UTF8
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, [Type]$type) {
  $task = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op))
  $task.Wait() | Out-Null
  return $task.Result
}

$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$all = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices

# Dòng đầu tiên: báo danh sách giọng tiếng Việt có trên máy
$vi = @($all | Where-Object { $_.Language -like 'vi*' } | ForEach-Object { @{ name = $_.DisplayName; gender = "$($_.Gender)" } })
[Console]::Out.WriteLine((@{ ready = $true; voices = $vi } | ConvertTo-Json -Compress -Depth 4))

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line.Trim()) { continue }
  $req = $null
  try {
    $req = $line | ConvertFrom-Json
    $voice = $all | Where-Object { $_.DisplayName -eq $req.voice } | Select-Object -First 1
    if (-not $voice) { $voice = $all | Where-Object { $_.Language -like 'vi*' } | Select-Object -First 1 }
    if ($voice) { $synth.Voice = $voice }
    try { $synth.Options.SpeakingRate = [double]$req.rate } catch {}
    try { $synth.Options.AudioPitch = [double]$req.pitch } catch {}
    $stream = Await ($synth.SynthesizeTextToStreamAsync([string]$req.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
    $n = Await ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
    $bytes = New-Object byte[] $n
    $reader.ReadBytes($bytes)
    [IO.File]::WriteAllBytes([string]$req.out, $bytes)
    $reader.Dispose(); $stream.Dispose()
    [Console]::Out.WriteLine((@{ id = $req.id; ok = $true } | ConvertTo-Json -Compress))
  } catch {
    $id = if ($req) { $req.id } else { '' }
    [Console]::Out.WriteLine((@{ id = $id; ok = $false; error = "$($_.Exception.Message)" } | ConvertTo-Json -Compress))
  }
}
