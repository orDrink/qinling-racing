#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>
#import "Updates.h"
#import <dispatch/dispatch.h>
#include <stdio.h>
#include <stdlib.h>

static NSMenu *Submenu(NSMenu *bar, NSString *title) {
    NSMenuItem *item = [bar addItemWithTitle:title action:NULL keyEquivalent:@""];
    item.submenu = [[NSMenu alloc] initWithTitle:title];
    return item.submenu;
}

static NSMenuItem *Command(NSMenu *menu, NSString *title, SEL action, NSString *key, id target) {
    NSMenuItem *item = [menu addItemWithTitle:title action:action keyEquivalent:key];
    item.target = target;
    return item;
}

// Use an isolated content world for the one native control. Leave gameplay,
// keyboard events, pointer capture, and localStorage in the original page.
static NSString *const WindowControls =
    @"const toggle=()=>window.webkit.messageHandlers.windowMode.postMessage('toggle');"
     "addEventListener('click',e=>{"
       "if(!e.isTrusted||!e.target.closest?.('button.full'))return;"
       "e.preventDefault();e.stopImmediatePropagation();toggle()"
     "},true);"
     "addEventListener('keydown',e=>{"
       "if(e.isTrusted&&e.key==='F11'&&!e.repeat){e.preventDefault();toggle()}"
     "},true);";

// The game unhides #home only after the first scene has actually rendered.
static NSString *const StartupProbe =
    @"(()=>{"
       "const el=id=>document.getElementById(id);"
       "if(document.readyState!=='complete')return 'pending';"
       "if(!el('home')||!el('load')||!el('screen'))return 'Missing game shell';"
       "if(!el('reload').hidden)return window.startupErrors.join(' | ')||el('loadStep').textContent||'Game startup failed';"
       "if(el('home').hidden||!el('load').hidden)return 'pending';"
       "if(typeof el('route').onclick!=='function')return 'Controls not installed';"
       "const gl=el('screen').getContext('webgl2');"
       "if(!gl||gl.isContextLost()||!gl.drawingBufferWidth||!gl.drawingBufferHeight)"
         "return 'WebGL 2 unavailable';"
       "const key='qinling.smoke.'+Date.now();"
       "localStorage.setItem(key,'ok');"
       "const result=localStorage.getItem(key);localStorage.removeItem(key);"
       "return result==='ok'?'ready':'Storage unavailable';"
     "})()";

@interface GameApp : NSObject <NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate,
                              WKUIDelegate, WKScriptMessageHandler>
@property (nonatomic, strong) NSWindow *window;
@property (nonatomic, strong) WKWebView *web;
@property (nonatomic, strong) NSURL *entry;
@property (nonatomic, strong) QRUpdates *updates;
@property (nonatomic, strong) NSMenuItem *fullScreenItem;
@property (nonatomic) BOOL smoke;
@end

@implementation GameApp

