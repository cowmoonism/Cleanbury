# Owner workstation only. Display once, without console output or a saved file.
param([Parameter(Mandatory=$true)][string]$Origin)
$ErrorActionPreference = 'Stop'
if ($Origin -cnotmatch '^https://(cleanburycleaning\.com|cleanbury-live(-[a-z0-9]+)?\.onrender\.com)$') { throw 'Check the deployment origin.' }
Add-Type -AssemblyName System.Windows.Forms
$random = [Security.Cryptography.RandomNumberGenerator]::Create()
$sha = [Security.Cryptography.SHA256]::Create()
$buffer = New-Object byte[] 32
$form = New-Object Windows.Forms.Form
try {
    $random.GetBytes($buffer)
    $value = [Convert]::ToBase64String($buffer).TrimEnd('=').Replace('+','-').Replace('/','_')
    $digest = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::ASCII.GetBytes($value))).Replace('-','').ToLowerInvariant()
    $form.Text = 'Cleanbury | Private owner access'
    $form.Width = 840
    $form.Height = 220
    $form.StartPosition = 'CenterScreen'
    function Add-OwnerField([string]$Title, [string]$Content, [int]$Top) {
        $label = New-Object Windows.Forms.Label
        $label.Text = $Title
        $label.SetBounds(15,$Top,790,25)
        $box = New-Object Windows.Forms.TextBox
        $box.SetBounds(15,($Top+28),790,30)
        $box.ReadOnly = $true
        $box.Text = $Content
        $form.Controls.Add($label)
        $form.Controls.Add($box)
    }
    Add-OwnerField '1. Set only this SHA-256 digest in OWNER_INVITE_SHA256 in the private migration session.' $digest 12
    Add-OwnerField '2. After reservation, open this one-time link privately within 30 minutes. Never share it.' ($Origin+'/admin/invite#'+$value) 90
    [void]$form.ShowDialog()
} finally {
    $form.Dispose()
    $random.Dispose()
    $sha.Dispose()
    [Array]::Clear($buffer,0,32)
    $value = $null
}
