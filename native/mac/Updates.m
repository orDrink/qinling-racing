#import "Updates.h"
#import "Patch.h"
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

static NSData *Read(NSURL *url, NSUInteger max) {
    NSNumber *size=nil;
    if (!url || ![url getResourceValue:&size forKey:NSURLFileSizeKey error:nil] ||
        !size.unsignedLongLongValue || size.unsignedLongLongValue>max) return nil;
    return [NSData dataWithContentsOfURL:url options:NSDataReadingMappedIfSafe error:nil];
}
static NSURL *Resource(NSString *name) {
    return [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:name];
}
static BOOL Save(NSData *data, NSURL *url) {
    return [data writeToURL:url options:NSDataWritingAtomic error:nil];
}
static BOOL Confirm(NSString *title, NSString *text, NSString *button) {
    NSAlert *alert=[NSAlert new];
    alert.messageText=title;
    alert.informativeText=text;
    [alert addButtonWithTitle:button];
    [alert addButtonWithTitle:@"取消"];
    return [alert runModal]==NSAlertFirstButtonReturn;
}

@implementation QRUpdates {
    NSURL *_factory, *_folder, *_update;
    NSString *_base, *_active;
    BOOL _busy;
}
@synthesize base=_base, active=_active;

// The small app carries only new bytes and an index into the previous Mac
// releases. Never write into a signed .app or overwrite the user's old copy.
- (BOOL)bootstrap:(BOOL)smoke hash:(NSString *)digest {
    _factory=[_folder URLByAppendingPathComponent:@"factory.html"];
    if ([QRHash(Read(_factory,50000000)) isEqual:digest]) return YES;
    NSData *json=Read(Resource(@"legacy.json"),100000);
    NSDictionary *table=json?[NSJSONSerialization JSONObjectWithData:json options:0 error:nil]:nil;
    if (![table isKindOfClass:NSDictionary.class]) return NO;
    NSURL *donor=[NSURL fileURLWithPath:@"/Applications/Qinling Racing.app/Contents/Resources/index.html"];
    if (smoke) {
        NSString *path=NSProcessInfo.processInfo.environment[@"QR_DONOR"];
        if (!path) return NO;
        donor=[NSURL fileURLWithPath:path];
    }
    while (YES) {
        @autoreleasepool {
            NSData *page=Read(donor,50000000);
            NSArray *offsets=page?table[QRHash(page)]:nil;
            if ([offsets isKindOfClass:NSArray.class]) {
                NSData *seed=Read(Resource(@"upgrade.gz"),16000000);
                NSData *data=QRRestore(seed,page,offsets,[NSBundle.mainBundle.infoDictionary[@"QRSize"] unsignedIntegerValue],digest);
                return data && Save(data,_factory);
            }
        }
        if (smoke) return NO;
        NSOpenPanel *dialog=NSOpenPanel.openPanel;
        dialog.message=@"请选择原有的秦岭竞速 Mac 应用（v2.4.0、v2.5.0、v2.6.0 或 v2.6.1）。没有兼容版本时，请下载安装完整包。";
        dialog.allowedContentTypes=@[UTTypeApplicationBundle];
        dialog.canChooseDirectories=NO;
        if ([dialog runModal]!=NSModalResponseOK) return NO;
        donor=[dialog.URL URLByAppendingPathComponent:@"Contents/Resources/index.html"];
    }
}

- (NSURL *)verified:(NSData *)bytes tag:(NSString *)tag install:(BOOL)install {
    NSString *target=nil;
    NSData *page=QRApply(bytes,Read(_factory,50000000),_base,tag,Read(Resource(@"release.cer"),8192),&target);
    if (!page || (install && !QRNewer(target,_active))) return nil;
    NSURL *entry=[_folder URLByAppendingPathComponent:[target stringByAppendingString:@".html"]];
    if (![QRHash(Read(entry,50000000)) isEqual:QRHash(page)] && !Save(page,entry)) return nil;
    // Publish only after hashing the new page. On the next launch the patch
    // is reverified before any cached HTML can become executable.
    if (install && !Save(bytes,_update)) return nil;
    _active=target;
    return entry;
}

