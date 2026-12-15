# Local demonstration only. Never use the same workstation for production factors.
param([ValidateSet('View','Seal','SelfTest')][string] $Action='View')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$path = Join-Path (Split-Path -Parent $PSScriptRoot) '.local\field-demo.dpapi'
$entropy = [Text.Encoding]::UTF8.GetBytes('Cleanbury/FieldDemo/1')
function Protect-FieldProfile([byte[]] $data) {
    try { return ,([Security.Cryptography.ProtectedData]::Protect($data,$entropy,'CurrentUser')) }
    finally { [Array]::Clear($data,0,$data.Length) }
}
if ($Action -eq 'Seal') {
    $bytes = Protect-FieldProfile ([Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd()))
    $stream = [IO.File]::Open($path,'CreateNew','Write','None')
    try { $stream.Write($bytes,0,$bytes.Length) } finally { $stream.Dispose() }
    return
}
Add-Type -AssemblyName PresentationFramework
if ($Action -eq 'SelfTest') {
    $protected = Protect-FieldProfile ([Text.Encoding]::UTF8.GetBytes('{"email":"test","password":"sample","codes":["sample"],"until":"2099-10-10T00:00:00Z"}'))
} else { $protected = [IO.File]::ReadAllBytes($path) }
$data = [Security.Cryptography.ProtectedData]::Unprotect($protected,$entropy,'CurrentUser')
try { $profileData = [Text.Encoding]::UTF8.GetString($data) | ConvertFrom-Json }
finally { [Array]::Clear($data,0,$data.Length) }
$until = [DateTimeOffset]::Parse($profileData.until)
if ([DateTimeOffset]::UtcNow -ge $until) { throw 'Local field demonstration expired.' }
[xml]$layout = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Title="Cleanbury | Local demo" Width="450" SizeToContent="Height" WindowStartupLocation="CenterScreen" FontSize="16" Background="White">
<StackPanel Margin="24">
<TextBlock Text="Technician access" FontSize="24" Foreground="#154c35"/>
<TextBlock Name="Expiry" Margin="0,12"/>
<TextBlock Text="Use a private browser window on this computer. The buttons copy one value each." TextWrapping="Wrap"/>
<Button Name="Email" Content="Copy demo email" Padding="10" Margin="0,12"/>
<Button Name="Pass" Content="Copy temporary password" Padding="10"/>
<TextBlock Margin="0,12" Text="At the MFA screen, choose Use a recovery code. Select an unused code below for each new login." TextWrapping="Wrap"/>
<ComboBox Name="Choices" Padding="8" SelectedIndex="0"/>
<Button Name="Recovery" Content="Copy selected code" Padding="10" Margin="0,12"/>
<TextBlock Name="Status" Text="Clear your clipboard after signing in." TextWrapping="Wrap"/>
</StackPanel></Window>
'@
$win = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $layout))
$win.FindName('Expiry').Text = 'Until ' + $until.LocalDateTime.ToString('yyyy-MM-dd HH:mm') + ' local time'
$choices = $win.FindName('Choices')
for ($i=1; $i -le $profileData.codes.Count; $i++) { [void]$choices.Items.Add('One-time code ' + $i) }
$choices.SelectedIndex=0
function Copy-DemoValue([string] $value) {
    if ([DateTimeOffset]::UtcNow -ge $until) { $win.Close(); return }
    try { [Windows.Clipboard]::SetText($value); $win.FindName('Status').Text = 'Copied. Paste only in the local CRM.' }
    catch { $win.FindName('Status').Text = 'Clipboard busy. Please retry.' }
}
$win.FindName('Email').Add_Click({Copy-DemoValue $profileData.email})
$win.FindName('Pass').Add_Click({Copy-DemoValue $profileData.password})
$win.FindName('Recovery').Add_Click({Copy-DemoValue $profileData.codes[$choices.SelectedIndex]})
if ($Action -eq 'SelfTest') {
    if ($choices.Items.Count -ne 1) { throw 'Invalid profile' }
    $win.Close()
    Write-Host 'PASS encrypted local viewer'
} else { [void]$win.ShowDialog() }