- (void)installMenus {
    NSMenu *bar = [[NSMenu alloc] init];
    NSMenu *app = Submenu(bar, @"秦岭竞速");
    Command(app, @"关于秦岭竞速", @selector(orderFrontStandardAboutPanel:), @"", NSApp);
    Command(app, @"导入增量更新…", @selector(importPatch:), @"", self.updates);
    Command(app, @"恢复安装版本…", @selector(restore:), @"", self.updates);
    [app addItem:NSMenuItem.separatorItem];
    Command(app, @"隐藏秦岭竞速", @selector(hide:), @"h", NSApp);
    Command(app, @"隐藏其他", @selector(hideOtherApplications:), @"h", NSApp)
        .keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    Command(app, @"显示全部", @selector(unhideAllApplications:), @"", NSApp);
    [app addItem:NSMenuItem.separatorItem];
    Command(app, @"退出秦岭竞速", @selector(terminate:), @"q", NSApp);

    NSMenu *edit = Submenu(bar, @"编辑");
    Command(edit, @"剪切", @selector(cut:), @"x", nil);
    Command(edit, @"复制", @selector(copy:), @"c", nil);
    Command(edit, @"粘贴", @selector(paste:), @"v", nil);
    Command(edit, @"全选", @selector(selectAll:), @"a", nil);

    NSMenu *view = Submenu(bar, @"显示");
    Command(view, @"重新载入游戏", @selector(loadGame:), @"r", self);
    self.fullScreenItem = Command(view, @"进入全屏幕", @selector(toggleFullScreen:), @"f", self.window);
    self.fullScreenItem.keyEquivalentModifierMask = NSEventModifierFlagControl | NSEventModifierFlagCommand;

    NSMenu *window = Submenu(bar, @"窗口");
    Command(window, @"最小化", @selector(performMiniaturize:), @"m", self.window);
    Command(window, @"缩放", @selector(performZoom:), @"", self.window);
    Command(window, @"关闭", @selector(performClose:), @"w", self.window);
    NSApp.mainMenu = bar;
    NSApp.windowsMenu = window;
}

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    self.smoke = [NSProcessInfo.processInfo.arguments containsObject:@"--smoke-test"];
    self.updates=[QRUpdates new];
    self.entry=[self.updates entryForSmokeTest:self.smoke];
    if (!self.entry) {
        if (self.smoke) { [self fail:@"Game reconstruction failed"]; return; }
        NSAlert *alert=[NSAlert new];
        alert.messageText=@"无法验证游戏资源";
        alert.informativeText=@"请保留旧版应用并重新启动升级包，或下载完整的 Mac 安装包。";
        [alert addButtonWithTitle:@"打开下载页"];
        [alert addButtonWithTitle:@"退出"];
        if ([alert runModal]==NSAlertFirstButtonReturn)
            [NSWorkspace.sharedWorkspace openURL:[NSURL URLWithString:@"https://github.com/orDrink/qinling-racing/releases/latest"]];
        [NSApp terminate:nil];return;
    }
    __weak GameApp *weakSelf=self;
    self.updates.reload=^(NSURL *url){
        weakSelf.entry=url;
        [weakSelf loadGame:nil];
    };
    self.updates.notify=^(NSString *text,BOOL progress){
        NSDictionary *obj=@{@"type":progress?@"progress":@"update",@"message":text};
        NSData *data=[NSJSONSerialization dataWithJSONObject:obj options:0 error:nil];
        NSString *json=[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        [weakSelf.web callAsyncJavaScript:@"window.qinlingReceive?.(packet)" arguments:@{@"packet":json}
            inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
    };
    NSRect desktop = NSScreen.mainScreen.visibleFrame;
    NSRect rect = NSMakeRect(0, 0, MIN(1440, desktop.size.width * 0.92),
                            MIN(900, desktop.size.height * 0.87));
    self.window = [[NSWindow alloc] initWithContentRect:rect
        styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                  NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
        backing:NSBackingStoreBuffered defer:NO];
    self.window.releasedWhenClosed = NO;
    self.window.title = @"秦岭竞速";
    self.window.delegate = self;
    self.window.contentMinSize = NSMakeSize(800, 480);
    self.window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
    self.window.backgroundColor = [NSColor colorWithSRGBRed:0.06 green:0.08 blue:0.1 alpha:1];
    [self.window center];
    if (!self.smoke) [self.window setFrameAutosaveName:@"QinlingGameWindow"];
    [self installMenus];

    WKWebViewConfiguration *config = [[WKWebViewConfiguration alloc] init];
    [config.userContentController addScriptMessageHandler:self name:@"qinlingUpdate"];
    NSString *base=[NSString stringWithFormat:@"window.qinlingBase='%@';",self.updates.base];
    [config.userContentController addUserScript:[[WKUserScript alloc]
        initWithSource:base injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    config.websiteDataStore = WKWebsiteDataStore.defaultDataStore;
    if (self.smoke) {
        NSString *trace = @"window.startupErrors=[];"
            "const recordFailure=e=>window.startupErrors.push((String(e)+' '+(e?.stack||'')).slice(0,1300));"
            "addEventListener('error',e=>recordFailure(e.error||e.message));"
            "addEventListener('unhandledrejection',e=>recordFailure(e.reason));"
            "const logError=console.error.bind(console);"
            "console.error=(...args)=>{args.forEach(recordFailure);logError(...args)};";
        [config.userContentController addUserScript:[[WKUserScript alloc]
            initWithSource:trace injectionTime:WKUserScriptInjectionTimeAtDocumentStart
            forMainFrameOnly:YES]];
    }
    WKContentWorld *world = WKContentWorld.defaultClientWorld;
    [config.userContentController addScriptMessageHandler:self contentWorld:world name:@"windowMode"];
    [config.userContentController addUserScript:[[WKUserScript alloc]
        initWithSource:WindowControls injectionTime:WKUserScriptInjectionTimeAtDocumentStart
        forMainFrameOnly:YES inContentWorld:world]];
    self.web = [[WKWebView alloc] initWithFrame:rect configuration:config];
    self.web.navigationDelegate = self;
    self.web.UIDelegate = self;
    self.web.allowsBackForwardNavigationGestures = NO;
    self.web.allowsMagnification = NO;
    self.window.contentView = self.web;
    self.window.initialFirstResponder = self.web;
    [self.window makeKeyAndOrderFront:nil];
    if (@available(macOS 14.0, *)) [NSApp activate];
    else [NSApp activateIgnoringOtherApps:YES];

    if (self.smoke) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 90 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            [self fail:@"Game startup timed out after 90 seconds"];
        });
    }
    [self loadGame:nil];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app {
    return YES;
}

- (void)loadGame:(id)sender {
    if (!self.entry || ![NSFileManager.defaultManager isReadableFileAtPath:self.entry.path]) {
        [self fail:@"无法读取应用资源中的 index.html。"];
        return;
    }
    [self.web loadFileURL:self.entry allowingReadAccessToURL:self.entry];
}

- (void)fail:(NSString *)message {
    if (self.smoke) {
        fprintf(stderr, "Qinling smoke test failed: %s\n", message.UTF8String);
        exit(EXIT_FAILURE);
    }
    if (self.window.attachedSheet) return;
    NSAlert *alert = [[NSAlert alloc] init];
    alert.messageText = @"无法启动秦岭竞速";
    alert.informativeText = message;
    [alert addButtonWithTitle:@"重新载入"];
    [alert addButtonWithTitle:@"退出"];
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse result) {
        if (result == NSAlertFirstButtonReturn) [self loadGame:nil];
        else [NSApp terminate:nil];
    }];
}

