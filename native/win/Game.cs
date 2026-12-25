using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class Game : Form {
    const string Origin="https://racing.qinling.invalid/index.html";
    public static readonly string Data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"QinlingRacing");
    readonly WebView2 web=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    Room room;
    int generation;
    bool updating;
    public sealed class Cmd {
        public string op,ip,data,url,hash,tag;
        public int id,gen;
    }
    [STAThread] static void Main(){
        System.Net.ServicePointManager.SecurityProtocol=System.Net.SecurityProtocolType.Tls12;
        if(Updater.LaunchLatest())return;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Game());
    }
    Game(){
        Text="秦岭竞速  /  Qinling Racing";BackColor=Color.FromArgb(15,24,32);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        ClientSize=new Size(1280,780);MinimumSize=new Size(740,450);
        WindowState=FormWindowState.Maximized;web.Dock=DockStyle.Fill;
        web.DefaultBackgroundColor=BackColor;Controls.Add(web);
        FormClosed+=delegate{if(room!=null)room.Stop();};
        Shown+=async delegate{
            try{
                var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Data,"Profile"));
                await web.EnsureCoreWebView2Async(env);
                var core=web.CoreWebView2;
                core.Settings.AreDevToolsEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;
                core.Settings.IsZoomControlEnabled=false;core.Settings.IsStatusBarEnabled=false;
                await core.AddScriptToExecuteOnDocumentCreatedAsync("window.qinlingBase='"+Updater.Baseline+"';");
                var game=await System.Threading.Tasks.Task.Run(()=>Updater.Content());
                core.SetVirtualHostNameToFolderMapping("racing.qinling.invalid",game,CoreWebView2HostResourceAccessKind.Deny);
                core.NavigationStarting+=(o,e)=>{
                    e.Cancel=e.Uri!=Origin;
                    if(!e.Cancel&&room!=null)room.Stop();
                };
                core.NewWindowRequested+=(o,e)=>{e.Handled=true;
                    if(e.IsUserInitiated&&e.Uri.StartsWith("https://",StringComparison.OrdinalIgnoreCase))
                        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(e.Uri){UseShellExecute=true});
                };
                core.ContainsFullScreenElementChanged+=delegate{
                    WindowState=FormWindowState.Normal;
                    FormBorderStyle=core.ContainsFullScreenElement?FormBorderStyle.None:FormBorderStyle.Sizable;
                    WindowState=FormWindowState.Maximized;
                };
                core.WebMessageReceived+=(o,e)=>{
                    if(e.Source!=Origin)return;
                    try{HandleCommand(json.Deserialize<Cmd>(e.TryGetWebMessageAsString()));}catch{}
                };
                core.Navigate(Origin);
            }catch(Exception ex){
                MessageBox.Show("请安装或更新 Microsoft Edge WebView2 Runtime。\n"+ex.Message,Text);
                Close();
            }
        };
    }
    void Post(object msg){
        if(IsDisposed||Disposing||!IsHandleCreated)return;
        try{BeginInvoke((Action)delegate{
            if(!IsDisposed&&web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsString(json.Serialize(msg));
        });}catch(InvalidOperationException){}
    }
    async void HandleCommand(Cmd c){
        if((c.op=="update"||c.op=="delta")&&!updating){
            updating=true;
            try{
                if(await Updater.Install(c.url,c.hash,c.tag,c.op=="delta",(message,done,total)=>Post(new {type="progress",message,done,total}))){Close();return;}
                Post(new {type="update",message="已取消更新。"});
            }catch(Exception e){Post(new {type="update",message="更新未应用。"+e.Message});}
            finally{updating=false;}
            return;
        }
        if(c.op=="host"||c.op=="join"){
            if(room!=null)room.Stop();
            generation=c.gen;
            room=new Room((kind,id,value)=>Post(new {type=kind,id,gen=c.gen,data=value,addresses=value.Split(new[]{','},StringSplitOptions.RemoveEmptyEntries)}));
            room.Open(c.op=="host"?null:c.ip);
        }else if(generation==c.gen&&room!=null){
            if(c.op=="stop")room.Stop();
            if(c.op=="send")room.Send(c.id,c.data);
            if(c.op=="drop")room.Drop(c.id);
        }
    }
}
