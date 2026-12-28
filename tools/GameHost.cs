using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

internal sealed class RiftlineWindow : Form {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    readonly bool check;
    readonly string document;
    readonly string profile;
    WebView2 view;
    bool battle, closing, ready, rebuilding, full, checking;
    string updateStatus=ReleaseChannel.NoChannel;
    FormWindowState prior;
    DateTime lastIssue = DateTime.MinValue;
    Label message;
    Button retry;
    [STAThread]
    public static void Main(string[] args) {
        if(args.Length==1&&args[0]=="--update-self-test"){
            Environment.ExitCode=ReleaseChannel.Test(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,@"..\tests\v2"));return;
        }
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        var app = new RiftlineWindow(args.Length==1 && args[0]=="--self-test");
        Application.Run(app);
    }
    public RiftlineWindow(bool test) {
        check=test;
        string path=Path.Combine(root,"断层行动.html");
        if(!File.Exists(path)) path=Path.GetFullPath(Path.Combine(root,"..","断层行动.html"));
        document=new Uri(path).AbsoluteUri;
        profile=check?Path.GetFullPath(Path.Combine(root,@"..\tests\stability\wv-profile")):
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Riftline","WebView2");
        Text="断层行动  /  RIFTLINE";
        StartPosition=FormStartPosition.CenterScreen;BackColor=Color.FromArgb(13,23,27);
        MinimumSize=new Size(960,600);ClientSize=new Size(1280,720);
        if(test){ShowInTaskbar=false;Opacity=0;StartPosition=FormStartPosition.Manual;Location=new Point(-32000,-32000);}
        else WindowState=FormWindowState.Maximized;
        message=new Label{Text="正在载入断层行动…",Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,
            Font=new Font("Microsoft YaHei UI",13),ForeColor=Color.White};
        retry=new Button{Text="重新载入",Dock=DockStyle.Bottom,Height=48,Visible=false};
        retry.Click+=async delegate{await Boot();};
        Controls.Add(message);Controls.Add(retry);
        Shown+=async delegate{
            if(!check){
                message.Text="正在检查游戏版本…";
                await UpdateGame(false);
            }
            await Boot();
        };
    }
    async Task UpdateGame(bool manual){
        if(closing||checking||battle||check)return;
        checking=true;
        try {
            var path=new Uri(document).LocalPath;
            updateStatus=await Task.Run(()=>ReleaseChannel.Check(root,path));
            if(closing)return;
            if(manual&&view!=null&&ready){
                if(updateStatus.StartsWith("已安装")&&!battle){await Boot();return;}
                view.CoreWebView2.PostWebMessageAsString("update:"+updateStatus);
            }
        }catch(Exception ex){Log("update "+ex.GetType().Name);}
        finally {checking=false;}
    }
    void Log(string note) {
        try {
            string dir=check?Path.GetFullPath(Path.Combine(root,@"..\tests\stability")):Path.GetDirectoryName(profile);
            Directory.CreateDirectory(dir);
            File.AppendAllText(Path.Combine(dir,check?"host-check.txt":"game-host.log"),DateTime.Now.ToString("s")+" "+note+Environment.NewLine);
        }catch{}
    }
    void ToggleFull(bool state){
        if(check||state==full)return;
        full=state;
        if(state){
            prior=WindowState;
            WindowState=FormWindowState.Normal;
            FormBorderStyle=FormBorderStyle.None;
            Bounds=Screen.FromControl(this).Bounds;
        }else{
            FormBorderStyle=FormBorderStyle.Sizable;
            WindowState=prior;
        }
    }
    async Task Boot(){
        if(rebuilding||closing)return;
        rebuilding=true;ready=false;battle=false;
        if(view!=null){Controls.Remove(view);view.Dispose();view=null;}
        message.Visible=true;retry.Visible=false;message.Text="正在载入断层行动…";
        try {
            if(!File.Exists(new Uri(document).LocalPath))throw new FileNotFoundException();
            var web=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor,AllowExternalDrop=false};
            view=web;Controls.Add(web);web.BringToFront();
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            await web.EnsureCoreWebView2Async(env);
            if(closing||web!=view)return;
            var core=web.CoreWebView2;var pref=core.Settings;
            pref.AreBrowserAcceleratorKeysEnabled=false;
            pref.AreDefaultContextMenusEnabled=false;
            pref.IsZoomControlEnabled=false;
            pref.IsPinchZoomEnabled=false;
            pref.IsSwipeNavigationEnabled=false;
            pref.AreHostObjectsAllowed=false;
            pref.IsStatusBarEnabled=false;
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            core.NavigationStarting+=(s,e)=>{
                if(ready||!new Uri(e.Uri).Equals(new Uri(document)))e.Cancel=true;
            };
            core.ContainsFullScreenElementChanged+=delegate{ToggleFull(core.ContainsFullScreenElement);};
            core.WebMessageReceived+=(s,e)=>{
                if(web!=view||!new Uri(e.Source).Equals(new Uri(document)))return;
                try {
                    string text=e.TryGetWebMessageAsString();
                    if(text=="battle")battle=true;
                    if(text=="lobby")battle=false;
                    if(text=="window-mode")ToggleFull(!full);
                    if(text=="check-updates"&&!battle)BeginInvoke(new Action(async delegate{await UpdateGame(true);}));
                    if(text=="update-status")core.PostWebMessageAsString("update:"+updateStatus);
                    if(text=="exit-confirmed"&&!check){closing=true;BeginInvoke(new Action(Close));}
                }catch{}
            };
            core.ProcessFailed+=(s,e)=>{
                if(web!=view||closing)return;
                Log("WebView2 "+e.ProcessFailedKind+" "+e.Reason);
                if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited||
                   e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited){
                    BeginInvoke(new Action(async delegate{
                        if(web!=view||closing)return;
                        if((DateTime.Now-lastIssue).TotalSeconds<45){Fail("图形进程多次中断，请稍后重试。");return;}
                        lastIssue=DateTime.Now;
                        await Boot();
                    }));
                }
            };
            core.NavigationCompleted+=async (s,e)=>{
                if(web!=view||closing||ready)return;
                if(!e.IsSuccess){Fail("无法读取游戏文件。");return;}
                ready=true;message.Visible=false;if(!check&&ContainsFocus)web.Focus();
                core.PostWebMessageAsString("update:"+updateStatus);
                if(check)await Verify(core);
            };
            if(check)await core.AddScriptToExecuteOnDocumentCreatedAsync("window.__RIFTLINE_NO_CAPTURE__=true;");
            core.Navigate(document);
        }catch(Exception ex){
            Log(ex.GetType().Name+" "+ex.HResult);
            Fail(ex is FileNotFoundException?"找不到断层行动.html 或运行库，请完整解压游戏包。":"无法启动 WebView2，请使用 HTML 版本。");
        }finally{rebuilding=false;}
    }
    void Fail(string text){
        if(check){EndTest(false,text);return;}
        battle=false;if(view!=null)view.Visible=false;
        message.Text=text;message.Visible=true;retry.Visible=true;
    }
    async Task Verify(CoreWebView2 core){
        try {
            if(core.Settings.AreBrowserAcceleratorKeysEnabled)throw new Exception("accelerators on");
            await core.ExecuteScriptAsync("document.querySelector('[data-act=mode][data-val=\"3\"]').click();document.querySelector('[data-act=play]').click()");
            for(int i=0;i<180;i++){
                await Task.Delay(400);
                string ok=await core.ExecuteScriptAsync("!document.getElementById('hud').hidden && !document.getElementById('world').getContext('webgl2').isContextLost()");
                if(ok!="true"||!battle)continue;
                await core.ExecuteScriptAsync("dispatchEvent(new Event('resize'));document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',ctrlKey:true}));document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));");
                await Task.Delay(650);
                string alive=await core.ExecuteScriptAsync("!document.getElementById('hud').hidden && !document.getElementById('world').getContext('webgl2').isContextLost()");
                EndTest(alive=="true"&&battle,"accelerators disabled / training WebGL "+alive);return;
            }
            EndTest(false,"startup timeout");
        }catch(Exception ex){EndTest(false,ex.GetType().Name);}
    }
    void EndTest(bool ok,string detail){
        Log((ok?"PASS ":"FAIL ")+detail);
        Environment.ExitCode=ok?0:1;closing=true;BeginInvoke(new Action(Close));
    }
    protected override void OnFormClosing(FormClosingEventArgs e){
        if(!closing&&battle&&!check&&e.CloseReason==CloseReason.UserClosing){
            var choice=MessageBox.Show(this,"本局尚未结束，确定退出游戏吗？","断层行动",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2);
            if(choice!=DialogResult.Yes){e.Cancel=true;return;}
        }
        closing=true;base.OnFormClosing(e);
    }
}
