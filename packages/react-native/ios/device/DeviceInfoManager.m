#import "DeviceInfoManager.h"

#import <UIKit/UIKit.h>
#import <TargetConditionals.h>
#import <sys/utsname.h>

@implementation DeviceInfoManager

- (NSString *)getModel
{
#if TARGET_OS_SIMULATOR
    NSString *model = NSProcessInfo.processInfo
        .environment[@"SIMULATOR_MODEL_IDENTIFIER"];

    if (model) {
        return model;
    }
#endif

    struct utsname systemInfo;

    if (uname(&systemInfo) != 0) {
        return @"unknown";
    }

    return [NSString
        stringWithUTF8String:systemInfo.machine];
}

- (NSString *)getArchitecture
{
#if defined(__arm64__)
    return @"arm64";
#elif defined(__x86_64__)
    return @"x86_64";
#else
    return @"unknown";
#endif
}

- (NSDictionary<NSString *, id> *)getDeviceInfo
{
    __block NSString *name;
    __block NSString *os;
    __block NSString *osVersion;
    __block BOOL isTablet;

    void (^readDeviceInfo)(void) = ^{
        UIDevice *device = UIDevice.currentDevice;

        name = device.name;
        os = device.systemName;
        osVersion = device.systemVersion;

        isTablet = device.userInterfaceIdiom ==
            UIUserInterfaceIdiomPad;
    };

    if (NSThread.isMainThread) {
        readDeviceInfo();
    } else {
        dispatch_sync(
            dispatch_get_main_queue(),
            readDeviceInfo
        );
    }

    NSBundle *bundle = NSBundle.mainBundle;
    NSProcessInfo *process = NSProcessInfo.processInfo;

    NSMutableDictionary *info = [NSMutableDictionary dictionary];

    // Device information

    info[@"name"] = name;
    info[@"platform"] = @"ios";
    info[@"os"] = os;
    info[@"osVersion"] = osVersion;
    info[@"manufacturer"] = @"Apple";
    info[@"brand"] = @"Apple";
    info[@"model"] = [self getModel];

    // Hardware information

    info[@"architecture"] = [self getArchitecture];
    info[@"totalMemory"] = @(process.physicalMemory);
    info[@"cpuCount"] = @(process.processorCount);

    // Application information

    info[@"bundleId"] = bundle.bundleIdentifier;

    info[@"appVersion"] = [
        bundle objectForInfoDictionaryKey:
            @"CFBundleShortVersionString"
    ];

    info[@"buildNumber"] = [
        bundle objectForInfoDictionaryKey:
            @"CFBundleVersion"
    ];

    info[@"appName"] = [
        bundle objectForInfoDictionaryKey:
            @"CFBundleDisplayName"
    ] ?: [
        bundle objectForInfoDictionaryKey:
            @"CFBundleName"
    ];

    // Device classification

#if TARGET_OS_SIMULATOR
    info[@"isEmulator"] = @YES;
#else
    info[@"isEmulator"] = @NO;
#endif

    info[@"isTablet"] = @(isTablet);

    return info;
}

@end