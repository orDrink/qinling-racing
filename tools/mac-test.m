#import "../native/mac/Patch.h"
#include <assert.h>
#include <stdio.h>
int main(int argc, char **argv) {
    @autoreleasepool {
        NSString *dir=[NSString stringWithUTF8String:argv[1]];
        NSData *(^readFile)(NSString *)=^NSData *(NSString *file){
            return [NSData dataWithContentsOfFile:[dir stringByAppendingPathComponent:file]];
        };
        NSData *a=readFile(@"before"), *b=readFile(@"after"), *cert=readFile(@"test.cer");
        NSMutableData *patch=[readFile(@"wire") mutableCopy];
        assert(a && b && cert && patch);
        NSString *tag=nil;
        assert([QRApply(patch,a,@"v2.7.0",nil,cert,&tag) isEqual:b]);
        assert([tag isEqual:@"v2.8.0"]);
        assert(!QRNewer(@"v3.0.0",@"v2.7.0"));
        assert(!QRApply(patch,b,@"v2.7.0",nil,cert,NULL));
        assert(!QRApply(patch,a,@"v2.7.0",@"v2.9.0",cert,NULL));
        ((uint8_t *)patch.mutableBytes)[9]^=1;
        assert(!QRApply(patch,a,@"v2.7.0",nil,cert,NULL));
        puts("Verified signed Mac patch and rejection cases");
    }
    return 0;
}
