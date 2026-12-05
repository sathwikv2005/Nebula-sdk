#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface StorageManager : NSObject

- (void)setItem:(NSString *)key value:(NSString *)value;

- (nullable NSString *)getItem:(NSString *)key;

- (void)removeItem:(NSString *)key;

- (BOOL)hasItem:(NSString *)key;

@end

NS_ASSUME_NONNULL_END