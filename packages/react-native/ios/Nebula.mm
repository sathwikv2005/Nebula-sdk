#import "Nebula.h"
#import "crypto/KeyManager.h"
#import "crypto/CryptoManager.h"
#import "storage/StorageManager.h"
#import "device/DeviceInfoManager.h"

@implementation Nebula {
    KeyManager *_keyManager;
    CryptoManager *_cryptoManager;
    StorageManager *_storageManager;
    DeviceInfoManager *_deviceInfoManager;
    dispatch_queue_t _queue;
}

- (instancetype)init
{
    self = [super init];

    if (self) {
        _keyManager = [[KeyManager alloc] init];
        _cryptoManager = [[CryptoManager alloc] init];
        _storageManager = [[StorageManager alloc] init];
        _deviceInfoManager = [[DeviceInfoManager alloc] init];

        _queue = dispatch_queue_create(
            "com.nebulasdk.operations",
            DISPATCH_QUEUE_SERIAL
        );
    }

    return self;
}

#pragma mark - Execution helper

- (void)execute:(RCTPromiseResolveBlock)resolve
         reject:(RCTPromiseRejectBlock)reject
      errorCode:(NSString *)errorCode
      operation:(id (^)(NSError **error))operation
{
    dispatch_async(_queue, ^{
        NSError *error = nil;

        id result = operation(&error);

        if (error) {
            reject(
                errorCode,
                error.localizedDescription,
                error
            );

            return;
        }

        resolve(result ?: [NSNull null]);
    });
}

#pragma mark - Cryptographic operations

- (void)generateKey:(NSString *)alias
            resolve:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"KEY_GENERATION_FAILED"
        operation:^id(NSError **error) {
            return [self->_keyManager generateKey:alias
                                            error:error];
        }];
}

- (void)getPublicKey:(NSString *)alias
             resolve:(RCTPromiseResolveBlock)resolve
              reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"PUBLIC_KEY_RETRIEVAL_FAILED"
        operation:^id(NSError **error) {
            return [self->_keyManager getPublicKey:alias
                                             error:error];
        }];
}

- (void)sign:(NSString *)alias
        data:(NSString *)data
     resolve:(RCTPromiseResolveBlock)resolve
      reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"SIGNING_FAILED"
        operation:^id(NSError **error) {
            return [self->_keyManager sign:alias
                                     data:data
                                    error:error];
        }];
}

- (void)deleteKey:(NSString *)alias
          resolve:(RCTPromiseResolveBlock)resolve
           reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"KEY_DELETION_FAILED"
        operation:^id(NSError **error) {
            return @([self->_keyManager deleteKey:alias
                                             error:error]);
        }];
}

- (void)hasKey:(NSString *)alias
       resolve:(RCTPromiseResolveBlock)resolve
        reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"KEY_LOOKUP_FAILED"
        operation:^id(NSError **error) {
            return @([self->_keyManager hasKey:alias
                                          error:error]);
        }];
}

- (void)isHardwareBacked:(NSString *)alias
                 resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"KEY_INSPECTION_FAILED"
        operation:^id(NSError **error) {
            return @([self->_keyManager isHardwareBacked:alias
                                                    error:error]);
        }];
}

- (void)randomInt:(double)min
              max:(double)max
          resolve:(RCTPromiseResolveBlock)resolve
           reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"RANDOM_INT_GENERATION_FAILED"
        operation:^id(NSError **error) {
            return [self->_cryptoManager randomInt:min
                                               max:max
                                             error:error];
        }];
}

- (void)randomBytes:(double)length
            resolve:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"RANDOM_BYTES_GENERATION_FAILED"
        operation:^id(NSError **error) {
            return [self->_cryptoManager randomBytes:length
                                                 error:error];
        }];
}

- (void)randomUUID:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"UUID_GENERATION_FAILED"
        operation:^id(NSError **error) {
            return [self->_cryptoManager randomUUID];
        }];
}

- (void)sha256:(NSString *)data
        resolve:(RCTPromiseResolveBlock)resolve
         reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"HASH_GENERATION_FAILED"
        operation:^id(NSError **error) {
            return [self->_cryptoManager sha256:data];
        }];
}

#pragma mark - Storage operations

- (void)setItem:(NSString *)key
          value:(NSString *)value
        resolve:(RCTPromiseResolveBlock)resolve
         reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"STORAGE_WRITE_FAILED"
        operation:^id(NSError **error) {
            [self->_storageManager setItem:key value:value];

            return nil;
        }];
}

- (void)getItem:(NSString *)key
        resolve:(RCTPromiseResolveBlock)resolve
         reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"STORAGE_READ_FAILED"
        operation:^id(NSError **error) {
            return [self->_storageManager getItem:key];
        }];
}

- (void)removeItem:(NSString *)key
           resolve:(RCTPromiseResolveBlock)resolve
            reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"STORAGE_REMOVAL_FAILED"
        operation:^id(NSError **error) {
            [self->_storageManager removeItem:key];

            return nil;
        }];
}

- (void)hasItem:(NSString *)key
        resolve:(RCTPromiseResolveBlock)resolve
         reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"STORAGE_LOOKUP_FAILED"
        operation:^id(NSError **error) {
            return @([self->_storageManager hasItem:key]);
        }];
}

#pragma mark - Device information

- (void)getDeviceInfo:(RCTPromiseResolveBlock)resolve
              reject:(RCTPromiseRejectBlock)reject
{
    [self execute:resolve
           reject:reject
        errorCode:@"DEVICE_INFO_RETRIEVAL_FAILED"
        operation:^id(NSError **error) {
            return [self->_deviceInfoManager getDeviceInfo];
        }];
}

#pragma mark - React Native

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
    return std::make_shared<
        facebook::react::NativeNebulaSpecJSI
    >(params);
}

+ (NSString *)moduleName
{
    return @"Nebula";
}

@end