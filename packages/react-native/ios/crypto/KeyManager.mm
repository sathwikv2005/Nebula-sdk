#import "KeyManager.h"
#import <Security/Security.h>

static NSString *const ERROR_DOMAIN = @"com.nebulasdk.crypto";
static NSString *const ALIAS_PREFIX = @"nebula_";

@implementation KeyManager

#pragma mark - Helpers

- (void)setError:(NSError **)error
            code:(NSInteger)code
         message:(NSString *)message
{
    if (error) {
        *error = [NSError errorWithDomain:ERROR_DOMAIN
                                   code:code
                               userInfo:@{
            NSLocalizedDescriptionKey: message
        }];
    }
}

- (void)setSecurityError:(NSError **)error
                  status:(OSStatus)status
{
    NSString *message = CFBridgingRelease(
        SecCopyErrorMessageString(status, NULL)
    );

    [self setError:error
              code:status
           message:message ?: @"Keychain operation failed."];
}

- (void)setCFError:(NSError **)error
           cfError:(CFErrorRef)cfError
{
    if (cfError) {
        NSError *nativeError = CFBridgingRelease(cfError);

        if (error) {
            *error = nativeError;
        }
    } else {
        [self setError:error
                  code:-1
               message:@"Cryptographic operation failed."];
    }
}

- (nullable NSData *)getTag:(NSString *)alias
                     error:(NSError **)error
{
    NSString *trimmed = [
        alias stringByTrimmingCharactersInSet:
            [NSCharacterSet whitespaceAndNewlineCharacterSet]
    ];

    if (trimmed.length == 0) {
        [self setError:error
                  code:-1
               message:@"Key alias cannot be empty."];

        return nil;
    }

    NSString *tag = [ALIAS_PREFIX stringByAppendingString:alias];

    return [tag dataUsingEncoding:NSUTF8StringEncoding];
}

- (NSDictionary *)keyQuery:(NSData *)tag
{
    return @{
        (__bridge id)kSecClass:
            (__bridge id)kSecClassKey,

        (__bridge id)kSecAttrApplicationTag:
            tag,

        (__bridge id)kSecAttrKeyType:
            (__bridge id)kSecAttrKeyTypeECSECPrimeRandom,

        (__bridge id)kSecAttrKeyClass:
            (__bridge id)kSecAttrKeyClassPrivate
    };
}

- (nullable SecKeyRef)copyPrivateKey:(NSString *)alias
                              error:(NSError **)error
{
    NSData *tag = [self getTag:alias error:error];

    if (!tag) {
        return NULL;
    }

    NSMutableDictionary *query = [
        [self keyQuery:tag] mutableCopy
    ];

    query[(__bridge id)kSecReturnRef] = @YES;
    query[(__bridge id)kSecMatchLimit] =
        (__bridge id)kSecMatchLimitOne;

    CFTypeRef result = NULL;

    OSStatus status = SecItemCopyMatching(
        (__bridge CFDictionaryRef)query,
        &result
    );

    if (status != errSecSuccess) {
        [self setSecurityError:error status:status];
        return NULL;
    }

    return (SecKeyRef)result;
}

- (nullable NSString *)encodePublicKey:(SecKeyRef)privateKey
                                error:(NSError **)error
{
    SecKeyRef publicKey = SecKeyCopyPublicKey(privateKey);

    if (!publicKey) {
        [self setError:error
                  code:-1
               message:@"Failed to retrieve public key."];

        return nil;
    }

    CFErrorRef cfError = NULL;

    CFDataRef rawKey = SecKeyCopyExternalRepresentation(
        publicKey,
        &cfError
    );

    CFRelease(publicKey);

    if (!rawKey) {
        [self setCFError:error cfError:cfError];
        return nil;
    }

    NSData *keyData = CFBridgingRelease(rawKey);

    // P-256 uncompressed public key: 04 || X || Y
    if (keyData.length != 65 ||
        ((const uint8_t *)keyData.bytes)[0] != 0x04) {

        [self setError:error
                  code:-1
               message:@"Invalid P-256 public key format."];

        return nil;
    }

    // DER SubjectPublicKeyInfo header for P-256
    static const uint8_t SPKI_PREFIX[] = {
        0x30, 0x59,
        0x30, 0x13,
        0x06, 0x07,
        0x2A, 0x86, 0x48, 0xCE,
        0x3D, 0x02, 0x01,
        0x06, 0x08,
        0x2A, 0x86, 0x48, 0xCE,
        0x3D, 0x03, 0x01, 0x07,
        0x03, 0x42, 0x00
    };

    NSMutableData *spki = [
        NSMutableData dataWithBytes:SPKI_PREFIX
                             length:sizeof(SPKI_PREFIX)
    ];

    [spki appendData:keyData];

    return [spki base64EncodedStringWithOptions:0];
}

#pragma mark - Public operations

