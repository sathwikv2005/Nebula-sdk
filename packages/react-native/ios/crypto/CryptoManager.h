#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface CryptoManager : NSObject

- (nullable NSNumber *)randomInt:(double)min max:(double)max error:(NSError **)error;

- (nullable NSString *)randomBytes:(double)length error:(NSError **)error;

- (NSString *)randomUUID;

- (NSString *)sha256:(NSString *)data;

@end

NS_ASSUME_NONNULL_END