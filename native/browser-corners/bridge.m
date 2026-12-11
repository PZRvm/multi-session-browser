// 主进程专用：在窗口合成层裁掉网页的两个底角，不改变网页或原生子视图。
#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#include <node_api.h>
#include <math.h>
#include <string.h>

static char ownedMaskKey;
static char backdropsKey;

// 让 AppKit 维护与材质层的顺序；裸 CALayer 会在窗口布局时被排到材质层后。
@interface MSBCornerBackdrop : NSView
@end
@implementation MSBCornerBackdrop
- (NSView *)hitTest:(NSPoint)point { return nil; }
@end

static napi_value apply(napi_env env, napi_callback_info info) {
  size_t count = 8;
  napi_value values[8], result;
  napi_get_cb_info(env, info, &count, values, NULL, NULL);
  void *bytes;
  size_t length;
  double numbers[5];
  if ((count != 6 && count != 8) || !NSThread.isMainThread ||
      napi_get_buffer_info(env, values[0], &bytes, &length) != napi_ok ||
      length != sizeof(void *)) {
    napi_throw_type_error(env, NULL, "底角裁切需要主线程的原生窗口句柄和矩形");
    return NULL;
  }
  for (int i = 0; i < 5; i++) {
    if (napi_get_value_double(env, values[i + 1], &numbers[i]) != napi_ok ||
        !isfinite(numbers[i]) || numbers[i] < 0 || numbers[i] > 100000) {
      napi_throw_range_error(env, NULL, "底角裁切矩形或半径无效");
      return NULL;
    }
  }
  // 只借用 Electron 提供的 NSView，不能把句柄字节直接写入 ARC strong 指针。
  void *pointer;
  memcpy(&pointer, bytes, sizeof(pointer));
  NSView *root = (__bridge NSView *)pointer;
  if (!root || !root.window) {
    napi_throw_error(env, NULL, "底角裁切窗口已失效");
    return NULL;
  }
  BOOL applied = NO;
  for (NSView *view in root.subviews) {
    // Electron 45 的网页与壳层统一由此合成；普通 NSView.layer 不承载网页像素。
    if (![NSStringFromClass(view.class) isEqualToString:@"ViewsCompositorSuperview"])
      continue;
    CALayer *layer = view.layer;
    CAShapeLayer *owned = objc_getAssociatedObject(layer, &ownedMaskKey);
    NSArray<MSBCornerBackdrop *> *backdrops = objc_getAssociatedObject(layer, &backdropsKey);
    CGFloat width = numbers[2], height = numbers[3];
    CGFloat radius = fmin(numbers[4], fmin(width, height) / 2);
    NSMutableArray<NSImage *> *images = [NSMutableArray array];
    if (radius > 0) {
      if (layer.mask && layer.mask != owned) break;
      if (count != 8) {
        napi_throw_type_error(env, NULL, "底角裁切缺少界面底图");
        return NULL;
      }
      for (int i = 6; i < 8; i++) {
        void *data;
        size_t size;
        if (napi_get_buffer_info(env, values[i], &data, &size) != napi_ok ||
            size == 0 || size > 1024 * 1024) {
          napi_throw_type_error(env, NULL, "底角界面底图无效");
          return NULL;
        }
        // 复制 PNG 数据，不能让 Core Animation 在回调结束后借用 V8 Buffer 内存。
        NSImage *image = [[NSImage alloc] initWithData:[NSData dataWithBytes:data length:size]];
        if (!image || ![image CGImageForProposedRect:NULL context:nil hints:nil]) {
          napi_throw_type_error(env, NULL, "底角界面底图无法解码");
          return NULL;
        }
        [images addObject:image];
      }
    }
    [CATransaction begin];
    [CATransaction setDisableActions:YES];
    if (radius <= 0) {
      if (layer.mask == owned) layer.mask = nil;
      for (MSBCornerBackdrop *backdrop in backdrops) [backdrop removeFromSuperview];
      objc_setAssociatedObject(layer, &backdropsKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
      objc_setAssociatedObject(layer, &ownedMaskKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    } else {
      NSRect panel = NSMakeRect(numbers[0], root.bounds.size.height - numbers[1] - height,
                               width, height);
      panel = [view convertRect:panel fromView:root];
      CGFloat x = NSMinX(panel), y = NSMinY(panel), right = NSMaxX(panel);
      if (!backdrops) backdrops = @[[MSBCornerBackdrop new], [MSBCornerBackdrop new]];
      for (int i = 0; i < 2; i++) {
        MSBCornerBackdrop *backdrop = backdrops[i];
        CGRect corner = CGRectMake(i == 0 ? x : right - radius, y, radius, radius);
        backdrop.frame = [view convertRect:corner toView:root];
        backdrop.wantsLayer = YES;
        backdrop.layer.contents = (__bridge id)[images[i] CGImageForProposedRect:NULL context:nil hints:nil];
        backdrop.layer.contentsScale = root.window.backingScaleFactor;
        [root addSubview:backdrop positioned:NSWindowBelow relativeTo:view];
      }
      objc_setAssociatedObject(layer, &backdropsKey, backdrops, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
      CGMutablePathRef path = CGPathCreateMutable();
      CGPathAddRect(path, NULL, layer.bounds);
      // evenOdd：整窗保持可见，只扣除面板底角圆弧外的两个小区域。
      CGPathMoveToPoint(path, NULL, x, y);
      CGPathAddLineToPoint(path, NULL, x + radius, y);
      CGPathAddArc(path, NULL, x + radius, y + radius, radius, -M_PI_2, -M_PI, YES);
      CGPathCloseSubpath(path);
      CGPathMoveToPoint(path, NULL, right, y);
      CGPathAddLineToPoint(path, NULL, right - radius, y);
      CGPathAddArc(path, NULL, right - radius, y + radius, radius, -M_PI_2, 0, NO);
      CGPathCloseSubpath(path);
      CAShapeLayer *mask = owned ?: [CAShapeLayer layer];
      mask.frame = layer.bounds;
      mask.contentsScale = root.window.backingScaleFactor;
      mask.path = path;
      mask.fillRule = kCAFillRuleEvenOdd;
      layer.mask = mask;
      objc_setAssociatedObject(layer, &ownedMaskKey, mask, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
      CGPathRelease(path);
    }
    [CATransaction commit];
    applied = YES;
    break;
  }
  napi_get_boolean(env, applied, &result);
  return result;
}

NAPI_MODULE_INIT() {
  napi_value function;
  napi_create_function(env, "apply", NAPI_AUTO_LENGTH, apply, NULL, &function);
  napi_set_named_property(env, exports, "apply", function);
  return exports;
}