- (nullable NSString *)generateKey:(NSString *)alias
                            error:(NSError **)error
{
    NSData *tag = [self getTag:alias error:error];

    if (!tag) {
        return nil;
    }

    NSError *lookupError = nil;

    BOOL exists = [self hasKey:alias error:&lookupError];

    if (lookupError) {
        if (error) {
            *error = lookupError;
        }

        return nil;
    }

    if (exists) {
        [self setError:error
                  code:-1
               message:@"Key already exists."];

        return nil;
    }

    CFErrorRef cfError = NULL;

    SecAccessControlRef accessControl =
        SecAccessControlCreateWithFlags(
            kCFAllocatorDefault,
            kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
            kSecAccessControlPrivateKeyUsage,
            &cfError
        );

    if (!accessControl) {
        [self setCFError:error cfError:cfError];
        return nil;
    }

    NSDictionary *attributes = @{
        (__bridge id)kSecAttrKeyType:
            (__bridge id)kSecAttrKeyTypeECSECPrimeRandom,

        (__bridge id)kSecAttrKeySizeInBits:
            @256,

        (__bridge id)kSecAttrTokenID:
            (__bridge id)kSecAttrTokenIDSecureEnclave,

        (__bridge id)kSecPrivateKeyAttrs: @{
            (__bridge id)kSecAttrIsPermanent:
                @YES,

            (__bridge id)kSecAttrApplicationTag:
                tag,

            (__bridge id)kSecAttrAccessControl:
                (__bridge id)accessControl
        }
    };

    SecKeyRef privateKey = SecKeyCreateRandomKey(
        (__bridge CFDictionaryRef)attributes,
        &cfError
    );

    CFRelease(accessControl);

    if (!privateKey) {
        [self setCFError:error cfError:cfError];
        return nil;
    }

    NSString *publicKey = [
        self encodePublicKey:privateKey error:error
    ];

    CFRelease(privateKey);

    if (!publicKey) {
        [self deleteKey:alias error:NULL];
        return nil;
    }

    return publicKey;
}

- (nullable NSString *)getPublicKey:(NSString *)alias
                             error:(NSError **)error
{
    NSError *lookupError = nil;

    SecKeyRef privateKey = [
        self copyPrivateKey:alias error:&lookupError
    ];

    if (!privateKey) {
        if (lookupError.code != errSecItemNotFound && error) {
            *error = lookupError;
        }

        return nil;
    }

    NSString *publicKey = [
        self encodePublicKey:privateKey error:error
    ];

    CFRelease(privateKey);

    return publicKey;
}

- (nullable NSString *)sign:(NSString *)alias
                       data:(NSString *)data
                      error:(NSError **)error
{
    SecKeyRef privateKey = [
        self copyPrivateKey:alias error:error
    ];

    if (!privateKey) {
        return nil;
    }

    NSData *message = [
        data dataUsingEncoding:NSUTF8StringEncoding
    ];

    CFErrorRef cfError = NULL;

    CFDataRef signature = SecKeyCreateSignature(
        privateKey,
        kSecKeyAlgorithmECDSASignatureMessageX962SHA256,
        (__bridge CFDataRef)message,
        &cfError
    );

    CFRelease(privateKey);

    if (!signature) {
        [self setCFError:error cfError:cfError];
        return nil;
    }

    NSData *signatureData = CFBridgingRelease(signature);

    return [signatureData base64EncodedStringWithOptions:0];
}

- (BOOL)deleteKey:(NSString *)alias
            error:(NSError **)error
{
    NSData *tag = [self getTag:alias error:error];

    if (!tag) {
        return NO;
    }

    OSStatus status = SecItemDelete(
        (__bridge CFDictionaryRef)[self keyQuery:tag]
    );

    if (status == errSecItemNotFound) {
        return NO;
    }

    if (status != errSecSuccess) {
        [self setSecurityError:error status:status];
        return NO;
    }

    return YES;
}

- (BOOL)hasKey:(NSString *)alias
         error:(NSError **)error
{
    NSError *lookupError = nil;

    SecKeyRef privateKey = [
        self copyPrivateKey:alias error:&lookupError
    ];

    if (!privateKey) {
        if (lookupError.code != errSecItemNotFound && error) {
            *error = lookupError;
        }

        return NO;
    }

    CFRelease(privateKey);

    return YES;
}

- (BOOL)isHardwareBacked:(NSString *)alias
                  error:(NSError **)error
{
    SecKeyRef privateKey = [
        self copyPrivateKey:alias error:error
    ];

    if (!privateKey) {
        return NO;
    }

    NSDictionary *attributes = CFBridgingRelease(
        SecKeyCopyAttributes(privateKey)
    );

    CFRelease(privateKey);

    if (!attributes) {
        [self setError:error
                  code:-1
               message:@"Failed to inspect key attributes."];

        return NO;
    }

    return [
        attributes[(__bridge id)kSecAttrTokenID]
        isEqual:(__bridge id)kSecAttrTokenIDSecureEnclave
    ];
}

@end