#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface DeviceInfoManager : NSObject

- (NSDictionary<NSString *, id> *)getDeviceInfo;

@end

NS_ASSUME_NONNULL_END