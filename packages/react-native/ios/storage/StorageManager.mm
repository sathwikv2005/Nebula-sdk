#import "StorageManager.h"

static NSString *const STORAGE_PREFIX = @"nebula_";

@implementation StorageManager

- (NSString *)getKey:(NSString *)key
{
    return [STORAGE_PREFIX stringByAppendingString:key];
}

- (void)setItem:(NSString *)key
          value:(NSString *)value
{
    [[NSUserDefaults standardUserDefaults]
        setObject:value
        forKey:[self getKey:key]];
}

- (nullable NSString *)getItem:(NSString *)key
{
    return [[NSUserDefaults standardUserDefaults]
        stringForKey:[self getKey:key]];
}

- (void)removeItem:(NSString *)key
{
    [[NSUserDefaults standardUserDefaults]
        removeObjectForKey:[self getKey:key]];
}

- (BOOL)hasItem:(NSString *)key
{
    return [[NSUserDefaults standardUserDefaults]
        objectForKey:[self getKey:key]] != nil;
}

@end