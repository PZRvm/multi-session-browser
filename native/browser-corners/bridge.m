// 主进程专用：在窗口合成层裁掉网页的两个底角，不改变网页或原生子视图。
#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#include <node_api.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>

static char ownedMaskKey;
static char backdropsKey;
static char instantZoomKey;
static char zoomingKey;

// 让 AppKit 维护与材质层的顺序；裸 CALayer 会在窗口布局时被排到材质层后。
@interface MSBCornerBackdrop : NSView
@end
@implementation MSBCornerBackdrop
- (NSView *)hitTest:(NSPoint)point { return nil; }
@end

// 调用方关闭隐式动画，统一清掉本桥持有的蒙版和底图。
static void clearCorners(CALayer *layer) {
  if (layer.mask == objc_getAssociatedObject(layer, &ownedMaskKey)) layer.mask = nil;
  NSArray<MSBCornerBackdrop *> *backdrops = objc_getAssociatedObject(layer, &backdropsKey);
  for (MSBCornerBackdrop *backdrop in backdrops) [backdrop removeFromSuperview];
  objc_setAssociatedObject(layer, &backdropsKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  objc_setAssociatedObject(layer, &ownedMaskKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

@interface MSBCornerMask : CAShapeLayer
@end
@implementation MSBCornerMask
- (void)compositorFrameChanged:(NSNotification *)notification {
  NSView *view = notification.object;
  if (view.layer.mask != self || NSEqualSizes(view.bounds.size, self.bounds.size)) return;
  // AppKit 放大窗口时先调整合成视图。立即撤下旧尺寸蒙版，避免裁掉壳层和网页，
  // 等网页锚点上报新矩形后，主进程按原流程恢复底角。
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  clearCorners(view.layer);
  [CATransaction commit];
}
@end

static CAShapeLayer *newCornerMask(NSView *view) {
  MSBCornerMask *mask = [MSBCornerMask layer];
  view.postsFrameChangedNotifications = YES;
  [NSNotificationCenter.defaultCenter addObserver:mask
                                         selector:@selector(compositorFrameChanged:)
                                             name:NSViewFrameDidChangeNotification
                                           object:view];
  return mask;
}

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
      clearCorners(layer);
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
      CAShapeLayer *mask = owned ?: newCornerMask(view);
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

// 多矩形入口：一次裁掉全部窗格底角。rectsFlat 每矩形 5 个数 x,y,width,height,radius；
// images 按半径>0 的矩形顺序每矩形两张（左、右底角）。矩形互不相交由调用方保证。
static napi_value applyMulti(napi_env env, napi_callback_info info) {
  size_t count = 3;
  napi_value values[3], result;
  napi_get_cb_info(env, info, &count, values, NULL, NULL);
  void *bytes;
  size_t length;
  if (count != 3 || !NSThread.isMainThread ||
      napi_get_buffer_info(env, values[0], &bytes, &length) != napi_ok ||
      length != sizeof(void *)) {
    napi_throw_type_error(env, NULL, "底角裁切需要主线程的原生窗口句柄、矩形列表和底图列表");
    return NULL;
  }
  uint32_t flatCount = 0;
  if (napi_get_array_length(env, values[1], &flatCount) != napi_ok) {
    napi_throw_type_error(env, NULL, "底角裁切需要矩形数字数组");
    return NULL;
  }
  if (flatCount % 5 != 0) {
    napi_throw_range_error(env, NULL, "底角裁切矩形列表长度必须是 5 的倍数");
    return NULL;
  }
  double *numbers = malloc(sizeof(double) * flatCount);
  if (!numbers) {
    napi_throw_error(env, NULL, "底角裁切内存不足");
    return NULL;
  }
  for (uint32_t i = 0; i < flatCount; i++) {
    napi_value item;
    if (napi_get_element(env, values[1], i, &item) != napi_ok ||
        napi_get_value_double(env, item, &numbers[i]) != napi_ok || !isfinite(numbers[i]) ||
        numbers[i] < 0 || numbers[i] > 100000) {
      free(numbers);
      napi_throw_range_error(env, NULL, "底角裁切矩形或半径无效");
      return NULL;
    }
  }
  // 只借用 Electron 提供的 NSView，不能把句柄字节直接写入 ARC strong 指针。
  void *pointer;
  memcpy(&pointer, bytes, sizeof(pointer));
  NSView *root = (__bridge NSView *)pointer;
  if (!root || !root.window) {
    free(numbers);
    napi_throw_error(env, NULL, "底角裁切窗口已失效");
    return NULL;
  }
  NSUInteger rectCount = flatCount / 5, roundedCount = 0;
  for (NSUInteger i = 0; i < rectCount; i++) {
    CGFloat width = numbers[i * 5 + 2], height = numbers[i * 5 + 3];
    CGFloat radius = fmin(numbers[i * 5 + 4], fmin(width, height) / 2);
    if (radius > 0) roundedCount++;
  }
  uint32_t imageCount = 0;
  if (napi_get_array_length(env, values[2], &imageCount) != napi_ok) {
    free(numbers);
    napi_throw_type_error(env, NULL, "底角裁切需要界面底图数组");
    return NULL;
  }
  if (imageCount != roundedCount * 2) {
    free(numbers);
    napi_throw_type_error(env, NULL, "底角裁切缺少界面底图");
    return NULL;
  }
  NSMutableArray<NSImage *> *images = [NSMutableArray array];
  for (uint32_t i = 0; i < imageCount; i++) {
    napi_value item;
    void *data;
    size_t size;
    if (napi_get_element(env, values[2], i, &item) != napi_ok ||
        napi_get_buffer_info(env, item, &data, &size) != napi_ok || size == 0 ||
        size > 1024 * 1024) {
      free(numbers);
      napi_throw_type_error(env, NULL, "底角界面底图无效");
      return NULL;
    }
    // 复制 PNG 数据，不能让 Core Animation 在回调结束后借用 V8 Buffer 内存。
    NSImage *image = [[NSImage alloc] initWithData:[NSData dataWithBytes:data length:size]];
    if (!image || ![image CGImageForProposedRect:NULL context:nil hints:nil]) {
      free(numbers);
      napi_throw_type_error(env, NULL, "底角界面底图无法解码");
      return NULL;
    }
    [images addObject:image];
  }
  BOOL applied = NO;
  for (NSView *view in root.subviews) {
    // Electron 45 的网页与壳层统一由此合成；普通 NSView.layer 不承载网页像素。
    if (![NSStringFromClass(view.class) isEqualToString:@"ViewsCompositorSuperview"])
      continue;
    CALayer *layer = view.layer;
    CAShapeLayer *owned = objc_getAssociatedObject(layer, &ownedMaskKey);
    if (roundedCount > 0 && layer.mask && layer.mask != owned) break;
    [CATransaction begin];
    [CATransaction setDisableActions:YES];
    if (roundedCount == 0) {
      // 空列表或全部半径 0：等价清除。
      clearCorners(layer);
    } else {
      NSArray<MSBCornerBackdrop *> *backdrops = objc_getAssociatedObject(layer, &backdropsKey);
      for (MSBCornerBackdrop *backdrop in backdrops) [backdrop removeFromSuperview];
      NSMutableArray<MSBCornerBackdrop *> *renewed = [NSMutableArray array];
      CGMutablePathRef path = CGPathCreateMutable();
      CGPathAddRect(path, NULL, layer.bounds);
      NSUInteger imageIndex = 0;
      for (NSUInteger i = 0; i < rectCount; i++) {
        CGFloat width = numbers[i * 5 + 2], height = numbers[i * 5 + 3];
        CGFloat radius = fmin(numbers[i * 5 + 4], fmin(width, height) / 2);
        if (radius <= 0) continue;
        NSRect panel = NSMakeRect(numbers[i * 5], root.bounds.size.height - numbers[i * 5 + 1] - height,
                                  width, height);
        panel = [view convertRect:panel fromView:root];
        CGFloat x = NSMinX(panel), y = NSMinY(panel), right = NSMaxX(panel);
        for (int corner = 0; corner < 2; corner++) {
          MSBCornerBackdrop *backdrop = [MSBCornerBackdrop new];
          CGRect frame = CGRectMake(corner == 0 ? x : right - radius, y, radius, radius);
          backdrop.frame = [view convertRect:frame toView:root];
          backdrop.wantsLayer = YES;
          NSImage *image = images[imageIndex + corner];
          backdrop.layer.contents = (__bridge id)[image CGImageForProposedRect:NULL context:nil hints:nil];
          backdrop.layer.contentsScale = root.window.backingScaleFactor;
          [root addSubview:backdrop positioned:NSWindowBelow relativeTo:view];
          [renewed addObject:backdrop];
        }
        imageIndex += 2;
        // evenOdd：整窗保持可见，只扣除各面板底角圆弧外的两个小区域。
        CGPathMoveToPoint(path, NULL, x, y);
        CGPathAddLineToPoint(path, NULL, x + radius, y);
        CGPathAddArc(path, NULL, x + radius, y + radius, radius, -M_PI_2, -M_PI, YES);
        CGPathCloseSubpath(path);
        CGPathMoveToPoint(path, NULL, right, y);
        CGPathAddLineToPoint(path, NULL, right - radius, y);
        CGPathAddArc(path, NULL, right - radius, y + radius, radius, -M_PI_2, 0, NO);
        CGPathCloseSubpath(path);
      }
      objc_setAssociatedObject(layer, &backdropsKey, renewed, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
      CAShapeLayer *mask = owned ?: newCornerMask(view);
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
  free(numbers);
  napi_get_boolean(env, applied, &result);
  return result;
}

// AppKit 的同步放大动画会阻塞浏览区的新布局。仅缩短已登记窗口的放大过渡，
// 由原实现决定目标矩形并维持还原动画。
static BOOL installInstantZoom(Class windowClass) {
  SEL zoom = @selector(zoom:);
  SEL resizeTime = @selector(animationResizeTime:);
  Method zoomMethod = class_getInstanceMethod(windowClass, zoom);
  Method resizeTimeMethod = class_getInstanceMethod(windowClass, resizeTime);
  if (!zoomMethod || !resizeTimeMethod) return NO;

  void (*originalZoom)(NSWindow *, SEL, id) = (void *)method_getImplementation(zoomMethod);
  NSTimeInterval (*originalResizeTime)(NSWindow *, SEL, NSRect) =
      (void *)method_getImplementation(resizeTimeMethod);

  class_replaceMethod(windowClass, resizeTime,
      imp_implementationWithBlock(^NSTimeInterval(NSWindow *window, NSRect frame) {
        if (objc_getAssociatedObject(window, &zoomingKey)) return 0;
        return originalResizeTime(window, resizeTime, frame);
      }), method_getTypeEncoding(resizeTimeMethod));
  class_replaceMethod(windowClass, zoom,
      imp_implementationWithBlock(^(NSWindow *window, id sender) {
        if (!objc_getAssociatedObject(window, &instantZoomKey) || window.isZoomed) {
          originalZoom(window, zoom, sender);
          return;
        }
        id previous = objc_getAssociatedObject(window, &zoomingKey);
        objc_setAssociatedObject(window, &zoomingKey, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        @try {
          originalZoom(window, zoom, sender);
        } @finally {
          objc_setAssociatedObject(window, &zoomingKey, previous, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        }
      }), method_getTypeEncoding(zoomMethod));
  return YES;
}

static napi_value enableInstantZoom(napi_env env, napi_callback_info info) {
  size_t count = 1;
  napi_value handle, result;
  void *bytes;
  size_t length;
  napi_get_cb_info(env, info, &count, &handle, NULL, NULL);
  if (count != 1 || !NSThread.isMainThread ||
      napi_get_buffer_info(env, handle, &bytes, &length) != napi_ok || length != sizeof(void *)) {
    napi_throw_type_error(env, NULL, "窗口缩放需要主线程的原生窗口句柄");
    return NULL;
  }
  void *pointer;
  memcpy(&pointer, bytes, sizeof(pointer));
  NSView *root = (__bridge NSView *)pointer;
  NSWindow *window = root.window;
  Class windowClass = NSClassFromString(@"ElectronNSWindow");
  BOOL applied = NO;
  if (windowClass && [window isKindOfClass:windowClass]) {
    static dispatch_once_t once;
    static BOOL installed;
    dispatch_once(&once, ^{ installed = installInstantZoom(windowClass); });
    if (installed) {
      objc_setAssociatedObject(window, &instantZoomKey, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
      applied = YES;
    }
  }
  napi_get_boolean(env, applied, &result);
  return result;
}

NAPI_MODULE_INIT() {
  napi_value function;
  napi_create_function(env, "apply", NAPI_AUTO_LENGTH, apply, NULL, &function);
  napi_set_named_property(env, exports, "apply", function);
  napi_create_function(env, "applyMulti", NAPI_AUTO_LENGTH, applyMulti, NULL, &function);
  napi_set_named_property(env, exports, "applyMulti", function);
  napi_create_function(env, "enableInstantZoom", NAPI_AUTO_LENGTH, enableInstantZoom, NULL, &function);
  napi_set_named_property(env, exports, "enableInstantZoom", function);
  return exports;
}