- (void)probeStartup {
    [self.web evaluateJavaScript:StartupProbe completionHandler:^(id result, NSError *error) {
        if (error) {
            [self fail:error.localizedDescription];
        } else if ([result isEqual:@"pending"]) {
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 350 * NSEC_PER_MSEC),
                           dispatch_get_main_queue(), ^{ [self probeStartup]; });
        } else if ([result isEqual:@"ready"]) {
            puts("Qinling smoke test passed: bundled game, controls, WebGL 2 and localStorage ready");
            exit(EXIT_SUCCESS);
        } else {
            [self fail:[result description] ?: @"No JavaScript result"];
        }
    }];
}

- (void)windowDidBecomeKey:(NSNotification *)notification {
    [self.window makeFirstResponder:self.web];
}

- (void)syncFullScreen {
    BOOL full = (self.window.styleMask & NSWindowStyleMaskFullScreen) != 0;
    self.fullScreenItem.title = full ? @"退出全屏幕" : @"进入全屏幕";
    NSString *icon = full ? @"M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"
                          : @"M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6";
    NSString *js = [NSString stringWithFormat:
        @"(()=>{const b=document.querySelector('button.full');if(!b)return;"
         "b.querySelector('svg path')?.setAttribute('d','%@');"
         "b.title='%@';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed','%@')})()",
         icon, self.fullScreenItem.title, full ? @"true" : @"false"];
    [self.web evaluateJavaScript:js completionHandler:nil];
}

