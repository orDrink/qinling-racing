#import <Foundation/Foundation.h>

NSString *QRHash(NSData *data);
BOOL QRNewer(NSString *tag, NSString *base);
NSData *QRRestore(NSData *compressed, NSData *before, NSArray *offsets, NSUInteger length, NSString *sha);
NSData *QRApply(NSData *patch, NSData *factory, NSString *base, NSString *expected,
                NSData *certificate, NSString **target);
