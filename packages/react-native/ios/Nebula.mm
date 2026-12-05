#import "Nebula.h"

@implementation Nebula

- (NSNumber *)multiply:(double)a b:(double)b {
  return @(a * b);
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeNebulaSpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"Nebula";
}

@end