# Interactive Windows provisioning for synthetic delivery only.
param([ValidateSet('Setup','SetupGroup','SelfTest','CopyCommand','Check','SendTest')] [string] $Action = 'Setup', [string] $BotName = '')
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$directory = Join-Path $root '.local'
$path = Join-Path $directory 'telegram-test.dpapi'
if ($env:OS -ne 'Windows_NT') { throw 'Windows DPAPI is required.' }
Add-Type -AssemblyName System.Security
$entropy = [Text.Encoding]::UTF8.GetBytes('Cleanbury/test/v1')
function Protect-LocalBytes([byte[]] $data) {
    try {
        return [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($data, $entropy, 'CurrentUser'))
    } finally { [Array]::Clear($data, 0, $data.Length) }
}
function Read-ProtectedValue([string] $line) {
    $data = [Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($line), $entropy, 'CurrentUser')
    try { return [Text.Encoding]::Unicode.GetString($data) }
    finally { [Array]::Clear($data, 0, $data.Length) }
}
function Protect-LocalToken([Security.SecureString] $value) {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($value)
    try {
        $data = New-Object byte[] ($value.Length * 2)
        [Runtime.InteropServices.Marshal]::Copy($ptr, $data, 0, $data.Length)
        return Protect-LocalBytes $data
    } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
$sample = New-Object Security.SecureString
$sample.AppendChar('x')
try {
    if ((Read-ProtectedValue (Protect-LocalToken $sample)) -cne 'x') { throw 'Protection unavailable.' }
} finally { $sample.Dispose() }
if ($Action -in 'SelfTest','SetupGroup') {
    Add-Type -AssemblyName PresentationFramework
    [xml]$layout = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
    Title="Cleanbury | Telegram" Width="550" SizeToContent="Height" ResizeMode="NoResize"
    WindowStartupLocation="CenterScreen" Topmost="True" FontSize="15" Background="White">
  <StackPanel Margin="24">
    <TextBlock Text="Cleanbury   /   Private group" FontWeight="Bold" FontSize="21" Foreground="#04482d"/>
    <TextBlock Margin="0,16,0,6" Text="1. Bot username (regular group member, privacy on)"/>
    <TextBox Name="Bot" Padding="7" MaxLength="33"/>
    <Button Name="Copy" Padding="8" Margin="0,12,0,8" Content="2. Copy group command"/>
    <TextBlock Text="Send the copied command as a new message in your private group." TextWrapping="Wrap"/>
    <TextBlock Margin="0,20,0,6" Text="3. Paste BotFather token here only"/>
    <PasswordBox Name="Secret" Padding="7" IsEnabled="False"/>
    <Button Name="Save" IsEnabled="False" Padding="9" Margin="0,14,0,10" Content="4. Save securely on this computer"/>
    <TextBlock Name="Status" TextWrapping="Wrap" Foreground="#04482d" Text="Nothing will be sent by this window."/>
  </StackPanel>
</Window>
'@
    $window = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $layout))
    $bot = $window.FindName('Bot')
    $secret = $window.FindName('Secret')
    $copy = $window.FindName('Copy')
    $save = $window.FindName('Save')
    $status = $window.FindName('Status')
    $bot.Text = $BotName
    if ($Action -eq 'SelfTest') {
        $secret.Password = 'dummy'
        if ((Read-ProtectedValue (Protect-LocalToken $secret.SecurePassword)) -cne 'dummy') { throw 'Self test failed' }
        $secret.Clear()
        $window.Close()
        Write-Host 'PASS Windows DPAPI and password field'
        return
    }
}
if ($Action -in 'Setup','SetupGroup') {
    if (Test-Path -LiteralPath $path) { throw 'Existing test profile retained. Use Check.' }
    Write-Host 'Cleanbury | Private Telegram verification'
    Write-Host 'Never paste the token into a chat.'
    $nonce = [guid]::NewGuid().ToString('N').Substring(0,12)
    if ($Action -eq 'SetupGroup') {
        $copy.Add_Click({
            $name = $bot.Text.Trim().TrimStart('@')
            if ($name -notmatch '^[a-zA-Z0-9_]{2,29}bot$') { $status.Text = 'Check the public bot username.'; return }
            $window.Tag = '/cleanbury_' + $nonce + '@' + $name
            try { [Windows.Clipboard]::SetText($window.Tag) }
            catch { $status.Text = 'Clipboard busy. Try Copy again.'; return }
            $bot.IsReadOnly = $true
            $secret.IsEnabled = $true
            $save.IsEnabled = $true
            $status.Text = 'Command copied. Paste it into the group first.'
        })
        $save.Add_Click({
            if ($secret.SecurePassword.Length -lt 37 -or $secret.SecurePassword.Length -gt 97) {
                $status.Text = 'Check token length. Copy it again from BotFather.'
                $secret.Clear()
                return
            }
            $window.DialogResult = $true
        })
        if ($window.ShowDialog() -ne $true) { return }
        $marker = $window.Tag
        $token = $secret.SecurePassword
        $secret.Clear()
    } else {
        Write-Host 'Grant the bot Post Messages only.'
        $marker = 'CLEANBURY-' + $nonce
        Write-Host 'Publish this line as a new post in the selected private channel after adding the bot:'
        Write-Host $marker -ForegroundColor Green
        [void](Read-Host 'Press Enter after posting the marker')
        $token = Read-Host 'BotFather token (hidden)' -AsSecureString
    }
    if ($token.Length -lt 37 -or $token.Length -gt 97) { throw 'Invalid token length.' }

    try {
        $lines = @((Protect-LocalToken $token), (Protect-LocalBytes ([Text.Encoding]::Unicode.GetBytes($marker))))
    } finally { $token.Dispose() }
    [void][IO.Directory]::CreateDirectory($directory)
    $stream = [IO.File]::Open($path, 'CreateNew', 'Write', 'None')
    try {
        $bytes = [Text.Encoding]::ASCII.GetBytes(($lines -join [Environment]::NewLine))
        $stream.Write($bytes, 0, $bytes.Length)
    } finally { $stream.Dispose() }
    Write-Host 'Profile protected for this Windows account. Nothing sent.'
    if ($Action -eq 'SetupGroup') {
        [void][Windows.MessageBox]::Show('Profile protected. Nothing sent.', 'Cleanbury')
    }
    return
}
try {
    $lines = [IO.File]::ReadAllLines($path)
    if ($Action -eq 'CopyCommand') {
        Add-Type -AssemblyName PresentationFramework
        $command = Read-ProtectedValue $lines[1]
        if ($command -cnotmatch '^/cleanbury_[a-f0-9]{12}@[A-Za-z0-9_]{5,32}$') { throw 'Missing group command' }
        if ([Windows.MessageBox]::Show('Copy the verification command? Paste it as a new message in your private group. Do not reply to another message.', 'Cleanbury | Copy command', 'OKCancel') -eq 'OK') {
            [Windows.Clipboard]::SetText($command)
        }
        return
    }
    $env:TELEGRAM_BOT_TOKEN = Read-ProtectedValue $lines[0]
    $env:TELEGRAM_LEADS_CHAT_ID = $null
    $env:CLEANBURY_TEST_MARKER = Read-ProtectedValue $lines[1]
    $env:TELEGRAM_NOTIFICATIONS_ENABLED = 'true'
    $env:INTAKE_DESTINATION = 'TEST'
    $env:APP_ENV = 'development'
    & 'C:\Program Files\nodejs\node.exe' --conditions=react-server scripts/telegram-test.ts $Action
    if ($LASTEXITCODE -ne 0) { throw 'Test command stopped.' }
} catch {
    Write-Error 'Private test failed. Check the local profile, role and redacted result.'
} finally {
    $env:TELEGRAM_BOT_TOKEN = $null
    $env:CLEANBURY_TEST_MARKER = $null
    $env:TELEGRAM_LEADS_CHAT_ID = $null
    $env:TELEGRAM_NOTIFICATIONS_ENABLED = $null
}
