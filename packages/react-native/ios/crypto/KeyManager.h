#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface KeyManager : NSObject

- (nullable NSString *)generateKey:(NSString *)alias error:(NSError **)error;

- (nullable NSString *)getPublicKey:(NSString *)alias error:(NSError **)error;

- (nullable NSString *)sign:(NSString *)alias data:(NSString *)data error:(NSError **)error;

- (BOOL)deleteKey:(NSString *)alias error:(NSError **)error;

- (BOOL)hasKey:(NSString *)alias error:(NSError **)error;

- (BOOL)isHardwareBacked:(NSString *)alias error:(NSError **)error;

@end

NS_ASSUME_NONNULL_END