- (NSURL *)entryForSmokeTest:(BOOL)smoke {
    NSFileManager *fm=NSFileManager.defaultManager;
    NSURL *root=[fm URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
    if (smoke) root=[NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:NSUUID.UUID.UUIDString]];
    NSDictionary *info=NSBundle.mainBundle.infoDictionary;
    NSString *hash=info[@"QRDigest"];
    _base=[@"v" stringByAppendingString:info[@"CFBundleShortVersionString"]];
    _active=_base;
    _folder=[[root URLByAppendingPathComponent:NSBundle.mainBundle.bundleIdentifier] URLByAppendingPathComponent:hash];
    if (![fm createDirectoryAtURL:_folder withIntermediateDirectories:YES attributes:nil error:nil]) return nil;
    _factory=[NSBundle.mainBundle URLForResource:@"index" withExtension:@"html"];
    if (!_factory && ![self bootstrap:smoke hash:hash]) return nil;
    if (![QRHash(Read(_factory,50000000)) isEqual:hash]) return nil;
    _update=[_folder URLByAppendingPathComponent:@"current.qpatch"];
    NSData *bytes=Read(_update,16000000);
    return bytes?([self verified:bytes tag:nil install:NO]?:_factory):_factory;
}

- (void)finish:(NSData *)data tag:(NSString *)tag {
    NSURL *entry=data?[self verified:data tag:tag install:YES]:nil;
    _busy=NO;
    if (!entry) {
        self.notify(@"更新失败。请检查网络、补丁来源和安装版本，当前游戏保持不变。",NO);
        return;
    }
    self.notify(@"更新已验证，正在启动游戏。",NO);
    self.reload(entry);
}

- (void)download:(NSDictionary *)request {
    if (_busy) return;
    NSString *tag=request[@"tag"], *hash=request[@"hash"];
    NSString *link=[NSString stringWithFormat:@"https://github.com/orDrink/qinling-racing/releases/download/%@/Qinling-macOS-%@.qpatch",tag,_base];
    if (!QRNewer(tag,_active) || ![hash isKindOfClass:NSString.class] || hash.length!=64 ||
        ![link isEqual:request[@"url"]]) {
        self.notify(@"补丁与当前安装版本不匹配，请使用官方更新源。",NO);return;
    }
    if (!Confirm(@"增量更新秦岭竞速",[NSString stringWithFormat:@"将从 GitHub 下载 %@ 补丁。验证通过后游戏会重新载入，未结束的比赛将退出。",tag],@"下载并更新")) {
        self.notify(@"已取消更新。",NO);return;
    }
    _busy=YES;
    self.notify(@"正在下载并验证签名…",YES);
    NSURLSessionDownloadTask *task=[NSURLSession.sharedSession downloadTaskWithURL:[NSURL URLWithString:link]
        completionHandler:^(NSURL *url, NSURLResponse *response, NSError *error) {
            NSData *data=nil;
            if (!error && ((NSHTTPURLResponse *)response).statusCode==200 && [response.URL.scheme isEqual:@"https"]) {
                NSData *bytes=Read(url,16000000);
                if ([QRHash(bytes) caseInsensitiveCompare:hash]==NSOrderedSame) data=bytes;
            }
            dispatch_async(dispatch_get_main_queue(), ^{ [self finish:data tag:tag]; });
        }];
    [task resume];
}

- (void)importPatch:(id)sender {
    if (_busy) return;
    NSOpenPanel *dialog=NSOpenPanel.openPanel;
    dialog.message=[NSString stringWithFormat:@"导入基于 %@ 的 macOS 增量包。验证通过后将重新载入游戏。",_base];
    dialog.allowedContentTypes=@[[UTType typeWithFilenameExtension:@"qpatch"]];
    if ([dialog runModal]==NSModalResponseOK) [self finish:Read(dialog.URL,16000000) tag:nil];
}

- (void)restore:(id)sender {
    if (_busy || [_active isEqual:_base] || !Confirm(@"恢复安装版本", @"停用增量更新并重新载入游戏。个人成绩和设置会保留。",@"恢复")) return;
    if (![NSFileManager.defaultManager removeItemAtURL:_update error:nil]) {
        self.notify(@"无法停用补丁，请检查文件权限。",NO);return;
    }
    _active=_base;
    self.reload(_factory);
}
@end
