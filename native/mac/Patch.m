#import "Patch.h"
#import <Security/Security.h>
#import <CommonCrypto/CommonDigest.h>
#include <arpa/inet.h>
#include <zlib.h>

static const NSUInteger MaxPage = 50000000, MaxPatch = 16000000;
NSString *QRHash(NSData *data) {
    if (!data || data.length > UINT32_MAX) return nil;
    unsigned char digest[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(data.bytes, (CC_LONG)data.length, digest);
    NSMutableString *hex = [NSMutableString stringWithCapacity:64];
    for (int i = 0; i < sizeof digest; i++) [hex appendFormat:@"%02x", digest[i]];
    return hex;
}

static NSInteger Version(NSString *s) {
    if (![s isKindOfClass:NSString.class] || s.length < 6 || s.length > 13 || ![s hasPrefix:@"v"]) return -1;
    NSArray *parts = [[s substringFromIndex:1] componentsSeparatedByString:@"."];
    if (parts.count != 3) return -1;
    NSInteger n = 0, max = 9999;
    for (NSString *v in parts) {
        NSInteger x = v.integerValue;
        if (x < 0 || x > max || ![v isEqualToString:@(x).stringValue]) return -1;
        n = n * 1000 + x;
        max = 999;
    }
    return n;
}
BOOL QRNewer(NSString *tag, NSString *base) {
    NSInteger a = Version(tag), b = Version(base);
    return b >= 0 && a > b && a / 1000000 == b / 1000000;
}

static int32_t Word(const uint8_t *p) {
    uint32_t raw;
    memcpy(&raw,p,4);
    return (int32_t)ntohl(raw);
}

// The bootstrap refers to slots in the legacy asset table. Signed updates
// use byte ranges in the original installation, never an earlier update.
NSData *QRRestore(NSData *compressed, NSData *before, NSArray *offsets, NSUInteger length, NSString *sha) {
    if (!compressed.length || compressed.length > MaxPatch || !before.length ||
        before.length > MaxPage || length == 0 || length > MaxPage) return nil;
    NSMutableData *ops = [NSMutableData dataWithLength:length + 1048576];
    z_stream stream = {0};
    stream.next_in = (Bytef *)compressed.bytes;
    stream.avail_in = (uInt)compressed.length;
    stream.next_out = ops.mutableBytes;
    stream.avail_out = (uInt)ops.length;
    if (inflateInit2(&stream, 15+16) != Z_OK) return nil;
    int status = inflate(&stream, Z_FINISH);
    inflateEnd(&stream);
    if (status != Z_STREAM_END || stream.avail_in) return nil;
    const uint8_t *p = ops.bytes, *old = before.bytes;
    NSUInteger size = stream.total_out;
    NSMutableData *page = [NSMutableData dataWithCapacity:length];
    for (NSUInteger i=0; i+4<=size;) {
        int64_t n = Word(p+i); i+=4;
        if (!n) return i==size && page.length==length && [QRHash(page) isEqual:sha] ? page : nil;
        if (n>0) {
            if (n>size-i || n>length-page.length) return nil;
            [page appendBytes:p+i length:n];
            i+=n;
        } else {
            if (i+4>size) return nil;
            NSInteger index=Word(p+i); i+=4;
            if (index<0 || (offsets && index>=offsets.count)) return nil;
            if (offsets) index=[offsets[index] integerValue];
            if (index<0 || index>before.length || -n>before.length-index || -n>length-page.length) return nil;
            [page appendBytes:old+index length:-n];
        }
    }
    return nil;
}

NSData *QRApply(NSData *patch, NSData *factory, NSString *base, NSString *expected,
                NSData *certificate, NSString **target) {
    if (patch.length<5 || patch.length>MaxPatch || !certificate.length) return nil;
    NSInteger sig = Word(patch.bytes);
    if (sig<1 || sig>1024 || sig+5>=patch.length) return nil;
    NSData *signature = [patch subdataWithRange:NSMakeRange(4,sig)];
    NSData *payload = [patch subdataWithRange:NSMakeRange(4+sig,patch.length-4-sig)];
    const uint8_t *p=payload.bytes, *end=memchr(p,'\n',MIN(256,payload.length));
    if (!end) return nil;
    NSString *line = [[NSString alloc] initWithBytes:p length:end-p encoding:NSASCIIStringEncoding];
    NSArray<NSString *> *fields = [line componentsSeparatedByString:@" "];
    if (fields.count!=7 || ![fields[0] isEqual:@"QR1"] || ![fields[1] isEqual:@"macOS"] ||
        ![base isEqual:fields[2]] || !QRNewer(fields[3],base) || (expected && ![expected isEqual:fields[3]])) return nil;
    NSString *manifest=[NSString stringWithFormat:@"%@\n%@  content.bin\n",fields[3],QRHash(payload)];
    SecCertificateRef cert=SecCertificateCreateWithData(NULL,(__bridge CFDataRef)certificate);
    if (!cert) return nil;
    SecKeyRef key=SecCertificateCopyKey(cert);
    CFRelease(cert);
    if (!key) return nil;
    BOOL valid=SecKeyVerifySignature(key,kSecKeyAlgorithmRSASignatureMessagePKCS1v15SHA256,
        (__bridge CFDataRef)[manifest dataUsingEncoding:NSUTF8StringEncoding],(__bridge CFDataRef)signature,NULL);
    CFRelease(key);
    if (!valid || ![fields[4] isEqual:QRHash(factory)]) return nil;
    NSUInteger first=end-p+1;
    NSData *data=[payload subdataWithRange:NSMakeRange(first,payload.length-first)];
    NSData *page=QRRestore(data,factory,nil,fields[6].integerValue,fields[5]);
    if (page && target) *target=fields[3];
    return page;
}
