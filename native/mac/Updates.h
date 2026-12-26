#import <AppKit/AppKit.h>

@interface QRUpdates : NSObject
@property(nonatomic,readonly) NSString *base;
@property(nonatomic,readonly) NSString *active;
@property(nonatomic,copy) void (^notify)(NSString *, BOOL);
@property(nonatomic,copy) void (^reload)(NSURL *);
- (NSURL *)entryForSmokeTest:(BOOL)smoke;
- (void)download:(NSDictionary *)request;
- (void)importPatch:(id)sender;
- (void)restore:(id)sender;
@end
