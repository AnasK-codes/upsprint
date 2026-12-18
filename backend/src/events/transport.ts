import { deliver, type EventConsumer } from "./consumers.js";
import type { EventEnvelope } from "./schemas.js";

export type EventTransport = {
  /** Publish in order. Throw if any message was not accepted. */
  publish(events: EventEnvelope[]): Promise<void>;
  close?(): Promise<void>;
};

/** Delivers to in-process consumers. Used without a broker, in development and in tests. */
export class InlineTransport implements EventTransport {
  constructor(private readonly consumers: () => EventConsumer[]) {}

  async publish(events: EventEnvelope[]) {
    for (const event of events) {
      for (const consumer of this.consumers()) await deliver(consumer, event);
    }
  }
}
