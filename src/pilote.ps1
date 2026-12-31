# Pilote Windows de HOMETV : reçoit une commande JSON par ligne et répond une ligne JSON.
param([string]$Role = 'entree', [int]$Parent = 0)
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object Text.UTF8Encoding $false
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false

if ($Role -eq 'entree') {
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class Entree {
  [StructLayout(LayoutKind.Sequential)] struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct MI { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MI m; [FieldOffset(0)] public KI k; }
  [StructLayout(LayoutKind.Sequential)] struct IN { public uint type; public U u; }
  [DllImport("user32.dll", SetLastError=true)] static extern uint SendInput(uint n, IN[] i, int size);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [StructLayout(LayoutKind.Sequential)] struct R { public int l, t, r, b; }
  delegate bool EW(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EW f, IntPtr l);
  [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(uint f, uint p);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] struct PE { public uint size, usage, pid; public IntPtr heap; public uint module, threads, ppid; public int pri; public uint flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst=260)] public string exe; }
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, EntryPoint="Process32FirstW")] static extern bool P1(IntPtr h, ref PE e);
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, EntryPoint="Process32NextW")] static extern bool P2(IntPtr h, ref PE e);
  static void Send(List<IN> l) { if (l.Count > 0 && SendInput((uint)l.Count, l.ToArray(), Marshal.SizeOf(typeof(IN))) == 0) throw new Exception("Windows a refusé la saisie"); }
  static IN K(ushort vk, ushort sc, uint f) { var i = new IN(); i.type = 1; i.u.k.vk = vk; i.u.k.scan = sc; i.u.k.flags = f; return i; }
  static bool Ext(int vk) { return (vk >= 0x21 && vk <= 0x28) || vk == 0x2E || (vk >= 0xAD && vk <= 0xB3); }
  public static void Touche(int vk) { uint e = Ext(vk) ? 1u : 0u; var l = new List<IN>(); l.Add(K((ushort)vk, 0, e)); l.Add(K((ushort)vk, 0, e | 2)); Send(l); }
  public static void Texte(string s) { var l = new List<IN>(); foreach (char c in s) { l.Add(K(0, c, 4)); l.Add(K(0, c, 6)); } Send(l); }
  static void M(int x, int y, uint data, uint f) { var i = new IN(); i.type = 0; i.u.m.dx = x; i.u.m.dy = y; i.u.m.data = data; i.u.m.flags = f; var l = new List<IN>(); l.Add(i); Send(l); }
  public static void Bouge(int x, int y) { M(x, y, 0, 1); }
  public static void Clic() { M(0, 0, 0, 2); M(0, 0, 0, 4); }
  public static void Molette(int d) { M(0, 0, unchecked((uint)d), 0x800); }
  [StructLayout(LayoutKind.Sequential)] struct LI { public uint t; public uint d; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LI l);
  [DllImport("kernel32.dll")] static extern uint GetTickCount();
  public static uint Inactif() { LI l = new LI(); l.t = 8; return GetLastInputInfo(ref l) ? unchecked(GetTickCount() - l.d) : 0; }
  public static uint Avant() { uint p; GetWindowThreadProcessId(GetForegroundWindow(), out p); return p; }
  public static string Liste() { var sb = new StringBuilder(); IntPtr h = CreateToolhelp32Snapshot(2, 0); var e = new PE(); e.size = (uint)Marshal.SizeOf(typeof(PE));
    try { if (P1(h, ref e)) do { sb.Append(e.pid).Append('|').Append(e.ppid).Append('|').Append(e.exe).Append('\n'); } while (P2(h, ref e)); } finally { CloseHandle(h); } return sb.ToString(); }
  static List<IntPtr> Fen(HashSet<uint> pids) { var l = new List<IntPtr>(); EnumWindows((h, x) => { uint p; GetWindowThreadProcessId(h, out p); if (pids.Contains(p) && IsWindowVisible(h)) l.Add(h); return true; }, IntPtr.Zero); return l; }
  public static bool Devant(IntPtr h) { uint q; uint t = GetWindowThreadProcessId(GetForegroundWindow(), out q), me = GetCurrentThreadId();
    if (IsIconic(h)) ShowWindow(h, 9); if (GetForegroundWindow() == h) return true; Touche(0xE8); bool a = t != me && AttachThreadInput(me, t, true); SetForegroundWindow(h); if (a) AttachThreadInput(me, t, false); System.Threading.Thread.Sleep(60); return GetForegroundWindow() == h; }
  public static int DevantPids(uint[] pids) { IntPtr best = IntPtr.Zero; long size = -1; foreach (var h in Fen(new HashSet<uint>(pids))) { R r; GetWindowRect(h, out r); long s = IsIconic(h) ? 1000000 : (long)(r.r - r.l) * (r.b - r.t); if (s > size) { size = s; best = h; } } return best == IntPtr.Zero ? 0 : Devant(best) ? 2 : 1; }
  public static int Reduire(uint[] pids) { int n = 0; foreach (var h in Fen(new HashSet<uint>(pids))) if (!IsIconic(h)) { ShowWindow(h, 7); n++; } return n; }
  public static int Fermer(uint[] pids) { var l = Fen(new HashSet<uint>(pids)); foreach (var h in l) PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); return l.Count; }
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDE {}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDE { int a(); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMD d); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMD { [PreserveSig] int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAEV {
  int a(); int b(); int c(); int d(); [PreserveSig] int SetScalar(float v, IntPtr g); int f(); [PreserveSig] int GetScalar(out float v); int h(); int i(); int j(); int k(); [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, IntPtr g); [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m); }
public static class Son {
  static IAEV V() { IMMD d; var e = (IMMDE)(object)new MMDE(); if (e.GetDefaultAudioEndpoint(0, 1, out d) != 0) throw new Exception("Aucune sortie audio"); var id = typeof(IAEV).GUID; object o; if (d.Activate(ref id, 23, IntPtr.Zero, out o) != 0) throw new Exception("Sortie audio indisponible"); return (IAEV)o; }
  public static int[] Lire() { var v = V(); float f; bool m; v.GetScalar(out f); v.GetMute(out m); return new int[] { (int)Math.Round(f * 100), m ? 1 : 0 }; }
  public static void Regler(int p) { var v = V(); v.SetScalar(Math.Max(0, Math.Min(100, p)) / 100f, IntPtr.Zero); v.SetMute(false, IntPtr.Zero); }
  public static void Muet(bool m) { V().SetMute(m, IntPtr.Zero); }
  // Volume d'une seule application, comme dans le melangeur de Windows. v < 0 : lire seulement. -1 : elle ne joue aucun son.
  public static int Appli(uint[] pids, int v) { var l = new HashSet<uint>(pids); IMMD d; var e = (IMMDE)(object)new MMDE(); if (e.GetDefaultAudioEndpoint(0, 1, out d) != 0) return -1; var id = typeof(IASM2).GUID; object o; if (d.Activate(ref id, 23, IntPtr.Zero, out o) != 0) return -1;
    IASE s; if (((IASM2)o).GetSessionEnumerator(out s) != 0) return -1; int n, vu = -1; s.GetCount(out n); for (int k = 0; k < n; k++) { object x; if (s.GetSession(k, out x) != 0) continue; uint p; if (((IASC2)x).GetProcessId(out p) < 0 || !l.Contains(p)) continue; var a = (ISAV)x; Guid z = Guid.Empty; if (v >= 0) a.SetMasterVolume(Math.Min(100, v) / 100f, ref z); float f; a.GetMasterVolume(out f); vu = Math.Max(vu, (int)Math.Round(f * 100)); } return vu; }
}
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IASM2 { int a(); int b(); [PreserveSig] int GetSessionEnumerator(out IASE e); }
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IASE { [PreserveSig] int GetCount(out int n); [PreserveSig] int GetSession(int i, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IASC2 { int a(); int b(); int c(); int d(); int e(); int f(); int g(); int h(); int i(); int j(); int k(); [PreserveSig] int GetProcessId(out uint p); }
[ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISAV { [PreserveSig] int SetMasterVolume(float v, ref Guid g); [PreserveSig] int GetMasterVolume(out float v); }
'@
} else {
$w = "$env:WINDIR\System32\WinMetadata"; $n = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs = "$w\Windows.Devices.winmd", "$w\Windows.Foundation.winmd", "$n\System.Runtime.WindowsRuntime.dll", "$n\System.Runtime.dll", "$n\System.Runtime.InteropServices.WindowsRuntime.dll", "$n\System.Threading.Tasks.dll"
$code = @'
using System; using System.Collections.Generic; using System.Threading;
using Windows.Devices.Enumeration; using Windows.Devices.Bluetooth; using Windows.Foundation;
public static class Bt {
  static readonly string[] P = { "System.Devices.Aep.IsConnected", "System.Devices.Aep.IsPaired" };
  static T W<T>(IAsyncOperation<T> op) { while (op.Status == AsyncStatus.Started) Thread.Sleep(25); return op.GetResults(); }
  public static string[][] Lister(bool paired) {
    var ops = new[] { DeviceInformation.FindAllAsync(BluetoothDevice.GetDeviceSelectorFromPairingState(paired), P, DeviceInformationKind.AssociationEndpoint), DeviceInformation.FindAllAsync(BluetoothLEDevice.GetDeviceSelectorFromPairingState(paired), P, DeviceInformationKind.AssociationEndpoint) };
    var l = new List<string[]>();
    foreach (var op in ops) foreach (var d in W(op)) {
      object c; d.Properties.TryGetValue("System.Devices.Aep.IsConnected", out c);
      if (!string.IsNullOrWhiteSpace(d.Name)) l.Add(new[] { d.Id, d.Name, paired ? "1" : "0", c is bool && (bool)c ? "1" : "0" });
    } return l.ToArray(); }
  public static bool Radio() { return W(BluetoothAdapter.GetDefaultAsync()) != null; }
  static DeviceInformation D(string id) { return W(DeviceInformation.CreateFromIdAsync(id, P, DeviceInformationKind.AssociationEndpoint)); }
  public static string Associer(string id) {
    var d = D(id); if (d.Pairing.IsPaired) return "AlreadyPaired";
    var c = d.Pairing.Custom; TypedEventHandler<DeviceInformationCustomPairing, DevicePairingRequestedEventArgs> h = (s, e) => { if (e.PairingKind == DevicePairingKinds.ConfirmOnly) e.Accept(); };
    c.PairingRequested += h;
    try { return W(c.PairAsync(DevicePairingKinds.ConfirmOnly, DevicePairingProtectionLevel.None)).Status.ToString(); } finally { c.PairingRequested -= h; } }
  public static string Oublier(string id) { return W(D(id).Pairing.UnpairAsync()).Status.ToString(); }
}
'@
$o = New-Object CodeDom.Compiler.CompilerParameters
@($refs) + @('System.dll', 'System.Core.dll') | ForEach-Object { [void]$o.ReferencedAssemblies.Add($_) }
$o.GenerateInMemory = $false
$o.OutputAssembly = Join-Path ([IO.Path]::GetTempPath()) ("hometv-bt-" + [Guid]::NewGuid().ToString('N') + '.dll')
$res = (New-Object Microsoft.CSharp.CSharpCodeProvider).CompileAssemblyFromSource($o, $code)
if ($res.Errors.HasErrors) { throw (($res.Errors | Select-Object -First 4 | ForEach-Object { "$($_.Line): $($_.ErrorText)" }) -join ' / ') }
[void][Reflection.Assembly]::Load([IO.File]::ReadAllBytes($o.OutputAssembly))
Remove-Item $o.OutputAssembly -ErrorAction SilentlyContinue
}
if ($Role -eq 'barre' -or $Role -eq 'garde') {
# Masque la barre des taches le temps de la session, sans toucher aux reglages enregistres de Windows.
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Barre {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] struct AB { public int size; public IntPtr h; public uint msg, edge; public R rc; public IntPtr p; }
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string c, string n);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint b, ref R r, uint f);
  [DllImport("shell32.dll")] static extern IntPtr SHAppBarMessage(uint m, ref AB d);
  static bool dpi = SetProcessDPIAware();
  static void Zone(R v) { R z = new R(); SystemParametersInfo(0x30, 0, ref z, 0); if (z.l != v.l || z.t != v.t || z.r != v.r || z.b != v.b) SystemParametersInfo(0x2F, 0, ref v, 2); }
  static R Ecran() { R e = new R(); e.r = GetSystemMetrics(0); e.b = GetSystemMetrics(1); return e; }
  public static string Lire() { R z = new R(); SystemParametersInfo(0x30, 0, ref z, 0); return (IsWindowVisible(FindWindow("Shell_TrayWnd", null)) ? "visible " : "masquee ") + z.l + "," + z.t + "," + z.r + "," + z.b; }
  public static bool Montrer(bool oui) {
    IntPtr h = FindWindow("Shell_TrayWnd", null); if (h == IntPtr.Zero) return false; R e = Ecran();
    if (!oui) { if (IsWindowVisible(h)) ShowWindow(h, 0); Zone(e); return true; }
    if (!IsWindowVisible(h)) ShowWindow(h, 8);
    AB d = new AB(); d.size = Marshal.SizeOf(typeof(AB)); if (((long)SHAppBarMessage(4, ref d) & 1) == 0) { R b; GetWindowRect(h, out b); if (b.b >= e.b && b.t > e.b / 2) e.b = b.t; else if (b.t <= 0 && b.b < e.b / 2) e.t = b.b; }
    Zone(e); return true; }
}
'@
}
# Le gardien vit hors de HOMETV : si HOMETV est coupe net, c'est lui qui remet la barre.
if ($Role -eq 'garde') { try { Wait-Process -Id $Parent -ErrorAction Stop } catch {}; [void][Barre]::Montrer($true); exit }
if ($Role -eq 'barre' -and $Parent) { Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WindowStyle Hidden -ArgumentList "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Role garde -Parent $Parent" }
[Console]::Out.WriteLine('{"pret":true}'); [Console]::Out.Flush()
while ($null -ne ($ligne = [Console]::In.ReadLine())) {
  $q = $null
  try {
    $q = $ligne | ConvertFrom-Json; $v = $true
    switch ($q.c) {
      'touche'  { [Entree]::Touche($q.a) }
      'texte'   { [Entree]::Texte([string]$q.a) }
      'bouge'   { [Entree]::Bouge($q.a[0], $q.a[1]) }
      'clic'    { [Entree]::Clic() }
      'molette' { [Entree]::Molette($q.a) }
      'avant'   { $v = (Get-Process -Id ([Entree]::Avant()) -ErrorAction SilentlyContinue).ProcessName }
      'procs'   { $v = [Entree]::Liste() }
      'barre'   { $v = [Barre]::Montrer([bool]$q.a) }
      'barreLire' { $v = [Barre]::Lire() }
      'inactif' { $v = [Entree]::Inactif() }
      'devant'  { $v = [Entree]::Devant([IntPtr][long]$q.a) }
      'reprendre' { $v = [Entree]::DevantPids([uint32[]]$q.a) }
      'reduire' { $v = [Entree]::Reduire([uint32[]]$q.a) }
      'fermer'  { $v = [Entree]::Fermer([uint32[]]$q.a) }
      'son'     { $v = [Son]::Lire() }
      'volume'  { [Son]::Regler($q.a); $v = [Son]::Lire() }
      'mixeur'  { $v = [Son]::Appli([uint32[]]$q.a.p, [int]$q.a.v) }
      'muet'    { [Son]::Muet([bool]$q.a); $v = [Son]::Lire() }
      'btradio' { $v = [Bt]::Radio() }
      'btliste' { $v = @([Bt]::Lister([bool]$q.a) | ForEach-Object { @{ id = $_[0]; nom = $_[1]; associe = $_[2] -eq '1'; connecte = $_[3] -eq '1' } }) }
      'btassocier' { $v = [Bt]::Associer($q.a) }
      'btoublier'  { $v = [Bt]::Oublier($q.a) }
      default   { throw "commande inconnue" }
    }
    $r = @{ i = $q.i; v = $v }
  } catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }; $r = @{ i = $q.i; e = $e.Message } }
  [Console]::Out.WriteLine((ConvertTo-Json $r -Compress -Depth 5)); [Console]::Out.Flush()
}
# HOMETV s'est ferme, normalement ou non : la barre des taches revient toujours.
if ($Role -eq 'barre') { [void][Barre]::Montrer($true) }