- (void)windowDidEnterFullScreen:(NSNotification *)notification { [self syncFullScreen]; }
- (void)windowDidExitFullScreen:(NSNotification *)notification { [self syncFullScreen]; }

- (void)userContentController:(WKUserContentController *)controller
      didReceiveScriptMessage:(WKScriptMessage *)message {
    if ([message.name isEqual:@"qinlingUpdate"] && message.webView==self.web &&
        message.frameInfo.isMainFrame && [message.frameInfo.request.URL isEqual:self.entry] &&
        [message.body isKindOfClass:NSDictionary.class] && [message.body[@"op"] isEqual:@"delta"]) {
        [self.updates download:message.body];return;
    }
    if (message.webView == self.web && message.frameInfo.isMainFrame &&
        [message.frameInfo.request.URL isEqual:self.entry] && [message.body isEqual:@"toggle"]) {
        [self.window toggleFullScreen:nil];
    }
}

// Only the verified game document is loaded in the game view. Article links
// and the GitHub release button use the user's default browser.
- (void)openReference:(WKNavigationAction *)action {
    NSURL *url = action.request.URL;
    if (self.smoke || !action.sourceFrame.isMainFrame ||
        ![self.web.URL isEqual:self.entry] || ![url.scheme.lowercaseString isEqual:@"https"] ||
        url.user || url.password || url.port) return;
    NSString *host = url.host.lowercaseString;
    BOOL release = [host isEqual:@"github.com"] && [url.path hasSuffix:@"/releases/latest"];
    NSArray *sources = @[@"www.openstreetmap.org", @"registry.opendata.aws",
                         @"eslrb.slrbs.com", @"opendatacommons.org"];
    if (release || (action.navigationType == WKNavigationTypeLinkActivated &&
                    [sources containsObject:host])) {
        [NSWorkspace.sharedWorkspace openURL:url];
    }
}

- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action
        decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    BOOL local = action.targetFrame.isMainFrame && [action.request.URL isEqual:self.entry];
    if (!local && (!action.targetFrame || action.navigationType == WKNavigationTypeLinkActivated))
        [self openReference:action];
    decisionHandler(local ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (WKWebView *)webView:(WKWebView *)webView createWebViewWithConfiguration:(WKWebViewConfiguration *)config
        forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features {
    [self openReference:action];
    return nil;
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    [self.window makeFirstResponder:webView];
    [self syncFullScreen];
    if (self.smoke) [self probeStartup];
}

- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation
        withError:(NSError *)error {
    if (error.code != NSURLErrorCancelled) [self fail:error.localizedDescription];
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation
        withError:(NSError *)error {
    if (error.code != NSURLErrorCancelled) [self fail:error.localizedDescription];
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView {
    [self fail:@"游戏渲染进程已停止，请重新载入游戏。"];
}

@end

int main(void) {
    @autoreleasepool {
        // A CI check can validate or reconstruct a signed bundle without a
        // WindowServer. Only use isolated temporary storage in this mode.
        if ([NSProcessInfo.processInfo.arguments containsObject:@"--verify-resources"]) {
            QRUpdates *updates=[QRUpdates new];
            NSURL *file=[updates entryForSmokeTest:YES];
            if (!file) return EXIT_FAILURE;
            NSData *json=[NSJSONSerialization dataWithJSONObject:@{@"path":file.path,@"probe":StartupProbe}
                                                         options:0 error:nil];
            if (!json) return EXIT_FAILURE;
            fwrite(json.bytes,1,json.length,stdout);
            return EXIT_SUCCESS;
        }
        NSApplication *app = NSApplication.sharedApplication;
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        // NSApplication's delegate is weak.
        __attribute__((objc_precise_lifetime)) GameApp *delegate = [[GameApp alloc] init];
        app.delegate = delegate;
        [app run];
    }
    return EXIT_SUCCESS;
}
