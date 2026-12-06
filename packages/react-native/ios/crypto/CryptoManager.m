#import "CryptoManager.h"

#import <Security/Security.h>
#import <CommonCrypto/CommonDigest.h>
#import <math.h>
#import <stdint.h>

static const double MAX_SAFE_INTEGER = 9007199254740991.0;
static const double MAX_RANDOM_BYTES = 1048576.0;

@implementation CryptoManager

- (BOOL)isSafeInteger:(double)value
{
    return isfinite(value) &&
           trunc(value) == value &&
           value >= -MAX_SAFE_INTEGER &&
           value <= MAX_SAFE_INTEGER;
}

- (void)setError:(NSError **)error
           code:(NSInteger)code
        message:(NSString *)message
{
    if (error) {
        *error = [NSError errorWithDomain:@"com.nebulasdk.crypto"
                                    code:code
                                userInfo:@{
            NSLocalizedDescriptionKey: message
        }];
    }
}

- (NSNumber *)randomInt:(double)min
                    max:(double)max
                  error:(NSError **)error
{
    if (![self isSafeInteger:min] ||
        ![self isSafeInteger:max] ||
        max <= min) {

        [self setError:error
                  code:1
               message:@"Invalid random integer bounds."];

        return nil;
    }

    int64_t lower = (int64_t)min;
    int64_t upper = (int64_t)max;

    uint64_t range = (uint64_t)(upper - lower);

    if (range >= (1ULL << 48)) {
        [self setError:error
                  code:1
               message:@"Range must be less than 2^48."];

        return nil;
    }

    uint64_t space = 1ULL << 53;
    uint64_t limit = space - (space % range);

    uint64_t value;

    do {
        OSStatus status = SecRandomCopyBytes(
            kSecRandomDefault,
            sizeof(value),
            (uint8_t *)&value
        );

        if (status != errSecSuccess) {
            [self setError:error
                      code:status
                   message:@"Secure random generation failed."];

            return nil;
        }

        value >>= 11;

    } while (value >= limit);

    return @(lower + (int64_t)(value % range));
}

- (NSString *)randomBytes:(double)length
                    error:(NSError **)error
{
    if (![self isSafeInteger:length] ||
        length < 0 ||
        length > MAX_RANDOM_BYTES) {

        [self setError:error
                  code:1
               message:@"Invalid random byte length."];

        return nil;
    }

    if (length == 0) {
        return @"";
    }

    NSMutableData *data = [NSMutableData
        dataWithLength:(NSUInteger)length];

    OSStatus status = SecRandomCopyBytes(
        kSecRandomDefault,
        data.length,
        (uint8_t *)data.mutableBytes
    );

    if (status != errSecSuccess) {
        [self setError:error
                  code:status
               message:@"Secure random generation failed."];

        return nil;
    }

    return [data base64EncodedStringWithOptions:0];
}

- (NSString *)randomUUID
{
    return [[[NSUUID UUID] UUIDString] lowercaseString];
}

- (NSString *)sha256:(NSString *)data
{
    NSData *input = [data dataUsingEncoding:NSUTF8StringEncoding];

    unsigned char digest[CC_SHA256_DIGEST_LENGTH];

    CC_SHA256_CTX context;

    CC_SHA256_Init(&context);

    const uint8_t *bytes = (const uint8_t *)input.bytes;
    NSUInteger remaining = input.length;

    while (remaining > 0) {
        CC_LONG chunk = (CC_LONG)MIN(
            remaining,
            (NSUInteger)UINT32_MAX
        );

        CC_SHA256_Update(&context, bytes, chunk);

        bytes += chunk;
        remaining -= chunk;
    }

    CC_SHA256_Final(digest, &context);

    NSMutableString *result = [NSMutableString
        stringWithCapacity:CC_SHA256_DIGEST_LENGTH * 2];

    for (NSUInteger i = 0; i < CC_SHA256_DIGEST_LENGTH; i++) {
        [result appendFormat:@"%02x", (unsigned int)digest[i]];
    }

    return result;
}

@end