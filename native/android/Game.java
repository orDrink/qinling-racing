package games.qinling.racing;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.*;
import android.webkit.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;

public final class Game extends Activity {
    private static final String GAME="https://racing.qinling.invalid/index.html";
    private WebView web;
    private String baseTag;
    private volatile Patch content;
    private File packet;
    private Patch decode(File file,String expected) throws Exception {
        if(file.length()>16000000)throw new IOException();
        PackageInfo installed=getPackageManager().getPackageInfo(getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
        byte[] der=installed.signingInfo.getApkContentsSigners()[0].toByteArray();
        java.security.cert.Certificate cert=java.security.cert.CertificateFactory.getInstance("X.509")
            .generateCertificate(new ByteArrayInputStream(der));
        try(DataInputStream input=new DataInputStream(getAssets().open("index.html"))){
            byte[] original=new byte[input.available()];
            input.readFully(original);
            return new Patch(java.nio.file.Files.readAllBytes(file.toPath()),original,cert,baseTag,expected);
        }
    }
    private Room room;
    private int gen;
    private volatile boolean updating;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web=new WebView(this);
        web.setBackgroundColor(0xff101821);
        setContentView(web);
        WebSettings s=web.getSettings();
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                String url=r.getUrl().toString();
                if(GAME.equals(url)){
                    try{return new WebResourceResponse("text/html","UTF-8",content==null?getAssets().open("index.html"):new ByteArrayInputStream(content.html));}
                    catch(IOException ex){return new WebResourceResponse("text/plain","UTF-8",null);}
                }
                String prefix="https://racing.qinling.invalid/";
                if(!r.isForMainFrame()&&url.startsWith(prefix)&&url.substring(prefix.length()).matches("[a-z]+[.]qmap")){
                    try{return new WebResourceResponse("application/octet-stream",null,getAssets().open(url.substring(prefix.length())));}
                    catch(IOException ex){return new WebResourceResponse("text/plain","UTF-8",null);}
                }
                if(!r.isForMainFrame()&&url.startsWith("https://api.github.com/repos/"))return null;
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
                if(req.hasGesture()&&"https".equals(req.getUrl().getScheme())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,req.getUrl()));}catch(Exception ignored){}
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(),"Qinling");
        try{baseTag="v"+getPackageManager().getPackageInfo(getPackageName(),0).versionName;}
        catch(PackageManager.NameNotFoundException e){throw new IllegalStateException(e);}
        packet=new File(getNoBackupFilesDir(),baseTag+".qpatch");
        if(!packet.isFile())web.loadUrl(GAME);
        else new Thread(()->{
            try{content=decode(packet,null);}catch(Exception ignored){content=null;}
            runOnUiThread(()->{if(!isDestroyed())web.loadUrl(GAME);});
        }).start();
    }
    private void post(JSONObject obj){
        runOnUiThread(()->{
            if(!isDestroyed()&&GAME.equals(web.getUrl()))web.evaluateJavascript("window.qinlingReceive&&window.qinlingReceive("+JSONObject.quote(obj.toString())+")",null);
        });
    }
    private void notifyGame(String type,String message){
        try{post(new JSONObject().put("type",type).put("message",message));}catch(Exception ignored){}
    }
    private final class Bridge{
        @JavascriptInterface public String baseVersion(){return baseTag;}
        @JavascriptInterface public void post(String data){
            if(data.length()>6000)return;
            try{
                JSONObject c=new JSONObject(data);
                String op=c.optString("op");
                int g=c.optInt("gen"),id=c.optInt("id");
                if(op.equals("exit")){runOnUiThread(()->finish());return;}
                if(op.equals("copy")){
                    runOnUiThread(()->((ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("秦岭竞速",c.optString("data"))));
                    return;
                }
                if(op.equals("update")||op.equals("delta")){
                    runOnUiThread(()->confirmUpdate(c.optString("url"),c.optString("hash"),c.optString("tag"),op.equals("delta")));return;
                }
                if(op.equals("host")||op.equals("join")){
                    if(room!=null)room.stop();
                    gen=g;room=new Room((type,p,value)->{
                        try{
                            JSONObject e=new JSONObject().put("gen",g).put("type",type).put("id",p).put("data",value);
                            if(type.equals("listen"))e.put("addresses",new JSONArray(value.isEmpty()?new String[0]:value.split(",")));
                            Game.this.post(e);
                        }catch(Exception ignored){}
                    });
                    room.open(op.equals("host")?null:c.getString("ip"));
                }else if(room!=null&&gen==g){
                    if(op.equals("send"))room.send(id,c.getString("data"));
                    if(op.equals("drop"))room.drop(id);
                    if(op.equals("stop"))room.stop();
                }
            }catch(Exception ignored){}
        }
    }
    private void endUpdate(String msg){updating=false;notifyGame("update",msg);}
    private void confirmUpdate(String url,String hash,String tag,boolean delta){
        if(updating)return;
        String name=delta?"Qinling-Android-"+baseTag+".qpatch":"Qinling-Android.apk";
        try{
            if(Patch.version(tag)<=Patch.version(content==null?baseTag:content.tag))throw new IOException();
        }catch(IOException e){endUpdate("版本无效。");return;}
        if(!url.matches("https://github\\.com/[A-Za-z0-9-]+/[A-Za-z0-9._-]+/releases/download/"+java.util.regex.Pattern.quote(tag+"/"+name))||!hash.matches("[0-9a-fA-F]{64}")){
            endUpdate("下载地址或校验值无效。");return;
        }
        updating=true;
        new AlertDialog.Builder(this).setTitle("下载并更新 "+tag+"？").setMessage(url)
            .setNegativeButton("取消",(d,i)->endUpdate("已取消。"))
            .setOnCancelListener(d->endUpdate("已取消。"))
            .setPositiveButton("确认下载",(d,i)->new Thread(()->download(url,hash,tag,delta)).start()).show();
    }
    @SuppressWarnings("deprecation")
    private void progress(String message,long done,long total){
        try{post(new JSONObject().put("type","progress").put("message",message).put("done",done).put("total",total));}catch(Exception ignored){}
    }
    @SuppressWarnings("deprecation")
    private void download(String url,String hash,String tag,boolean delta){
        File file=new File(getCacheDir(),delta?"content.tmp":"release.apk");Uri dest=null;
        try{
            MessageDigest sha=MessageDigest.getInstance("SHA-256");
            byte[] buf=new byte[65536];int n,total=0;
            for(int attempt=0;;attempt++){
                progress(attempt==0?"正在连接 GitHub":"连接中断，正在重新下载",0,0);
                HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();
                conn.setConnectTimeout(20000);conn.setReadTimeout(30000);
                conn.setRequestProperty("User-Agent","QinlingRacing/1");
                conn.setRequestProperty("Accept-Encoding","identity");
                total=0;sha.reset();
                try(InputStream in=conn.getInputStream();OutputStream out=new FileOutputStream(file)){
                    long length=conn.getContentLengthLong(),last=0;
                    if(!"https".equals(conn.getURL().getProtocol())||length>82000000)throw new IOException();
                    while((n=in.read(buf))!=-1){
                        total+=n;if(total>82000000)throw new IOException();
                        sha.update(buf,0,n);out.write(buf,0,n);
                        long now=android.os.SystemClock.elapsedRealtime();
                        if(now-last>=180){progress("正在下载",total,length);last=now;}
                    }
                    if(length>0&&total!=length)throw new IOException();
                    break;
                }catch(IOException e){
                    if(attempt>0)throw e;
                    Thread.sleep(1250);
                }finally{conn.disconnect();}
            }
            progress("正在校验安装包",total,total);
            StringBuilder actual=new StringBuilder();
            for(byte b:sha.digest())actual.append(String.format(Locale.US,"%02x",b&255));
            if(!actual.toString().equalsIgnoreCase(hash))throw new IOException("checksum");
            if(delta){
                decode(file,tag);
                java.nio.file.Files.move(file.toPath(),packet.toPath(),java.nio.file.StandardCopyOption.ATOMIC_MOVE,
                    java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                runOnUiThread(()->{if(!isDestroyed())recreate();});
                return;
            }
            PackageManager pm=getPackageManager();
            PackageInfo next=pm.getPackageArchiveInfo(file.getAbsolutePath(),PackageManager.GET_SIGNING_CERTIFICATES);
            PackageInfo installed=pm.getPackageInfo(getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
            if(next==null||!getPackageName().equals(next.packageName)||next.getLongVersionCode()<=installed.getLongVersionCode()
              ||!Arrays.equals(next.signingInfo.getApkContentsSigners(),installed.signingInfo.getApkContentsSigners())){
                endUpdate("安装包签名、包名或版本不匹配。");return;
            }
            ContentResolver resolver=getContentResolver();
            String mime="application/vnd.android.package-archive";
            ContentValues values=new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME,"Qinling-"+tag+".apk");
            values.put(MediaStore.Downloads.MIME_TYPE,mime);
            values.put(MediaStore.Downloads.IS_PENDING,1);
            dest=resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
            try(InputStream in=new FileInputStream(file);OutputStream out=resolver.openOutputStream(dest)){
                while((n=in.read(buf))!=-1)out.write(buf,0,n);
            }
            values.clear();values.put(MediaStore.Downloads.IS_PENDING,0);resolver.update(dest,values,null,null);
            final Uri apk=dest;dest=null;
            runOnUiThread(()->{
                endUpdate("已校验并保存到下载目录。请按系统提示安装。");
                try{startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(apk,mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));}
                catch(Exception ignored){}
            });
        }catch(Exception ex){
            if(dest!=null)try{getContentResolver().delete(dest,null,null);}catch(Exception ignored){}
            endUpdate(("checksum".equals(ex.getMessage())?"文件校验失败":ex instanceof java.net.SocketTimeoutException?"连接超时":"下载或保存失败")+"，已保留当前版本。");
        }finally{file.delete();}
    }
    @Override public void onWindowFocusChanged(boolean focus){
        super.onWindowFocusChanged(focus);
        if(focus)getWindow().getDecorView().setSystemUiVisibility(5894);
    }
    @Override public void onBackPressed(){notifyGame("back","");}
    @Override protected void onPause(){web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){if(room!=null)room.stop();web.destroy();super.onDestroy();}
}
