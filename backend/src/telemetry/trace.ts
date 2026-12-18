import { context, propagation, SpanKind, SpanStatusCode, trace, type Attributes, type Context, type Span } from "@opentelemetry/api";

/**
 * Thin helpers over the OpenTelemetry API. Without the SDK registered (tracing off) every call
 * here is a no-op, so importing this costs nothing and tests need no setup.
 */
const tracer = () => trace.getTracer("upsprint");

type Carrier = { traceparent?: string; tracestate?: string };

/** W3C trace context of whatever span is active now, or nothing when there is none. */
export function traceCarrier(): Carrier {
  const carrier: Carrier = {};
  propagation.inject(context.active(), carrier);
  return carrier.traceparent ? carrier : {};
}

export const currentTraceparent = () => traceCarrier().traceparent ?? null;

export const contextFrom = (carrier: Carrier | null | undefined): Context =>
  carrier?.traceparent ? propagation.extract(context.active(), carrier) : context.active();

/** Attach the active trace context to job data so the worker's span joins the request's trace. */
export function withTraceData<T extends object>(data: T): T & { _trace?: Carrier } {
  const carrier = traceCarrier();
  return carrier.traceparent ? { ...data, _trace: carrier } : data;
}

type SpanOptions = { kind?: SpanKind; attributes?: Attributes; parent?: Context };

/** Run `fn` inside a span, recording failures. The span ends when `fn` settles. */
export function withSpan<T>(name: string, options: SpanOptions, fn: (span: Span) => Promise<T> | T): Promise<T> {
  const parent = options.parent ?? context.active();
  return tracer().startActiveSpan(name, { kind: options.kind ?? SpanKind.INTERNAL, attributes: options.attributes }, parent, async (span) => {
    try {
      return await fn(span);
    } catch (error) {
      span.recordException(error instanceof Error ? error : String(error));
      span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
      throw error;
    } finally {
      span.end();
    }
  });
}

/** Ids for log correlation; absent when no span is active. */
export function activeTraceIds() {
  const spanContext = trace.getActiveSpan()?.spanContext();
  return spanContext && trace.isSpanContextValid(spanContext) ? { traceId: spanContext.traceId, spanId: spanContext.spanId } : undefined;
}
