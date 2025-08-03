// Performance monitoring utilities for frontend

/**
 * Web Vitals monitoring
 */
export const initPerformanceMonitoring = () => {
  // Core Web Vitals
  if ('web-vital' in window) {
    import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
      getCLS(sendToAnalytics);
      getFID(sendToAnalytics);
      getFCP(sendToAnalytics);
      getLCP(sendToAnalytics);
      getTTFB(sendToAnalytics);
    });
  }

  // Performance Observer for navigation timing
  if ('PerformanceObserver' in window) {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'navigation') {
          sendNavigationMetrics(entry as PerformanceNavigationTiming);
        }
        if (entry.entryType === 'resource') {
          trackResourceLoading(entry as PerformanceResourceTiming);
        }
      }
    });
    
    observer.observe({ entryTypes: ['navigation', 'resource'] });
  }
};

/**
 * Send metrics to analytics service
 */
const sendToAnalytics = (metric: any) => {
  console.log('📊 Performance Metric:', metric);
  
  // Send to Google Analytics, DataDog, or custom analytics
  if (process.env.NODE_ENV === 'production') {
    // Example: gtag('event', metric.name, { value: metric.value });
    // Example: datadog.increment('web.vitals.' + metric.name, metric.value);
  }
};

/**
 * Track navigation metrics
 */
const sendNavigationMetrics = (entry: PerformanceNavigationTiming) => {
  const metrics = {
    timestamp: Date.now(),
    type: 'navigation',
    data: {
      dns: entry.domainLookupEnd - entry.domainLookupStart,
      tcp: entry.connectEnd - entry.connectStart,
      ssl: entry.connectEnd - entry.secureConnectionStart,
      ttfb: entry.responseStart - entry.requestStart,
      download: entry.responseEnd - entry.responseStart,
      domParse: entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart,
      domReady: entry.domContentLoadedEventEnd - entry.startTime,
      loadComplete: entry.loadEventEnd - entry.startTime,
      redirect: entry.redirectEnd - entry.redirectStart,
      totalTime: entry.loadEventEnd - entry.startTime
    }
  };

  console.log('🚀 Navigation Metrics:', metrics);
  sendToAnalytics(metrics);
};

/**
 * Track resource loading performance
 */
const trackResourceLoading = (entry: PerformanceResourceTiming) => {
  // Only track slow resources
  if (entry.duration > 100) {
    const metrics = {
      timestamp: Date.now(),
      type: 'slow_resource',
      data: {
        name: entry.name,
        duration: Math.round(entry.duration),
        size: entry.transferSize || 0,
        type: getResourceType(entry.name),
        initiatorType: entry.initiatorType
      }
    };

    console.warn('🐌 Slow Resource:', metrics);
    sendToAnalytics(metrics);
  }
};

/**
 * Get resource type from URL
 */
const getResourceType = (url: string): string => {
  if (url.match(/\.(js|jsx|ts|tsx)$/)) return 'script';
  if (url.match(/\.(css|scss|sass)$/)) return 'style';
  if (url.match(/\.(png|jpg|jpeg|gif|svg|webp)$/)) return 'image';
  if (url.match(/\.(woff|woff2|ttf|otf)$/)) return 'font';
  if (url.includes('/api/')) return 'api';
  return 'other';
};

/**
 * Track component render performance
 */
export const trackComponentRender = (componentName: string, renderTime: number) => {
  if (renderTime > 16) { // Slower than 60fps
    console.warn(`⚠️ Slow component render: ${componentName} took ${renderTime}ms`);
    
    sendToAnalytics({
      timestamp: Date.now(),
      type: 'slow_component',
      name: componentName,
      value: renderTime
    });
  }
};

/**
 * Track user interactions
 */
export const trackUserInteraction = (action: string, element: string, duration?: number) => {
  const metric = {
    timestamp: Date.now(),
    type: 'user_interaction',
    action,
    element,
    duration: duration || 0
  };

  sendToAnalytics(metric);
};

/**
 * Track API call performance
 */
export const trackAPICall = (endpoint: string, method: string, duration: number, status: number) => {
  const metric = {
    timestamp: Date.now(),
    type: 'api_call',
    endpoint,
    method,
    duration: Math.round(duration),
    status,
    isError: status >= 400
  };

  if (duration > 1000) {
    console.warn('🐌 Slow API Call:', metric);
  }

  if (status >= 400) {
    console.error('❌ API Error:', metric);
  }

  sendToAnalytics(metric);
};

/**
 * Memory usage monitoring
 */
export const monitorMemoryUsage = () => {
  if ('memory' in performance) {
    const memory = (performance as any).memory;
    const usage = {
      timestamp: Date.now(),
      type: 'memory_usage',
      used: Math.round(memory.usedJSHeapSize / 1024 / 1024),
      total: Math.round(memory.totalJSHeapSize / 1024 / 1024),
      limit: Math.round(memory.jsHeapSizeLimit / 1024 / 1024)
    };

    // Warn if memory usage is high
    if (usage.used > 50) {
      console.warn('🧠 High memory usage:', usage);
    }

    sendToAnalytics(usage);
  }
};

/**
 * Error boundary for React components
 */
export const trackError = (error: Error, errorInfo: any) => {
  const errorData = {
    timestamp: Date.now(),
    type: 'react_error',
    message: error.message,
    stack: error.stack,
    componentStack: errorInfo.componentStack,
    url: window.location.href,
    userAgent: navigator.userAgent
  };

  console.error('💥 React Error:', errorData);
  sendToAnalytics(errorData);
};

/**
 * Initialize performance monitoring on app start
 */
export const initFrontendMonitoring = () => {
  initPerformanceMonitoring();
  
  // Monitor memory usage every 30 seconds
  setInterval(monitorMemoryUsage, 30000);
  
  // Track page visibility changes
  document.addEventListener('visibilitychange', () => {
    sendToAnalytics({
      timestamp: Date.now(),
      type: 'visibility_change',
      hidden: document.hidden
    });
  });
};